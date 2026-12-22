package daily

// Hive's daily challenges and holiday levels, made like Bubbles' (bubbles.go) by Hive's own generator
// (web/src/hive/core/server.js, bundled into hive.js): one level per day, a week's levels sharing a theme (the cells of
// the week), and the same holidays, counts and opening days as Crates'. Stored in the levels table in collections of
// their own ('hive-daily', id "h2daily-YYYY-MM-DD"; 'hive-holiday', id "h2holiday-<holiday>-<year>-<n>"), which
// internal/games names as Hive's.
//
// The 2 is the levels' make (hiveMake, MAKE in server.js). When the generator has changed so much that the levels
// already made should follow, the make is raised in both places: the server then makes every level of an older make
// anew, the days and holidays long past too, and takes the old level out of play as the new one comes in. Nothing is
// deleted: the old level stays in the table, not active, and so do the results on it, which count for nothing any more
// (the leaderboards and the lists served read active levels only). A result never moves to the new level: it has
// another id.
//
// A level searches within a time budget (20 s for Medium up to 2 minutes for Master), so the week ahead takes a few
// minutes at most.

import (
	"context"
	"database/sql"
	"encoding/json"
	"fmt"
	"log"
	"strings"
	"time"

	"github.com/MaSch0212/games/server/internal/catalog"
)

// Collections of Hive's levels in the levels table.
const (
	HiveDailyCollection   = "hive-daily"
	HiveHolidayCollection = "hive-holiday"
)

// hiveMake is the make of Hive's levels (MAKE in web/src/hive/core/server.js), hivePrefix what their ids begin with.
const (
	hiveMake   = 2
	hivePrefix = "h2"
)

// HiveDailyID is the level id of the Hive challenge of a date.
func HiveDailyID(date string) string { return hivePrefix + "daily-" + date }

// HiveHolidayID is the level id of a Hive holiday level.
func HiveHolidayID(holiday string, year, n int) string {
	return hivePrefix + HolidayID(holiday, year, n)
}

// hiveLevel is what the server checks of a generated level; the rest is kept as the generator made it.
type hiveLevel struct {
	ID      string   `json:"id"`
	Date    string   `json:"date"`
	Holiday string   `json:"holiday"`
	Year    int      `json:"year"`
	N       int      `json:"n"`
	From    string   `json:"from"`
	Day     string   `json:"day"`
	W       int      `json:"w"`
	H       int      `json:"h"`
	Rows    []string `json:"rows"`
	Marks   []string `json:"marks"`
	Tiling  string   `json:"tiling"` // none for hexagons
	Blocks  []string `json:"blocks"`
	Par     int      `json:"par"` // seconds
	Tier    int      `json:"tier"`
	Stars   []int    `json:"stars"` // the most mistakes for two and for three stars
}

func (l hiveLevel) valid() bool {
	return l.W >= 1 && l.H >= 1 && len(l.Rows) == l.H && len(l.Marks) == l.H && l.Par >= 1 && l.Tier >= 1 && l.Tier <= 5 &&
		len(l.Stars) == 2 && l.Stars[1] >= 0 && l.Stars[0] >= l.Stars[1]
}

// generateHive runs one of hive.js' functions and checks its level.
func generateHive(ctx context.Context, name string, args ...any) (hiveLevel, json.RawMessage, error) {
	var raw json.RawMessage
	if err := callHive(ctx, &raw, name, args...); err != nil {
		return hiveLevel{}, nil, err
	}
	var l hiveLevel
	if err := json.Unmarshal(raw, &l); err != nil {
		return hiveLevel{}, nil, err
	}
	if !l.valid() {
		return hiveLevel{}, nil, fmt.Errorf("%s: the generator returned no valid level", l.ID)
	}
	return l, raw, nil
}

// storeHive keeps a generated level and, in the same step, takes the level of an older make it stands for out of play
// (the challenge of the same date, the holiday level of the same holiday, year and number): kept, not active.
func storeHive(ctx context.Context, d *sql.DB, collection, set string, position int64, l hiveLevel, raw json.RawMessage) error {
	tx, err := d.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	if _, err := tx.ExecContext(ctx, `
		INSERT INTO levels (id, collection, set_key, position, rows, data, layout_hash, active)
		VALUES (?, ?, ?, ?, ?, ?, ?, 1)
		ON CONFLICT (id) DO NOTHING`,
		l.ID, collection, set, position, strings.Join(l.Rows, "\n"), string(raw), catalog.LayoutHash(l.Rows, catalog.HiveHashParts(l.Tiling, l.Blocks)...)); err != nil {
		return err
	}
	if collection == HiveDailyCollection {
		_, err = tx.ExecContext(ctx, `UPDATE levels SET active = 0 WHERE collection = ? AND active = 1 AND id NOT LIKE ? AND json_extract(data, '$.date') = ?`,
			collection, hivePrefix+"%", l.Date)
	} else {
		_, err = tx.ExecContext(ctx, `
			UPDATE levels SET active = 0 WHERE collection = ? AND active = 1 AND id NOT LIKE ?
				AND json_extract(data, '$.holiday') = ? AND json_extract(data, '$.year') = ? AND json_extract(data, '$.n') = ?`,
			collection, hivePrefix+"%", l.Holiday, l.Year, l.N)
	}
	if err != nil {
		return err
	}
	return tx.Commit()
}

// hiveDailyWanted lists the dates to generate at the time now: the days wanted lists (only levels of this make count
// as there), then the days that still have a level of an older make in play, the newest first.
func hiveDailyWanted(ctx context.Context, d *sql.DB, now time.Time) ([]string, error) {
	dates, err := wantedLike(ctx, d, HiveDailyCollection, hivePrefix+"%", now)
	if err != nil {
		return nil, err
	}
	rows, err := d.QueryContext(ctx, `
		SELECT DISTINCT json_extract(data, '$.date') FROM levels WHERE collection = ? AND active = 1 AND id NOT LIKE ?
		ORDER BY 1 DESC`, HiveDailyCollection, hivePrefix+"%")
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	listed := map[string]bool{}
	for _, date := range dates {
		listed[date] = true
	}
	for rows.Next() {
		var date sql.NullString
		if err := rows.Scan(&date); err != nil {
			return nil, err
		}
		if _, ok := ParseDate(date.String); ok && !listed[date.String] {
			dates = append(dates, date.String)
		}
	}
	return dates, rows.Err()
}

// hiveHolidaysWanted lists the holiday levels to generate at the time now: those holidaysWanted lists, then the
// levels of an older make still in play (of holidays long over too), the newest holiday first.
func hiveHolidaysWanted(ctx context.Context, d *sql.DB, now time.Time) ([]HolidayRef, error) {
	refs, err := holidaysWanted(ctx, d, HiveHolidayCollection, HiveHolidayID, now)
	if err != nil {
		return nil, err
	}
	rows, err := d.QueryContext(ctx, `
		SELECT json_extract(data, '$.holiday'), json_extract(data, '$.year'), json_extract(data, '$.n') FROM levels
		WHERE collection = ? AND active = 1 AND id NOT LIKE ? ORDER BY position / 100 DESC, position`, HiveHolidayCollection, hivePrefix+"%")
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	listed := map[HolidayRef]bool{}
	for _, r := range refs {
		listed[r] = true
	}
	for rows.Next() {
		var holiday sql.NullString
		var year, n sql.NullInt64
		if err := rows.Scan(&holiday, &year, &n); err != nil {
			return nil, err
		}
		r := HolidayRef{holiday.String, int(year.Int64), int(n.Int64)}
		if r.Holiday != "" && r.N >= 1 && !listed[r] {
			refs = append(refs, r)
			listed[r] = true
		}
	}
	return refs, rows.Err()
}

// FillHiveDaily generates and stores the missing Hive challenges (the days Wanted lists for Crates) and those to
// make anew (hiveDailyWanted), one after the other. It returns when they are done or ctx ends.
func FillHiveDaily(ctx context.Context, d *sql.DB, now func() time.Time) error {
	dates, err := hiveDailyWanted(ctx, d, now())
	if err != nil {
		return err
	}
	for _, date := range dates {
		start := time.Now()
		l, raw, err := generateHive(ctx, "generateHiveDaily", date)
		if ctx.Err() != nil {
			return ctx.Err()
		}
		if err == nil && (l.ID != HiveDailyID(date) || l.Date != date) {
			err = fmt.Errorf("the generator returned another day")
		}
		if err != nil {
			log.Printf("hive daily %s: %v", date, err)
			continue
		}
		t, _ := ParseDate(date)
		if err := storeHive(ctx, d, HiveDailyCollection, monday(date), t.Unix()/86400, l, raw); err != nil {
			return err
		}
		log.Printf("hive daily %s: tier %d level in %s", date, l.Tier, time.Since(start).Round(time.Second))
	}
	return nil
}

// FillHiveHolidays generates and stores the missing Hive holiday levels, the most urgent first (as
// FillHolidays), then those to make anew (hiveHolidaysWanted).
func FillHiveHolidays(ctx context.Context, d *sql.DB, now func() time.Time) error {
	failed := map[HolidayRef]bool{}
	for {
		refs, err := hiveHolidaysWanted(ctx, d, now())
		if err != nil {
			return err
		}
		var ref HolidayRef
		for _, r := range refs {
			if !failed[r] {
				ref = r
				break
			}
		}
		if ref.Holiday == "" {
			return nil
		}
		start := time.Now()
		id := HiveHolidayID(ref.Holiday, ref.Year, ref.N)
		l, raw, err := generateHive(ctx, "generateHiveHoliday", ref.Holiday, ref.Year, ref.N)
		if ctx.Err() != nil {
			return ctx.Err()
		}
		if err == nil && l.ID != id {
			err = fmt.Errorf("the generator returned another level: %s", l.ID)
		}
		var from time.Time
		if err == nil {
			var ok bool
			if from, ok = ParseDate(l.From); !ok || !dateFormat.MatchString(l.Day) {
				err = fmt.Errorf("no valid days")
			}
		}
		if err != nil {
			log.Printf("hive holiday %s: %v", id, err)
			failed[ref] = true
			continue
		}
		if err := storeHive(ctx, d, HiveHolidayCollection, fmt.Sprintf("%s-%d", l.Holiday, l.Year), from.Unix()/86400*100+int64(l.N), l, raw); err != nil {
			return err
		}
		log.Printf("hive holiday %s: tier %d level in %s", id, l.Tier, time.Since(start).Round(time.Second))
	}
}

// ReleasedHive lists the Hive challenges served at the time now, newest first.
func ReleasedHive(ctx context.Context, d *sql.DB, now time.Time) ([]json.RawMessage, error) {
	return released(ctx, d, HiveDailyCollection, now)
}

// ReleasedHiveHolidays lists the Hive holiday levels served at the time now, as ReleasedHolidays.
func ReleasedHiveHolidays(ctx context.Context, d *sql.DB, now time.Time) ([]json.RawMessage, error) {
	return releasedHolidays(ctx, d, HiveHolidayCollection, now)
}

// RunHive keeps Hive's challenges and holiday levels generated ahead: now, then every hour, until ctx ends. It
// runs beside Crates', so neither holds up the other; the challenges come first.
func RunHive(ctx context.Context, d *sql.DB) {
	for {
		if err := FillHiveDaily(ctx, d, time.Now); err != nil && ctx.Err() == nil {
			log.Printf("hive daily: %v", err)
		}
		if err := FillHiveHolidays(ctx, d, time.Now); err != nil && ctx.Err() == nil {
			log.Printf("hive holiday: %v", err)
		}
		select {
		case <-ctx.Done():
			return
		case <-time.After(time.Hour):
		}
	}
}

package daily

// Hive's daily challenges and holiday levels, made like Bubbles' (bubbles.go) by Hive's own generator
// (web/src/hive/core/server.js, bundled into hive.js): one level per day, a week's levels sharing a theme (the cells of
// the week), and the same holidays, counts and opening days as Crates'. Stored in the levels table in collections of
// their own ('hive-daily', id "h2daily-YYYY-MM-DD"; 'hive-holiday', id "h2holiday-<holiday>-<year>-<n>"), which
// internal/games names as Hive's.
//
// The 2 is the levels' make (hiveMake, MAKE in server.js). When the generator has changed so much that the levels
// already made should follow, the make is raised in both places. The levels of an older make (the first had ids
// without a number, "hdaily-…" and "hholiday-…") then become Hive's Legacy levels (MoveHiveLegacy): each keeps its id,
// and so the results on it, moves to a collection of its own ('hive-legacy-daily', 'hive-legacy-holiday') and is rated
// as levels are rated today; the app lists them apart (ReleasedHiveLegacy) and they have a leaderboard of their own.
// The server makes the day or holiday level each stood for anew with this make, the days and holidays long past too.
// Nothing is deleted, and a result never moves to the new level: it has another id.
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
	"github.com/MaSch0212/games/server/internal/games"
)

// Collections of Hive's levels in the levels table.
const (
	HiveDailyCollection   = "hive-daily"
	HiveHolidayCollection = "hive-holiday"
)

// Collections of Hive's Legacy levels that the server made: the daily challenges and holiday levels of an older make.
var (
	HiveLegacyDailyCollection   = games.HiveLegacy.Daily
	HiveLegacyHolidayCollection = games.HiveLegacy.Holiday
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

// storeHive keeps a generated level; a level already stored with its id is left as it is.
func storeHive(ctx context.Context, d *sql.DB, collection, set string, position int64, l hiveLevel, raw json.RawMessage) error {
	_, err := d.ExecContext(ctx, `
		INSERT INTO levels (id, collection, set_key, position, rows, data, layout_hash, active)
		VALUES (?, ?, ?, ?, ?, ?, ?, 1)
		ON CONFLICT (id) DO NOTHING`,
		l.ID, collection, set, position, strings.Join(l.Rows, "\n"), string(raw), catalog.LayoutHash(l.Rows, catalog.HiveHashParts(l.Tiling, l.Blocks)...))
	return err
}

// rerateTime is the longest the rating of one legacy level may take. It takes a fraction of a second; the limit only
// keeps a level the solver would hang on from holding up the rest.
const rerateTime = time.Minute

// reratedHive gives a stored level today's rating (rerated in web/src/hive/core/legacy.js): its tier, star lines and
// par, and the mark of a level beyond a plain Master ("unfair" or "extreme"). Everything else is as it was.
func reratedHive(ctx context.Context, id, data string) (string, error) {
	ctx, cancel := context.WithTimeout(ctx, rerateTime)
	defer cancel()
	var raw json.RawMessage
	if err := callHive(ctx, &raw, "rerated", json.RawMessage(data)); err != nil {
		return "", err
	}
	var l hiveLevel
	if err := json.Unmarshal(raw, &l); err != nil {
		return "", err
	}
	if l.ID != id || !l.valid() {
		return "", fmt.Errorf("the rating returned no valid level")
	}
	return string(raw), nil
}

// MoveHiveLegacy makes Legacy levels of the daily challenges and holiday levels of an older make (those whose id does
// not begin with hivePrefix): each moves to the legacy collection of its kind and gets today's rating. Its id stays,
// so the results on it stay with it, and so do its place in the order and its layout. A level that was never served
// (its day is still to come at the time now) goes out of play: nobody has a result on it, and its day gets a level of
// this make instead. One that was served is in play as a Legacy level, also when it had been taken out of play before
// (an earlier build of this make did that to the old level as it stored the new one; no release did).
// A level that cannot be rated moves as it is, so it never holds up the levels of this make.
// All levels move in one step; with none to move this is one query.
func MoveHiveLegacy(ctx context.Context, d *sql.DB, clock func() time.Time) error {
	type old struct {
		id, collection, data string
	}
	rows, err := d.QueryContext(ctx, `SELECT id, collection, data FROM levels WHERE collection IN (?, ?) AND id NOT LIKE ? ORDER BY collection, position`,
		HiveDailyCollection, HiveHolidayCollection, hivePrefix+"%")
	if err != nil {
		return err
	}
	var all []old
	for rows.Next() {
		var l old
		if err := rows.Scan(&l.id, &l.collection, &l.data); err != nil {
			rows.Close()
			return err
		}
		all = append(all, l)
	}
	rows.Close()
	if err := rows.Err(); err != nil || len(all) == 0 {
		return err
	}

	// without Node nothing is rated, and no level of this make is made either: wait for it rather than move them
	// all with their old rating
	if _, _, err := setup(); err != nil {
		return err
	}
	rated := make([]string, len(all))
	for i, l := range all {
		data, err := reratedHive(ctx, l.id, l.data)
		if ctx.Err() != nil {
			return ctx.Err()
		}
		if err != nil {
			log.Printf("hive legacy %s: moved with its old rating: %v", l.id, err)
			data = l.data
		}
		rated[i] = data
	}

	today := Today(clock()) // (after the rating: that can take a while)
	tx, err := d.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	for i, l := range all {
		var was hiveLevel
		json.Unmarshal([]byte(l.data), &was) // for its day; a level without one keeps its state
		to, day := HiveLegacyDailyCollection, was.Date
		if l.collection == HiveHolidayCollection {
			to, day = HiveLegacyHolidayCollection, was.Day
		}
		if _, err := tx.ExecContext(ctx, `UPDATE levels SET collection = ?, data = ?, active = CASE WHEN ? THEN ? ELSE active END WHERE id = ?`,
			to, rated[i], day != "", day <= today, l.id); err != nil {
			return err
		}
	}
	if err := tx.Commit(); err != nil {
		return err
	}
	log.Printf("hive legacy: %d levels of an older make are Legacy levels now", len(all))
	return nil
}

// hiveIDs are the ids of the levels of this make in a collection.
func hiveIDs(ctx context.Context, d *sql.DB, collection string) (map[string]bool, error) {
	rows, err := d.QueryContext(ctx, `SELECT id FROM levels WHERE collection = ? AND id LIKE ?`, collection, hivePrefix+"%")
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	ids := map[string]bool{}
	for rows.Next() {
		var id string
		if err := rows.Scan(&id); err != nil {
			return nil, err
		}
		ids[id] = true
	}
	return ids, rows.Err()
}

// hiveDailyWanted lists the dates to generate at the time now: the days wanted lists (only levels of this make count
// as there), then the days that have a Legacy level but none of this make yet, the newest first: every day that ever
// had a challenge gets one of this make.
func hiveDailyWanted(ctx context.Context, d *sql.DB, now time.Time) ([]string, error) {
	dates, err := wantedLike(ctx, d, HiveDailyCollection, hivePrefix+"%", now)
	if err != nil {
		return nil, err
	}
	have, err := hiveIDs(ctx, d, HiveDailyCollection)
	if err != nil {
		return nil, err
	}
	rows, err := d.QueryContext(ctx, `SELECT DISTINCT json_extract(data, '$.date') FROM levels WHERE collection = ? ORDER BY 1 DESC`, HiveLegacyDailyCollection)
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
		if _, ok := ParseDate(date.String); ok && !listed[date.String] && !have[HiveDailyID(date.String)] {
			dates = append(dates, date.String)
		}
	}
	return dates, rows.Err()
}

// hiveHolidaysWanted lists the holiday levels to generate at the time now: those holidaysWanted lists, then those
// that have a Legacy level but none of this make yet (of holidays long over too), the newest holiday first.
func hiveHolidaysWanted(ctx context.Context, d *sql.DB, now time.Time) ([]HolidayRef, error) {
	refs, err := holidaysWanted(ctx, d, HiveHolidayCollection, HiveHolidayID, now)
	if err != nil {
		return nil, err
	}
	have, err := hiveIDs(ctx, d, HiveHolidayCollection)
	if err != nil {
		return nil, err
	}
	rows, err := d.QueryContext(ctx, `
		SELECT json_extract(data, '$.holiday'), json_extract(data, '$.year'), json_extract(data, '$.n') FROM levels
		WHERE collection = ? ORDER BY position / 100 DESC, position`, HiveLegacyHolidayCollection)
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
		if r.Holiday != "" && r.N >= 1 && !listed[r] && !have[HiveHolidayID(r.Holiday, r.Year, r.N)] {
			refs = append(refs, r)
			listed[r] = true
		}
	}
	return refs, rows.Err()
}

// FillHiveDaily generates and stores the missing Hive challenges (the days Wanted lists for Crates) and those to
// make anew (hiveDailyWanted), one after the other. Before that the levels of an older make become Legacy levels
// (MoveHiveLegacy). It returns when they are done or ctx ends.
func FillHiveDaily(ctx context.Context, d *sql.DB, now func() time.Time) error {
	if err := MoveHiveLegacy(ctx, d, now); err != nil {
		return err
	}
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
// FillHolidays), then those to make anew (hiveHolidaysWanted). Before that the levels of an older make become Legacy
// levels (MoveHiveLegacy).
func FillHiveHolidays(ctx context.Context, d *sql.DB, now func() time.Time) error {
	if err := MoveHiveLegacy(ctx, d, now); err != nil {
		return err
	}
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

// HiveLegacy is what the app lists of Hive's Legacy levels that the server made (the old campaign is bundled with
// the app).
type HiveLegacy struct {
	Daily    []json.RawMessage `json:"daily"`
	Holidays []json.RawMessage `json:"holidays"`
}

// ReleasedHiveLegacy lists the Legacy daily challenges (newest first) and holiday levels (as ReleasedHolidays) in
// play: those that were served before they became Legacy levels.
func ReleasedHiveLegacy(ctx context.Context, d *sql.DB, now time.Time) (HiveLegacy, error) {
	days, err := released(ctx, d, HiveLegacyDailyCollection, now)
	if err != nil {
		return HiveLegacy{}, err
	}
	holidays, err := releasedHolidays(ctx, d, HiveLegacyHolidayCollection, now)
	return HiveLegacy{Daily: days, Holidays: holidays}, err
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

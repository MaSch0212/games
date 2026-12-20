package daily

// Hive's daily challenges and holiday levels, made like Bubbles' (bubbles.go) by Hive's own generator
// (web/src/hive/core/server.js, bundled into hive.js): one level per day, a week's levels sharing a theme (the cells of
// the week), and the same holidays, counts and opening days as Sokoban's. Stored in the levels table in collections of
// their own ('hive-daily', id "hdaily-YYYY-MM-DD"; 'hive-holiday', id "hholiday-<holiday>-<year>-<n>"), which
// internal/games names as Hive's.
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

// HiveHolidayID is the level id of a Hive holiday level.
func HiveHolidayID(holiday string, year, n int) string { return "h" + HolidayID(holiday, year, n) }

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

func storeHive(ctx context.Context, d *sql.DB, collection, set string, position int64, l hiveLevel, raw json.RawMessage) error {
	_, err := d.ExecContext(ctx, `
		INSERT INTO levels (id, collection, set_key, position, rows, data, layout_hash, active)
		VALUES (?, ?, ?, ?, ?, ?, ?, 1)
		ON CONFLICT (id) DO NOTHING`,
		l.ID, collection, set, position, strings.Join(l.Rows, "\n"), string(raw), catalog.LayoutHash(l.Rows, catalog.HiveHashParts(l.Tiling, l.Blocks)...))
	return err
}

// FillHiveDaily generates and stores the missing Hive challenges (the days Wanted lists for Sokoban), one after
// the other. It returns when they are done or ctx ends.
func FillHiveDaily(ctx context.Context, d *sql.DB, now func() time.Time) error {
	dates, err := wanted(ctx, d, HiveDailyCollection, now())
	if err != nil {
		return err
	}
	for _, date := range dates {
		start := time.Now()
		l, raw, err := generateHive(ctx, "generateHiveDaily", date)
		if ctx.Err() != nil {
			return ctx.Err()
		}
		if err == nil && (l.ID != "hdaily-"+date || l.Date != date) {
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
// FillHolidays).
func FillHiveHolidays(ctx context.Context, d *sql.DB, now func() time.Time) error {
	failed := map[HolidayRef]bool{}
	for {
		refs, err := holidaysWanted(ctx, d, HiveHolidayCollection, HiveHolidayID, now())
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
// runs beside Sokoban's, so neither holds up the other; the challenges come first.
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

package daily

// Marbles' daily challenges and holiday levels, made like Crates' (this package) by Marbles' own generator
// (web/src/marbles/core/server.js, bundled into marbles.js): one level per day, a week's levels sharing an extra (or plain
// boxes), and the same holidays, counts and opening days as Crates'. Stored in the levels table in collections of
// their own ('marbles-daily', id "mdaily-YYYY-MM-DD"; 'marbles-holiday', id "mholiday-<holiday>-<year>-<n>"), which
// internal/games names as Marbles'.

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

// Collections of Marbles' levels in the levels table.
const (
	MarblesDailyCollection   = "marbles-daily"
	MarblesHolidayCollection = "marbles-holiday"
)

// MarblesHolidayID is the level id of a Marbles holiday level.
func MarblesHolidayID(holiday string, year, n int) string { return "m" + HolidayID(holiday, year, n) }

// marblesLevel is what the server checks of a generated level; the rest is kept as the generator made it.
type marblesLevel struct {
	ID      string   `json:"id"`
	Date    string   `json:"date"`
	Holiday string   `json:"holiday"`
	Year    int      `json:"year"`
	N       int      `json:"n"`
	From    string   `json:"from"`
	Day     string   `json:"day"`
	Rows    []string `json:"rows"`
	Parts   []string `json:"parts"`
	Covers  []string `json:"covers"`
	Lanes   []string `json:"lanes"`
	Room    int      `json:"room"`
	Par     int      `json:"par"`
	Tier    int      `json:"tier"`
}

func (l marblesLevel) valid() bool {
	return len(l.Rows) > 0 && len(l.Lanes) > 0 && l.Room >= 1 && l.Par >= 1 && l.Tier >= 1 && l.Tier <= 5
}

// generateMarbles runs one of marbles.js' functions and checks its level.
func generateMarbles(ctx context.Context, name string, args ...any) (marblesLevel, json.RawMessage, error) {
	var raw json.RawMessage
	if err := callMarbles(ctx, &raw, name, args...); err != nil {
		return marblesLevel{}, nil, err
	}
	var l marblesLevel
	if err := json.Unmarshal(raw, &l); err != nil {
		return marblesLevel{}, nil, err
	}
	if !l.valid() {
		return marblesLevel{}, nil, fmt.Errorf("%s: the generator returned no valid level", l.ID)
	}
	return l, raw, nil
}

func storeMarbles(ctx context.Context, d *sql.DB, collection, set string, position int64, l marblesLevel, raw json.RawMessage) error {
	_, err := d.ExecContext(ctx, `
		INSERT INTO levels (id, collection, set_key, position, rows, data, layout_hash, active)
		VALUES (?, ?, ?, ?, ?, ?, ?, 1)
		ON CONFLICT (id) DO NOTHING`,
		l.ID, collection, set, position, strings.Join(l.Rows, "\n"), string(raw), catalog.LayoutHash(l.Rows, catalog.MarblesHashParts(l.Parts, l.Covers, l.Lanes, l.Room)...))
	return err
}

// FillMarblesDaily generates and stores the missing Marbles challenges (the days Wanted lists for Crates), one after
// the other. It returns when they are done or ctx ends.
func FillMarblesDaily(ctx context.Context, d *sql.DB, now func() time.Time) error {
	dates, err := wanted(ctx, d, MarblesDailyCollection, now())
	if err != nil {
		return err
	}
	for _, date := range dates {
		start := time.Now()
		l, raw, err := generateMarbles(ctx, "generateMarblesDaily", date)
		if ctx.Err() != nil {
			return ctx.Err()
		}
		if err == nil && (l.ID != "mdaily-"+date || l.Date != date) {
			err = fmt.Errorf("the generator returned another day")
		}
		if err != nil {
			log.Printf("marbles daily %s: %v", date, err)
			continue
		}
		t, _ := ParseDate(date)
		if err := storeMarbles(ctx, d, MarblesDailyCollection, monday(date), t.Unix()/86400, l, raw); err != nil {
			return err
		}
		log.Printf("marbles daily %s: tier %d level in %s", date, l.Tier, time.Since(start).Round(time.Second))
	}
	return nil
}

// FillMarblesHolidays generates and stores the missing Marbles holiday levels, the most urgent first (as
// FillHolidays).
func FillMarblesHolidays(ctx context.Context, d *sql.DB, now func() time.Time) error {
	failed := map[HolidayRef]bool{}
	for {
		refs, err := holidaysWanted(ctx, d, MarblesHolidayCollection, MarblesHolidayID, now())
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
		id := MarblesHolidayID(ref.Holiday, ref.Year, ref.N)
		l, raw, err := generateMarbles(ctx, "generateMarblesHoliday", ref.Holiday, ref.Year, ref.N)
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
			log.Printf("marbles holiday %s: %v", id, err)
			failed[ref] = true
			continue
		}
		if err := storeMarbles(ctx, d, MarblesHolidayCollection, fmt.Sprintf("%s-%d", l.Holiday, l.Year), from.Unix()/86400*100+int64(l.N), l, raw); err != nil {
			return err
		}
		log.Printf("marbles holiday %s: tier %d level in %s", id, l.Tier, time.Since(start).Round(time.Second))
	}
}

// ReleasedMarbles lists the Marbles challenges served at the time now, newest first.
func ReleasedMarbles(ctx context.Context, d *sql.DB, now time.Time) ([]json.RawMessage, error) {
	return released(ctx, d, MarblesDailyCollection, now)
}

// ReleasedMarblesHolidays lists the Marbles holiday levels served at the time now, as ReleasedHolidays.
func ReleasedMarblesHolidays(ctx context.Context, d *sql.DB, now time.Time) ([]json.RawMessage, error) {
	return releasedHolidays(ctx, d, MarblesHolidayCollection, now)
}

// RunMarbles keeps Marbles' challenges and holiday levels generated ahead: now, then every hour, until ctx ends. It
// runs beside Crates', so neither holds up the other; the challenges come first.
func RunMarbles(ctx context.Context, d *sql.DB) {
	for {
		if err := FillMarblesDaily(ctx, d, time.Now); err != nil && ctx.Err() == nil {
			log.Printf("marbles daily: %v", err)
		}
		if err := FillMarblesHolidays(ctx, d, time.Now); err != nil && ctx.Err() == nil {
			log.Printf("marbles holiday: %v", err)
		}
		select {
		case <-ctx.Done():
			return
		case <-time.After(time.Hour):
		}
	}
}

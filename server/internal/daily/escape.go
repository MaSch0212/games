package daily

// Escape's daily challenges and holiday levels, made like Crates' (this package) by Escape's own generator
// (web/src/escape/core/server.js, bundled into escape.js): one level per day, a week's levels sharing an extra (or plain
// blocks), and the same holidays, counts and opening days as Crates'. Stored in the levels table in collections of
// their own ('escape-daily', id "edaily-YYYY-MM-DD"; 'escape-holiday', id "eholiday-<holiday>-<year>-<n>"), which
// internal/games names as Escape's.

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

// Collections of Escape' levels in the levels table.
const (
	EscapeDailyCollection   = "escape-daily"
	EscapeHolidayCollection = "escape-holiday"
)

// EscapeHolidayID is the level id of a Escape holiday level.
func EscapeHolidayID(holiday string, year, n int) string { return "e" + HolidayID(holiday, year, n) }

// escapeLevel is what the server checks of a generated level; the rest is kept as the generator made it.
type escapeLevel struct {
	ID      string   `json:"id"`
	Date    string   `json:"date"`
	Holiday string   `json:"holiday"`
	Year    int      `json:"year"`
	N       int      `json:"n"`
	From    string   `json:"from"`
	Day     string   `json:"day"`
	Rows    []string `json:"rows"`
	Blocks  []string `json:"blocks"`
	Kinds   []string `json:"kinds"`
	Exits   []string `json:"exits"`
	Par     int      `json:"par"`
	Tier    int      `json:"tier"`
}

func (l escapeLevel) valid() bool {
	return len(l.Rows) > 0 && len(l.Blocks) == len(l.Rows) && len(l.Kinds) > 0 && l.Par >= 1 && l.Tier >= 1 && l.Tier <= 5
}

// generateEscape runs one of escape.js' functions and checks its level.
func generateEscape(ctx context.Context, name string, args ...any) (escapeLevel, json.RawMessage, error) {
	var raw json.RawMessage
	if err := callEscape(ctx, &raw, name, args...); err != nil {
		return escapeLevel{}, nil, err
	}
	var l escapeLevel
	if err := json.Unmarshal(raw, &l); err != nil {
		return escapeLevel{}, nil, err
	}
	if !l.valid() {
		return escapeLevel{}, nil, fmt.Errorf("%s: the generator returned no valid level", l.ID)
	}
	return l, raw, nil
}

func storeEscape(ctx context.Context, d *sql.DB, collection, set string, position int64, l escapeLevel, raw json.RawMessage) error {
	_, err := d.ExecContext(ctx, `
		INSERT INTO levels (id, collection, set_key, position, rows, data, layout_hash, active)
		VALUES (?, ?, ?, ?, ?, ?, ?, 1)
		ON CONFLICT (id) DO NOTHING`,
		l.ID, collection, set, position, strings.Join(l.Rows, "\n"), string(raw), catalog.LayoutHash(l.Rows, catalog.EscapeHashParts(l.Blocks, l.Kinds, l.Exits)...))
	return err
}

// FillEscapeDaily generates and stores the missing Escape challenges (the days Wanted lists for Crates), one after
// the other. It returns when they are done or ctx ends.
func FillEscapeDaily(ctx context.Context, d *sql.DB, now func() time.Time) error {
	dates, err := wanted(ctx, d, EscapeDailyCollection, now())
	if err != nil {
		return err
	}
	for _, date := range dates {
		start := time.Now()
		l, raw, err := generateEscape(ctx, "generateEscapeDaily", date)
		if ctx.Err() != nil {
			return ctx.Err()
		}
		if err == nil && (l.ID != "edaily-"+date || l.Date != date) {
			err = fmt.Errorf("the generator returned another day")
		}
		if err != nil {
			log.Printf("escape daily %s: %v", date, err)
			continue
		}
		t, _ := ParseDate(date)
		if err := storeEscape(ctx, d, EscapeDailyCollection, monday(date), t.Unix()/86400, l, raw); err != nil {
			return err
		}
		log.Printf("escape daily %s: tier %d level in %s", date, l.Tier, time.Since(start).Round(time.Second))
	}
	return nil
}

// FillEscapeHolidays generates and stores the missing Escape holiday levels, the most urgent first (as
// FillHolidays).
func FillEscapeHolidays(ctx context.Context, d *sql.DB, now func() time.Time) error {
	failed := map[HolidayRef]bool{}
	for {
		refs, err := holidaysWanted(ctx, d, EscapeHolidayCollection, EscapeHolidayID, now())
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
		id := EscapeHolidayID(ref.Holiday, ref.Year, ref.N)
		l, raw, err := generateEscape(ctx, "generateEscapeHoliday", ref.Holiday, ref.Year, ref.N)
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
			log.Printf("escape holiday %s: %v", id, err)
			failed[ref] = true
			continue
		}
		if err := storeEscape(ctx, d, EscapeHolidayCollection, fmt.Sprintf("%s-%d", l.Holiday, l.Year), from.Unix()/86400*100+int64(l.N), l, raw); err != nil {
			return err
		}
		log.Printf("escape holiday %s: tier %d level in %s", id, l.Tier, time.Since(start).Round(time.Second))
	}
}

// ReleasedEscape lists the Escape challenges served at the time now, newest first.
func ReleasedEscape(ctx context.Context, d *sql.DB, now time.Time) ([]json.RawMessage, error) {
	return released(ctx, d, EscapeDailyCollection, now)
}

// ReleasedEscapeHolidays lists the Escape holiday levels served at the time now, as ReleasedHolidays.
func ReleasedEscapeHolidays(ctx context.Context, d *sql.DB, now time.Time) ([]json.RawMessage, error) {
	return releasedHolidays(ctx, d, EscapeHolidayCollection, now)
}

// RunEscape keeps Escape' challenges and holiday levels generated ahead: now, then every hour, until ctx ends. It
// runs beside Crates', so neither holds up the other; the challenges come first.
func RunEscape(ctx context.Context, d *sql.DB) {
	for {
		if err := FillEscapeDaily(ctx, d, time.Now); err != nil && ctx.Err() == nil {
			log.Printf("escape daily: %v", err)
		}
		if err := FillEscapeHolidays(ctx, d, time.Now); err != nil && ctx.Err() == nil {
			log.Printf("escape holiday: %v", err)
		}
		select {
		case <-ctx.Done():
			return
		case <-time.After(time.Hour):
		}
	}
}

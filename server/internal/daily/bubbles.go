package daily

// Bubbles' daily challenges and holiday levels, made like Sokoban's (this package) by Bubbles' own generator
// (web/src/bubbles/core/server.js, bundled into bubbles.js): one level per day, a week's levels sharing a theme (a
// special bubble, or plain bubbles), and the same holidays, counts and opening days as Sokoban's. Stored in the levels
// table in collections of their own ('bubbles-daily', id "bdaily-YYYY-MM-DD"; 'bubbles-holiday', id
// "bholiday-<holiday>-<year>-<n>"), which internal/games names as Bubbles', so progress and the leaderboards keep
// them apart from Sokoban's.
//
// A level searches within a time budget (30 s for Medium up to 90 s for Master), so the week ahead takes a few minutes.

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

// Collections of Bubbles' levels in the levels table.
const (
	BubblesDailyCollection   = "bubbles-daily"
	BubblesHolidayCollection = "bubbles-holiday"
)

// BubblesHolidayID is the level id of a Bubbles holiday level.
func BubblesHolidayID(holiday string, year, n int) string { return "b" + HolidayID(holiday, year, n) }

// bubblesLevel is what the server checks of a generated level; the rest is kept as the generator made it.
type bubblesLevel struct {
	ID       string   `json:"id"`
	Date     string   `json:"date"`
	Holiday  string   `json:"holiday"`
	Year     int      `json:"year"`
	N        int      `json:"n"`
	From     string   `json:"from"`
	Day      string   `json:"day"`
	Rows     []string `json:"rows"`
	Par      int      `json:"par"`
	Shots    int      `json:"shots"`
	Tier     int      `json:"tier"`
	Solution []any    `json:"solution"`
}

func (l bubblesLevel) valid() bool {
	return len(l.Rows) > 0 && l.Par >= 1 && l.Shots >= l.Par && l.Tier >= 1 && l.Tier <= 5 && len(l.Solution) > 0
}

// generateBubbles runs one of bubbles.js' functions and checks its level.
func generateBubbles(ctx context.Context, name string, args ...any) (bubblesLevel, json.RawMessage, error) {
	var raw json.RawMessage
	if err := callBubbles(ctx, &raw, name, args...); err != nil {
		return bubblesLevel{}, nil, err
	}
	var l bubblesLevel
	if err := json.Unmarshal(raw, &l); err != nil {
		return bubblesLevel{}, nil, err
	}
	if !l.valid() {
		return bubblesLevel{}, nil, fmt.Errorf("%s: the generator returned no valid level", l.ID)
	}
	return l, raw, nil
}

func storeBubbles(ctx context.Context, d *sql.DB, collection, set string, position int64, l bubblesLevel, raw json.RawMessage) error {
	_, err := d.ExecContext(ctx, `
		INSERT INTO levels (id, collection, set_key, position, rows, data, layout_hash, active)
		VALUES (?, ?, ?, ?, ?, ?, ?, 1)
		ON CONFLICT (id) DO NOTHING`,
		l.ID, collection, set, position, strings.Join(l.Rows, "\n"), string(raw), catalog.LayoutHash(l.Rows))
	return err
}

// FillBubblesDaily generates and stores the missing Bubbles challenges (the days Wanted lists for Sokoban), one after
// the other. It returns when they are done or ctx ends.
func FillBubblesDaily(ctx context.Context, d *sql.DB, now func() time.Time) error {
	dates, err := wanted(ctx, d, BubblesDailyCollection, now())
	if err != nil {
		return err
	}
	for _, date := range dates {
		start := time.Now()
		l, raw, err := generateBubbles(ctx, "generateBubblesDaily", date)
		if ctx.Err() != nil {
			return ctx.Err()
		}
		if err == nil && (l.ID != "bdaily-"+date || l.Date != date) {
			err = fmt.Errorf("the generator returned another day")
		}
		if err != nil {
			log.Printf("bubbles daily %s: %v", date, err)
			continue
		}
		t, _ := ParseDate(date)
		if err := storeBubbles(ctx, d, BubblesDailyCollection, monday(date), t.Unix()/86400, l, raw); err != nil {
			return err
		}
		log.Printf("bubbles daily %s: tier %d level in %s", date, l.Tier, time.Since(start).Round(time.Second))
	}
	return nil
}

// FillBubblesHolidays generates and stores the missing Bubbles holiday levels, the most urgent first (as
// FillHolidays).
func FillBubblesHolidays(ctx context.Context, d *sql.DB, now func() time.Time) error {
	failed := map[HolidayRef]bool{}
	for {
		refs, err := holidaysWanted(ctx, d, BubblesHolidayCollection, BubblesHolidayID, now())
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
		id := BubblesHolidayID(ref.Holiday, ref.Year, ref.N)
		l, raw, err := generateBubbles(ctx, "generateBubblesHoliday", ref.Holiday, ref.Year, ref.N)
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
			log.Printf("bubbles holiday %s: %v", id, err)
			failed[ref] = true
			continue
		}
		if err := storeBubbles(ctx, d, BubblesHolidayCollection, fmt.Sprintf("%s-%d", l.Holiday, l.Year), from.Unix()/86400*100+int64(l.N), l, raw); err != nil {
			return err
		}
		log.Printf("bubbles holiday %s: tier %d level in %s", id, l.Tier, time.Since(start).Round(time.Second))
	}
}

// ReleasedBubbles lists the Bubbles challenges served at the time now, newest first.
func ReleasedBubbles(ctx context.Context, d *sql.DB, now time.Time) ([]json.RawMessage, error) {
	return released(ctx, d, BubblesDailyCollection, now)
}

// ReleasedBubblesHolidays lists the Bubbles holiday levels served at the time now, as ReleasedHolidays.
func ReleasedBubblesHolidays(ctx context.Context, d *sql.DB, now time.Time) ([]json.RawMessage, error) {
	return releasedHolidays(ctx, d, BubblesHolidayCollection, now)
}

// RunBubbles keeps Bubbles' challenges and holiday levels generated ahead: now, then every hour, until ctx ends. It
// runs beside Sokoban's, so neither holds up the other; the challenges come first.
func RunBubbles(ctx context.Context, d *sql.DB) {
	for {
		if err := FillBubblesDaily(ctx, d, time.Now); err != nil && ctx.Err() == nil {
			log.Printf("bubbles daily: %v", err)
		}
		if err := FillBubblesHolidays(ctx, d, time.Now); err != nil && ctx.Err() == nil {
			log.Printf("bubbles holiday: %v", err)
		}
		select {
		case <-ctx.Done():
			return
		case <-time.After(time.Hour):
		}
	}
}

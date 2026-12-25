package daily

// The daily challenges and holiday levels of the casual games, Bubbles (bubbles.go) and Jewels (jewels.go), made like
// Crates' (this package) by each game's own generator: one level per day, a week's levels sharing a theme, and the same
// holidays, counts and opening days as Crates'. Stored in the levels table in collections of the game's own, which
// internal/games names, so progress and the leaderboards keep the games apart.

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

// casualLevel is what the server checks of a generated level; the rest is kept as the generator made it.
type casualLevel struct {
	ID       string   `json:"id"`
	Date     string   `json:"date"`
	Holiday  string   `json:"holiday"`
	Year     int      `json:"year"`
	N        int      `json:"n"`
	From     string   `json:"from"`
	Day      string   `json:"day"`
	Rows     []string `json:"rows"`
	Par      int      `json:"par"`   // Bubbles
	Craft    int      `json:"craft"` // Jewels: the special jewels its second badge asks for
	Shots    int      `json:"shots"` // Bubbles: the shots the player has
	Moves    int      `json:"moves"` // Jewels: the moves
	Tier     int      `json:"tier"`
	Solution []any    `json:"solution"`
}

// casual makes the levels of one casual game.
type casual struct {
	game     games.Game
	prefix   string // of its ids: "<prefix>daily-…", "<prefix>holiday-…"
	dayFunc  string // the generator's functions
	holiFunc string
	fits     func(casualLevel) bool // the game's own check, besides what valid checks of both
}

func (c casual) valid(l casualLevel) bool {
	return len(l.Rows) > 0 && l.Tier >= 1 && l.Tier <= 5 && len(l.Solution) > 0 && c.fits(l)
}

func (c casual) dailyID(date string) string { return c.prefix + ID(date) }

func (c casual) holidayID(holiday string, year, n int) string {
	return c.prefix + HolidayID(holiday, year, n)
}

// generate runs one of the generator's functions and checks its level.
func (c casual) generate(ctx context.Context, name string, args ...any) (casualLevel, json.RawMessage, error) {
	var raw json.RawMessage
	if err := run(ctx, c.game.ID, &raw, name, args...); err != nil {
		return casualLevel{}, nil, err
	}
	var l casualLevel
	if err := json.Unmarshal(raw, &l); err != nil {
		return casualLevel{}, nil, err
	}
	if !c.valid(l) {
		return casualLevel{}, nil, fmt.Errorf("%s: the generator returned no valid level", l.ID)
	}
	return l, raw, nil
}

// store keeps a generated level; a level already stored with its id is left as it is.
func (c casual) store(ctx context.Context, d *sql.DB, collection, set string, position int64, l casualLevel, raw json.RawMessage) error {
	_, err := d.ExecContext(ctx, `
		INSERT INTO levels (id, collection, set_key, position, rows, data, layout_hash, active)
		VALUES (?, ?, ?, ?, ?, ?, ?, 1)
		ON CONFLICT (id) DO NOTHING`,
		l.ID, collection, set, position, strings.Join(l.Rows, "\n"), string(raw), catalog.LayoutHash(l.Rows))
	return err
}

// fillDaily generates and stores the missing challenges (the days Wanted lists for Crates), one after
// the other. It returns when they are done or ctx ends.
func (c casual) fillDaily(ctx context.Context, d *sql.DB, now func() time.Time) error {
	dates, err := wanted(ctx, d, c.game.Daily, now())
	if err != nil {
		return err
	}
	for _, date := range dates {
		start := time.Now()
		l, raw, err := c.generate(ctx, c.dayFunc, date)
		if ctx.Err() != nil {
			return ctx.Err()
		}
		if err == nil && (l.ID != c.dailyID(date) || l.Date != date) {
			err = fmt.Errorf("the generator returned another day")
		}
		if err != nil {
			log.Printf("%s daily %s: %v", c.game.ID, date, err)
			continue
		}
		t, _ := ParseDate(date)
		if err := c.store(ctx, d, c.game.Daily, monday(date), t.Unix()/86400, l, raw); err != nil {
			return err
		}
		log.Printf("%s daily %s: tier %d level in %s", c.game.ID, date, l.Tier, time.Since(start).Round(time.Second))
	}
	return nil
}

// fillHolidays generates and stores the missing holiday levels, the most urgent first (as FillHolidays).
func (c casual) fillHolidays(ctx context.Context, d *sql.DB, now func() time.Time) error {
	failed := map[HolidayRef]bool{}
	for {
		refs, err := holidaysWanted(ctx, d, c.game.Holiday, c.holidayID, now())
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
		id := c.holidayID(ref.Holiday, ref.Year, ref.N)
		l, raw, err := c.generate(ctx, c.holiFunc, ref.Holiday, ref.Year, ref.N)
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
			log.Printf("%s holiday %s: %v", c.game.ID, id, err)
			failed[ref] = true
			continue
		}
		if err := c.store(ctx, d, c.game.Holiday, fmt.Sprintf("%s-%d", l.Holiday, l.Year), from.Unix()/86400*100+int64(l.N), l, raw); err != nil {
			return err
		}
		log.Printf("%s holiday %s: tier %d level in %s", c.game.ID, id, l.Tier, time.Since(start).Round(time.Second))
	}
}

// run keeps the game's challenges and holiday levels generated ahead: now, then every hour, until ctx ends. It
// runs beside the other games', so neither holds up the other; the challenges come first.
func (c casual) run(ctx context.Context, d *sql.DB) {
	for {
		if err := c.fillDaily(ctx, d, time.Now); err != nil && ctx.Err() == nil {
			log.Printf("%s daily: %v", c.game.ID, err)
		}
		if err := c.fillHolidays(ctx, d, time.Now); err != nil && ctx.Err() == nil {
			log.Printf("%s holiday: %v", c.game.ID, err)
		}
		select {
		case <-ctx.Done():
			return
		case <-time.After(time.Hour):
		}
	}
}

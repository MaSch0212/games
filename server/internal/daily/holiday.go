package daily

// The holiday levels: 24 per big holiday and 4 on the one-day holidays, a quarter each Medium, Hard, Expert and Master
// (web/src/sokoban/core/holidays.js), generated in the background
// from a month before the holiday starts. Each is served from its day on (once that has begun at UTC+14, like a daily
// challenge): at Christmas level n from n December, an Advent calendar; at the other holidays all from the first day.
// They stay playable afterwards. They are stored in the levels table (collection 'holiday', id
// "holiday-<holiday>-<year>-<n>").
//
// A Master level takes longest: it searches until it has a few to choose from, about 20 seconds; the easier ones take a
// second or two, so a holiday's levels take a few minutes. There is no time limit, a month is plenty; only a shutdown
// stops a search, which then starts again on the next run.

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

// HolidayCollection is the levels table's collection of the holiday levels.
const HolidayCollection = "holiday"

// HolidayLevel is a holiday level, in the shape the app receives it.
type HolidayLevel struct {
	ID      string   `json:"id"`
	Holiday string   `json:"holiday"`
	Year    int      `json:"year"`
	N       int      `json:"n"`
	From    string   `json:"from"` // the holiday's first day
	To      string   `json:"to"`   // its last day
	Day     string   `json:"day"`  // the day the level is served from
	Theme   string   `json:"theme"`
	Rows    []string `json:"rows"`
	Par     int      `json:"par"`
	Score   int      `json:"score"`
	Tier    int      `json:"tier"`
	Label   string   `json:"label"`
	Mech    []string `json:"mech"`
}

// HolidayRef names one holiday level to generate.
type HolidayRef struct {
	Holiday string
	Year    int
	N       int
}

// HolidayID is the level id of a holiday level.
func HolidayID(holiday string, year, n int) string {
	return fmt.Sprintf("holiday-%s-%d-%d", holiday, year, n)
}

// window is a holiday as holidaysAround in holidays.js gives it.
type window struct {
	Holiday  string `json:"holiday"`
	Year     int    `json:"year"`
	From     string `json:"from"`
	To       string `json:"to"`
	Generate string `json:"generate"` // the day to start generating its levels
	Levels   int    `json:"levels"`
}

// HolidaysWanted lists the holiday levels to generate at the time now, most urgent first: those of the holidays that
// are on or come next (their month ahead has begun), then the rest of holidays that are over but were begun (the server
// was off near the end), the newest first. Holidays that went by before the server made any of their levels (before
// it was set up or updated to make them) are left out.
func HolidaysWanted(ctx context.Context, d *sql.DB, now time.Time) ([]HolidayRef, error) {
	return holidaysWanted(ctx, d, HolidayCollection, HolidayID, now)
}

func holidaysWanted(ctx context.Context, d *sql.DB, collection string, idOf func(string, int, int) string, now time.Time) ([]HolidayRef, error) {
	today := Today(now)
	var all []window
	if err := call(ctx, &all, "holidaysAround", today); err != nil {
		return nil, err
	}
	have := map[string]bool{}
	rows, err := d.QueryContext(ctx, `SELECT id FROM levels WHERE collection = ?`, collection)
	if err != nil {
		return nil, err
	}
	for rows.Next() {
		var id string
		if err := rows.Scan(&id); err != nil {
			rows.Close()
			return nil, err
		}
		have[id] = true
	}
	rows.Close()
	if err := rows.Err(); err != nil {
		return nil, err
	}
	var soon, past []HolidayRef
	begun := func(w window) bool {
		for n := 1; n <= w.Levels; n++ {
			if have[idOf(w.Holiday, w.Year, n)] {
				return true
			}
		}
		return false
	}
	add := func(list []HolidayRef, w window) []HolidayRef {
		for n := 1; n <= w.Levels; n++ {
			if !have[idOf(w.Holiday, w.Year, n)] {
				list = append(list, HolidayRef{w.Holiday, w.Year, n})
			}
		}
		return list
	}
	for _, w := range all { // sorted by first day
		if w.Generate <= today && w.To >= today {
			soon = add(soon, w)
		}
	}
	for i := len(all) - 1; i >= 0; i-- { // newest first
		if w := all[i]; w.To < today && begun(w) {
			past = add(past, w)
		}
	}
	return append(soon, past...), nil
}

// GenerateHoliday runs the generator for one holiday level. It takes as long as it takes; it stops when ctx ends.
func GenerateHoliday(ctx context.Context, ref HolidayRef) (HolidayLevel, error) {
	var out HolidayLevel
	if err := call(ctx, &out, "generateHoliday", ref.Holiday, ref.Year, ref.N); err != nil {
		return HolidayLevel{}, err
	}
	id := HolidayID(ref.Holiday, ref.Year, ref.N)
	if out.ID != id || len(out.Rows) == 0 || out.Par < 1 || out.Tier < 1 || out.Tier > 5 || !dateFormat.MatchString(out.From) || !dateFormat.MatchString(out.Day) {
		return HolidayLevel{}, fmt.Errorf("%s: the generator returned no valid level", id)
	}
	return out, nil
}

// StoreHoliday keeps a generated holiday level; a level already stored with its id is left as it is.
func StoreHoliday(ctx context.Context, d *sql.DB, l HolidayLevel) error {
	t, ok := ParseDate(l.From)
	if !ok {
		return fmt.Errorf("not a date: %q", l.From)
	}
	raw, err := json.Marshal(l)
	if err != nil {
		return err
	}
	_, err = d.ExecContext(ctx, `
		INSERT INTO levels (id, collection, set_key, position, rows, data, layout_hash, active)
		VALUES (?, ?, ?, ?, ?, ?, ?, 1)
		ON CONFLICT (id) DO NOTHING`,
		l.ID, HolidayCollection, fmt.Sprintf("%s-%d", l.Holiday, l.Year), t.Unix()/86400*100+int64(l.N),
		strings.Join(l.Rows, "\n"), string(raw), catalog.LayoutHash(l.Rows))
	return err
}

// ReleasedHolidays lists the holiday levels served at the time now (their day has begun): the newest holiday first, its
// levels in order.
func ReleasedHolidays(ctx context.Context, d *sql.DB, now time.Time) ([]json.RawMessage, error) {
	return releasedHolidays(ctx, d, HolidayCollection, now)
}

func releasedHolidays(ctx context.Context, d *sql.DB, collection string, now time.Time) ([]json.RawMessage, error) {
	rows, err := d.QueryContext(ctx, `
		SELECT data FROM levels WHERE collection = ? AND active = 1 AND json_extract(data, '$.day') <= ?
		ORDER BY position / 100 DESC, position`, collection, Today(now))
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []json.RawMessage{}
	for rows.Next() {
		var data string
		if err := rows.Scan(&data); err != nil {
			return nil, err
		}
		out = append(out, json.RawMessage(data))
	}
	return out, rows.Err()
}

// FillHolidays generates and stores the missing holiday levels, the most urgent first (see HolidaysWanted, asked again
// after each level, so a holiday whose month ahead begins meanwhile does not wait behind older ones). It returns when
// they are done or ctx ends. A level the generator finds nothing for is left out until the next run.
func FillHolidays(ctx context.Context, d *sql.DB, now func() time.Time) error {
	failed := map[HolidayRef]bool{}
	for {
		refs, err := HolidaysWanted(ctx, d, now())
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
		id := HolidayID(ref.Holiday, ref.Year, ref.N)
		l, err := GenerateHoliday(ctx, ref)
		if ctx.Err() != nil {
			return ctx.Err()
		}
		if err != nil {
			log.Printf("holiday %s: %v", id, err)
			failed[ref] = true
			continue
		}
		if err := StoreHoliday(ctx, d, l); err != nil {
			return err
		}
		log.Printf("holiday %s: %s level (score %d) in %s", id, l.Label, l.Score, time.Since(start).Round(time.Second))
	}
}

// RunHolidays keeps the holiday levels generated ahead: now, then every hour, until ctx ends. It runs beside Run, so
// a long holiday search never holds up a daily challenge.
func RunHolidays(ctx context.Context, d *sql.DB) {
	for {
		if err := FillHolidays(ctx, d, time.Now); err != nil && ctx.Err() == nil {
			log.Printf("holiday: %v", err)
		}
		select {
		case <-ctx.Done():
			return
		case <-time.After(time.Hour):
		}
	}
}

// Package scores keeps the results of the score-based modes (Bubbles Zen and Rush, all of Jewels'): one value per player, game, mode
// and day. The app trusts its own rules, like with the progress; the server keeps the larger value of a day, so sending
// the same day again is harmless, and adds a mode's days up for its board as the mode says.
package scores

import (
	"context"
	"database/sql"
	"errors"
	"time"
)

// now is the clock, replaced in tests.
var now = func() time.Time { return time.Now().UTC() }

// Combine tells how a mode's days make up its board value.
type Combine int

const (
	Sum  Combine = iota // every day added up (points that only grow)
	Best                // the best day (a best run)
)

// Mode is a score-based mode of a game.
type Mode struct {
	Game    string
	Mode    string
	Unit    string // what the value is, for the app: "points" or "ms"
	Max     int64  // the largest value a day can have
	Combine Combine
}

// Modes, in the order the leaderboard shows them. A new game adds its own here.
var Modes = []Mode{
	{Game: "bubbles", Mode: "zen", Unit: "points", Max: 10_000_000_000, Combine: Sum},
	{Game: "bubbles", Mode: "rush", Unit: "ms", Max: 86_400_000, Combine: Best},
	{Game: "jewels", Mode: "classic", Unit: "points", Max: 10_000_000_000, Combine: Best},
	{Game: "jewels", Mode: "zen", Unit: "points", Max: 10_000_000_000, Combine: Sum},
	{Game: "jewels", Mode: "rush", Unit: "points", Max: 10_000_000_000, Combine: Best},
	{Game: "jewels", Mode: "whirl", Unit: "points", Max: 10_000_000_000, Combine: Best},
	{Game: "jewels", Mode: "lanterns", Unit: "points", Max: 10_000_000_000, Combine: Best},
	{Game: "jewels", Mode: "dig", Unit: "points", Max: 10_000_000_000, Combine: Best},
}

// Find returns the mode, or false when there is none.
func Find(game, mode string) (Mode, bool) {
	for _, m := range Modes {
		if m.Game == game && m.Mode == mode {
			return m, true
		}
	}
	return Mode{}, false
}

var ErrInvalid = errors.New("invalid score")

// How far a day may lie from the server's date (UTC): a day ahead (the player's time zone), a week behind (sent late,
// after being offline).
const (
	daysAhead  = 1
	daysBehind = 7
)

const stampFormat = "2006-01-02T15:04:05.000Z07:00" // fixed width, so the text sorts like the time

func stamp(t time.Time) string { return t.UTC().Format(stampFormat) }

// validDay tells whether day is a real date close enough to today.
func validDay(day string, t time.Time) bool {
	d, err := time.Parse(time.DateOnly, day)
	if err != nil || d.Format(time.DateOnly) != day {
		return false
	}
	today, _ := time.Parse(time.DateOnly, t.UTC().Format(time.DateOnly))
	return !d.After(today.AddDate(0, 0, daysAhead)) && !d.Before(today.AddDate(0, 0, -daysBehind))
}

// Submit keeps value as the user's result of the day, unless one at least as large is stored.
func Submit(ctx context.Context, d *sql.DB, user int64, game, mode, day string, value int64) error {
	m, ok := Find(game, mode)
	t := now()
	if !ok || value < 0 || value > m.Max || !validDay(day, t) {
		return ErrInvalid
	}
	_, err := d.ExecContext(ctx, `INSERT INTO scores (user_id, game, mode, day, value, updated_at) VALUES (?, ?, ?, ?, ?, ?)
		ON CONFLICT (user_id, game, mode, day) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
		WHERE excluded.value > value`, user, game, mode, day, value, stamp(t))
	return err
}

// Row is a player's value on a board.
type Row struct {
	User    int64
	Value   int64
	Updated string // when the value last grew (RFC 3339, sorts as text)
}

// Board adds up every player's days of a mode between from and to (dates, both included; empty: no limit), as the
// mode combines them. Only players with a username are returned.
func Board(ctx context.Context, d *sql.DB, m Mode, from, to string) ([]Row, error) {
	agg := "SUM(s.value)"
	if m.Combine == Best {
		agg = "MAX(s.value)"
	}
	rows, err := d.QueryContext(ctx, `SELECT s.user_id, `+agg+`, MAX(s.updated_at) FROM scores s
		JOIN users u ON u.id = s.user_id AND u.username IS NOT NULL
		WHERE s.game = ?1 AND s.mode = ?2 AND (?3 = '' OR s.day >= ?3) AND (?4 = '' OR s.day <= ?4)
		GROUP BY s.user_id`, m.Game, m.Mode, from, to)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	all := []Row{}
	for rows.Next() {
		var r Row
		if err := rows.Scan(&r.User, &r.Value, &r.Updated); err != nil {
			return nil, err
		}
		all = append(all, r)
	}
	return all, rows.Err()
}

// MergeUsers moves the scores of one user to another when two accounts become one: per day the larger value.
func MergeUsers(ctx context.Context, tx *sql.Tx, from, into int64) error {
	for _, q := range []string{
		`INSERT INTO scores (user_id, game, mode, day, value, updated_at)
			SELECT ?2, game, mode, day, value, updated_at FROM scores WHERE user_id = ?1
			ON CONFLICT (user_id, game, mode, day) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
			WHERE excluded.value > value`,
		`DELETE FROM scores WHERE user_id = ?1`,
	} {
		if _, err := tx.ExecContext(ctx, q, from, into); err != nil {
			return err
		}
	}
	return nil
}

// Day is one of a player's own results: a mode's value on a day.
type Day struct {
	Game  string `json:"game"`
	Mode  string `json:"mode"`
	Day   string `json:"day"`
	Value int64  `json:"value"`
}

// Mine lists every result of a user, so another device can show the same totals and bests.
func Mine(ctx context.Context, d *sql.DB, user int64) ([]Day, error) {
	rows, err := d.QueryContext(ctx, `SELECT game, mode, day, value FROM scores WHERE user_id = ? ORDER BY game, mode, day`, user)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	all := []Day{}
	for rows.Next() {
		var x Day
		if err := rows.Scan(&x.Game, &x.Mode, &x.Day, &x.Value); err != nil {
			return nil, err
		}
		all = append(all, x)
	}
	return all, rows.Err()
}

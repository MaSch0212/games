// Package stats keeps the time played (per device, game and day) and makes the statistics from it and from the rest of
// the database: the admins' statistics page (Report) and a player's own numbers (Mine).
package stats

import (
	"context"
	"database/sql"
	"errors"
	"regexp"
	"time"

	"github.com/MaSch0212/games/server/internal/games"
)

// Other is the "game" of the time spent outside the games: the home page, leaderboard, achievements, settings.
const Other = "other"

const (
	// MaxEntries: a device that was offline for a long time sends at most this many days and games at once.
	MaxEntries = 400
	maxDay     = 86400 // seconds in a day
	pastDays   = 60    // a day older than this is no longer taken
)

var (
	deviceID = regexp.MustCompile(`^[0-9A-Za-z_-]{8,64}$`)
	dayRe    = regexp.MustCompile(`^\d{4}-\d{2}-\d{2}$`)

	ErrInvalid = errors.New("invalid play time")
)

// Entry is a device's total time in one game on one day (the device's local date).
type Entry struct {
	Day     string `json:"day"`
	Game    string `json:"game"`
	Seconds int    `json:"seconds"`
}

// Known tells whether time can be recorded for game.
func Known(game string) bool {
	if game == Other {
		return true
	}
	_, ok := games.ByID(game)
	return ok
}

// ValidDay tells whether day is a date as YYYY-MM-DD.
func ValidDay(day string) bool {
	if !dayRe.MatchString(day) {
		return false
	}
	_, err := time.Parse(time.DateOnly, day)
	return err == nil
}

// Record keeps a device's totals: per day and game the larger value wins, so sending a total again changes nothing.
// With user set (the device is signed in), the device's time, the earlier too, counts for that account; time that is an
// account's already stays with it, or nobody's once that account is deleted, so a second account on the device takes over nothing (a day both played on it is
// the first one's). Days that lie
// too far in the past or the future, unknown games and impossible totals are left out.
func Record(ctx context.Context, d *sql.DB, device string, user int64, entries []Entry, now time.Time) error {
	if !deviceID.MatchString(device) || len(entries) > MaxEntries {
		return ErrInvalid
	}
	now = now.UTC()
	oldest := now.AddDate(0, 0, -pastDays).Format(time.DateOnly)
	newest := now.AddDate(0, 0, 1).Format(time.DateOnly) // a device far east of UTC is a day ahead
	stamp := now.Format(time.RFC3339)
	var owner any
	if user != 0 {
		owner = user
	}
	tx, err := d.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	for _, e := range entries {
		if !Known(e.Game) || !ValidDay(e.Day) || e.Day < oldest || e.Day > newest || e.Seconds <= 0 || e.Seconds > maxDay {
			continue
		}
		if _, err := tx.ExecContext(ctx, `INSERT INTO play_time (device, game, day, seconds, user_id, owned, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?5 IS NOT NULL, ?6)
			ON CONFLICT (device, game, day) DO UPDATE SET seconds = MAX(seconds, excluded.seconds),
				user_id = CASE WHEN owned THEN user_id ELSE excluded.user_id END, owned = MAX(owned, excluded.owned),
				updated_at = CASE WHEN excluded.seconds > seconds THEN excluded.updated_at ELSE updated_at END`,
			device, e.Game, e.Day, e.Seconds, owner, stamp); err != nil {
			return err
		}
	}
	if user != 0 {
		if _, err := tx.ExecContext(ctx, `UPDATE play_time SET user_id = ?, owned = 1 WHERE device = ? AND NOT owned`, user, device); err != nil {
			return err
		}
	}
	return tx.Commit()
}

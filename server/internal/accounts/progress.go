package accounts

import (
	"context"
	"database/sql"
	"errors"
	"regexp"
)

// Progress is a player's Sokoban progress, in the shape the app keeps it.
type Progress struct {
	Best     map[string]int  `json:"best"`     // fewest moves per level id
	Flawless map[string]bool `json:"flawless"` // solved with 3 stars and without undo
	Seen     []string        `json:"seen"`     // tutorials shown
}

var ErrTooMuch = errors.New("too much progress")

const (
	maxLevels   = 20000 // the app keeps up to 1500 endless levels besides the campaign; those are dropped here
	maxFeatures = 200
	maxMoves    = 1_000_000
)

var (
	levelID = regexp.MustCompile(`^[0-9A-Za-z_-]{1,64}$`)
	feature = regexp.MustCompile(`^[a-z][a-z0-9_-]{0,31}$`)
)

// Merge adds a device's progress to the user's and returns the result. Per level the fewest moves win and a flawless
// badge is kept once earned; tutorials seen on any device count as seen. Only campaign and lab levels are kept:
// endless levels belong to the device that generated them. Entries that make no sense are skipped, not refused, so
// one broken entry never stops a device from syncing.
func Merge(ctx context.Context, d *sql.DB, user int64, p Progress) (Progress, error) {
	if len(p.Best) > maxLevels || len(p.Flawless) > maxLevels || len(p.Seen) > maxFeatures {
		return Progress{}, ErrTooMuch
	}
	tx, err := d.BeginTx(ctx, nil)
	if err != nil {
		return Progress{}, err
	}
	defer tx.Rollback()
	t := stamp(now())
	put, err := tx.PrepareContext(ctx, `
		INSERT INTO progress (user_id, level_id, best, flawless, updated_at)
		SELECT ?, id, ?, ?, ? FROM levels WHERE id = ? AND collection IN ('campaign', 'lab')
		ON CONFLICT (user_id, level_id) DO UPDATE SET
			updated_at = CASE WHEN excluded.best < best OR excluded.flawless > flawless THEN excluded.updated_at ELSE updated_at END,
			best = MIN(best, excluded.best), flawless = MAX(flawless, excluded.flawless)`)
	if err != nil {
		return Progress{}, err
	}
	defer put.Close()
	for id, moves := range p.Best {
		if !levelID.MatchString(id) || moves < 1 || moves > maxMoves {
			continue
		}
		if _, err := put.ExecContext(ctx, user, moves, p.Flawless[id], t, id); err != nil {
			return Progress{}, err
		}
	}
	for _, f := range p.Seen {
		if !feature.MatchString(f) {
			continue
		}
		if _, err := tx.ExecContext(ctx, `INSERT OR IGNORE INTO seen (user_id, feature) VALUES (?, ?)`, user, f); err != nil {
			return Progress{}, err
		}
	}
	merged, err := load(ctx, tx, user)
	if err != nil {
		return Progress{}, err
	}
	return merged, tx.Commit()
}

// Load returns the user's progress.
func Load(ctx context.Context, d *sql.DB, user int64) (Progress, error) {
	tx, err := d.BeginTx(ctx, nil)
	if err != nil {
		return Progress{}, err
	}
	defer tx.Rollback()
	return load(ctx, tx, user)
}

func load(ctx context.Context, tx *sql.Tx, user int64) (Progress, error) {
	p := Progress{Best: map[string]int{}, Flawless: map[string]bool{}, Seen: []string{}}
	rows, err := tx.QueryContext(ctx, `SELECT level_id, best, flawless FROM progress WHERE user_id = ?`, user)
	if err != nil {
		return p, err
	}
	for rows.Next() {
		var id string
		var best int
		var flawless bool
		if err := rows.Scan(&id, &best, &flawless); err != nil {
			rows.Close()
			return p, err
		}
		p.Best[id] = best
		if flawless {
			p.Flawless[id] = true
		}
	}
	rows.Close()
	if err := rows.Err(); err != nil {
		return p, err
	}
	rows, err = tx.QueryContext(ctx, `SELECT feature FROM seen WHERE user_id = ? ORDER BY feature`, user)
	if err != nil {
		return p, err
	}
	defer rows.Close()
	for rows.Next() {
		var f string
		if err := rows.Scan(&f); err != nil {
			return p, err
		}
		p.Seen = append(p.Seen, f)
	}
	return p, rows.Err()
}

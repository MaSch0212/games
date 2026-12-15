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
	Assisted map[string]int  `json:"assisted"` // fewest moves with a tip, per level id
	Optimal  map[string]bool `json:"optimal"`  // solved without undo in the best possible number of moves
	OnTime   map[string]bool `json:"onTime"`   // daily challenges solved on their own day
}

var ErrTooMuch = errors.New("too much progress")

const (
	maxLevels   = 20000 // the app keeps up to 1500 endless levels besides the campaign; those are dropped here
	maxFeatures = 200
	maxMoves    = 1_000_000
)

// The upsert of one level's progress, also used when two accounts are merged: per column the fewest moves (a missing
// result never wins) and each badge once earned.
const mergeProgress = `
	best = CASE WHEN best IS NULL THEN excluded.best WHEN excluded.best IS NULL THEN best ELSE MIN(best, excluded.best) END,
	assisted = CASE WHEN assisted IS NULL THEN excluded.assisted WHEN excluded.assisted IS NULL THEN assisted ELSE MIN(assisted, excluded.assisted) END,
	flawless = MAX(flawless, excluded.flawless),
	optimal = MAX(optimal, excluded.optimal),
	on_time = MAX(on_time, excluded.on_time)`

// better tells whether the incoming row (excluded) improves the stored one, for updated_at.
const better = `excluded.best < COALESCE(best, excluded.best + 1) OR excluded.assisted < COALESCE(assisted, excluded.assisted + 1)
	OR excluded.flawless > flawless OR excluded.optimal > optimal OR excluded.on_time > on_time`

var (
	levelID = regexp.MustCompile(`^[0-9A-Za-z_-]{1,64}$`)
	feature = regexp.MustCompile(`^[a-z][a-z0-9_-]{0,31}$`)
)

// Merge adds a device's progress to the user's and returns the result. Per level the fewest moves win (with and
// without tips apart) and a badge is kept once earned, like a daily challenge solved on time; tutorials seen on any
// device count as seen. Only campaign levels, published players' levels, daily challenges and holiday levels are kept:
// endless levels belong to the device that generated them. Entries that make no sense are skipped, not refused, so
// one broken entry never stops a device from syncing.
func Merge(ctx context.Context, d *sql.DB, user int64, p Progress) (Progress, error) {
	if len(p.Best) > maxLevels || len(p.Flawless) > maxLevels || len(p.Assisted) > maxLevels || len(p.Optimal) > maxLevels || len(p.OnTime) > maxLevels || len(p.Seen) > maxFeatures {
		return Progress{}, ErrTooMuch
	}
	tx, err := d.BeginTx(ctx, nil)
	if err != nil {
		return Progress{}, err
	}
	defer tx.Rollback()
	t := stamp(now())
	put, err := tx.PrepareContext(ctx, `
		INSERT INTO progress (user_id, level_id, best, flawless, optimal, assisted, on_time, updated_at)
		SELECT ?, id, ?, ?, ?, ?, collection = 'daily' AND ?, ? FROM levels WHERE id = ? AND collection IN ('campaign', 'community', 'daily', 'holiday')
		ON CONFLICT (user_id, level_id) DO UPDATE SET
			updated_at = CASE WHEN `+better+` THEN excluded.updated_at ELSE updated_at END,`+mergeProgress)
	if err != nil {
		return Progress{}, err
	}
	defer put.Close()
	moves := func(m map[string]int, id string) any {
		if n, ok := m[id]; ok && n >= 1 && n <= maxMoves {
			return n
		}
		return nil
	}
	ids := map[string]bool{}
	for _, m := range []map[string]int{p.Best, p.Assisted} {
		for id := range m {
			ids[id] = true
		}
	}
	for id := range ids {
		best, assisted := moves(p.Best, id), moves(p.Assisted, id)
		if !levelID.MatchString(id) || (best == nil && assisted == nil) {
			continue
		}
		if _, err := put.ExecContext(ctx, user, best, best != nil && p.Flawless[id], best != nil && p.Optimal[id], assisted, p.OnTime[id], t, id); err != nil {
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
	p := Progress{Best: map[string]int{}, Flawless: map[string]bool{}, Seen: []string{}, Assisted: map[string]int{}, Optimal: map[string]bool{}, OnTime: map[string]bool{}}
	rows, err := tx.QueryContext(ctx, `SELECT level_id, best, flawless, optimal, assisted, on_time FROM progress WHERE user_id = ?`, user)
	if err != nil {
		return p, err
	}
	for rows.Next() {
		var id string
		var best, assisted sql.NullInt64
		var flawless, optimal, onTime bool
		if err := rows.Scan(&id, &best, &flawless, &optimal, &assisted, &onTime); err != nil {
			rows.Close()
			return p, err
		}
		if best.Valid {
			p.Best[id] = int(best.Int64)
			if flawless {
				p.Flawless[id] = true
			}
			if optimal {
				p.Optimal[id] = true
			}
		}
		if assisted.Valid {
			p.Assisted[id] = int(assisted.Int64)
		}
		if onTime {
			p.OnTime[id] = true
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

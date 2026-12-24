package accounts

import (
	"context"
	"database/sql"
	"errors"
	"regexp"
	"strings"

	"github.com/MaSch0212/games/server/internal/games"
)

// Progress is a player's progress in one game, in the shape the app keeps it.
type Progress struct {
	Best     map[string]int  `json:"best"`     // fewest moves per level id; in a scored game (Bubbles, Jewels) the highest score; Hive: fewest mistakes (0 too)
	Flawless map[string]bool `json:"flawless"` // solved with 3 stars and without undo
	Seen     []string        `json:"seen"`     // tutorials shown
	Assisted map[string]int  `json:"assisted"` // fewest moves with a tip, per level id
	Optimal  map[string]bool `json:"optimal"`  // solved without undo in the best possible number of moves
	OnTime   map[string]bool `json:"onTime"`   // daily challenges solved on their own day
	// Swift is Hive's second badge (no mistake within the par time) in Optimal's place: Hive sends and gets it here.
	Swift map[string]bool `json:"swift,omitempty"`
	// Time is the fastest win without a tip, in seconds, per level id (Hive's timer); kept only with a best.
	Time map[string]int `json:"time,omitempty"`
}

var ErrTooMuch = errors.New("too much progress")

const (
	maxLevels   = 20000 // the app keeps up to 1500 endless levels besides the campaign; those are dropped here
	maxFeatures = 200
	maxMoves    = 1_000_000
	maxScore    = 1_000_000_000
	maxSeconds  = 1_000_000
)

// The upsert of one level's progress, also used when two accounts are merged: per column the fewest moves (a missing
// result never wins) and each badge once earned.
const mergeProgress = `
	best = CASE WHEN best IS NULL THEN excluded.best WHEN excluded.best IS NULL THEN best ELSE MIN(best, excluded.best) END,
	assisted = CASE WHEN assisted IS NULL THEN excluded.assisted WHEN excluded.assisted IS NULL THEN assisted ELSE MIN(assisted, excluded.assisted) END,
	flawless = MAX(flawless, excluded.flawless),
	optimal = MAX(optimal, excluded.optimal),
	on_time = MAX(on_time, excluded.on_time),
	seconds = CASE WHEN seconds IS NULL THEN excluded.seconds WHEN excluded.seconds IS NULL THEN seconds ELSE MIN(seconds, excluded.seconds) END,
	score = CASE WHEN score IS NULL THEN excluded.score WHEN excluded.score IS NULL THEN score ELSE MAX(score, excluded.score) END`

// better tells whether the incoming row (excluded) improves the stored one, for updated_at.
const better = `excluded.best < COALESCE(best, excluded.best + 1) OR excluded.assisted < COALESCE(assisted, excluded.assisted + 1)
	OR excluded.flawless > flawless OR excluded.optimal > optimal OR excluded.on_time > on_time
	OR excluded.score > COALESCE(score, excluded.score - 1) OR excluded.seconds < COALESCE(seconds, excluded.seconds + 1)`

var (
	levelID = regexp.MustCompile(`^[0-9A-Za-z_-]{1,64}$`)
	// (a dot too: Hive's cards on a technique are "tech.<technique>.<variation>", and "r2.<card>" after its cards were forgotten)
	feature = regexp.MustCompile(`^[a-z][a-z0-9_.-]{0,47}$`)
)

// Merge adds a device's progress to the user's and returns the result. Per level the fewest moves win (with and
// without tips apart) and a badge is kept once earned, like a daily challenge solved on time; tutorials seen on any
// device count as seen. Only campaign levels, published players' levels, daily challenges and holiday levels are kept
// (a game's Legacy levels among them): endless levels belong to the device that generated them. Entries that make no
// sense are skipped, not refused, so one broken entry never stops a device from syncing.
func Merge(ctx context.Context, d *sql.DB, user int64, p Progress) (Progress, error) {
	return MergeGame(ctx, d, user, games.Crates, p)
}

// in is the SQL list of a game's collections.
func in(g games.Game) string {
	return "('" + strings.Join(g.Collections(), "', '") + "')"
}

// MergeGame is Merge for one game: only its levels and help cards are taken, and its progress is answered. In a scored
// game the highest score wins and there are no tips. In a game of mistakes (Hive) 0 is a result, and its second badge
// comes and goes as Swift.
func MergeGame(ctx context.Context, d *sql.DB, user int64, g games.Game, p Progress) (Progress, error) {
	if len(p.Best) > maxLevels || len(p.Flawless) > maxLevels || len(p.Assisted) > maxLevels || len(p.Optimal) > maxLevels || len(p.OnTime) > maxLevels || len(p.Swift) > maxLevels || len(p.Time) > maxLevels || len(p.Seen) > maxFeatures {
		return Progress{}, ErrTooMuch
	}
	tx, err := d.BeginTx(ctx, nil)
	if err != nil {
		return Progress{}, err
	}
	defer tx.Rollback()
	t := stamp(now())
	put, err := tx.PrepareContext(ctx, `
		INSERT INTO progress (user_id, level_id, best, score, flawless, optimal, assisted, on_time, seconds, updated_at)
		SELECT ?, id, ?, ?, ?, ?, ?, collection IN (?, ?) AND ?, ?, ? FROM levels WHERE id = ? AND collection IN `+in(g)+`
		ON CONFLICT (user_id, level_id) DO UPDATE SET
			updated_at = CASE WHEN `+better+` THEN excluded.updated_at ELSE updated_at END,`+mergeProgress)
	if err != nil {
		return Progress{}, err
	}
	defer put.Close()
	// a Legacy challenge won on its day but synced only now keeps that
	legacyDaily := g.Daily
	if len(g.Legacy) > 0 {
		legacyDaily = g.Legacy[1]
	}
	moves := func(m map[string]int, id string) any {
		if n, ok := m[id]; ok && n >= g.MinBest() && n <= maxMoves && !g.Scored {
			return n
		}
		return nil
	}
	score := func(id string) any {
		if n, ok := p.Best[id]; ok && n >= 1 && n <= maxScore && g.Scored {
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
		best, assisted, points := moves(p.Best, id), moves(p.Assisted, id), score(id)
		if !levelID.MatchString(id) || (best == nil && assisted == nil && points == nil) {
			continue
		}
		won := best != nil || points != nil
		second := p.Optimal[id]
		if g.Swift {
			second = p.Swift[id]
		}
		var seconds any
		if n, ok := p.Time[id]; ok && best != nil && n >= 0 && n <= maxSeconds {
			seconds = n
		}
		if _, err := put.ExecContext(ctx, user, best, points, won && p.Flawless[id], won && second, assisted, g.Daily, legacyDaily, p.OnTime[id], seconds, t, id); err != nil {
			return Progress{}, err
		}
	}
	for _, f := range p.Seen {
		f = g.SeenPrefix + f
		if !feature.MatchString(f) {
			continue
		}
		if _, err := tx.ExecContext(ctx, `INSERT OR IGNORE INTO seen (user_id, feature) VALUES (?, ?)`, user, f); err != nil {
			return Progress{}, err
		}
	}
	merged, err := load(ctx, tx, user, g)
	if err != nil {
		return Progress{}, err
	}
	return merged, tx.Commit()
}

// Load returns the user's Crates progress.
func Load(ctx context.Context, d *sql.DB, user int64) (Progress, error) {
	return LoadGame(ctx, d, user, games.Crates)
}

// LoadGame returns the user's progress in a game.
func LoadGame(ctx context.Context, d *sql.DB, user int64, g games.Game) (Progress, error) {
	tx, err := d.BeginTx(ctx, nil)
	if err != nil {
		return Progress{}, err
	}
	defer tx.Rollback()
	return load(ctx, tx, user, g)
}

func load(ctx context.Context, tx *sql.Tx, user int64, g games.Game) (Progress, error) {
	p := Progress{Best: map[string]int{}, Flawless: map[string]bool{}, Seen: []string{}, Assisted: map[string]int{}, Optimal: map[string]bool{}, OnTime: map[string]bool{}}
	second := p.Optimal
	if g.Swift {
		p.Swift, p.Time = map[string]bool{}, map[string]int{}
		second = p.Swift
	}
	rows, err := tx.QueryContext(ctx, `
		SELECT p.level_id, CASE WHEN ? THEN p.score ELSE p.best END, p.flawless, p.optimal, p.assisted, p.on_time, p.seconds
		FROM progress p JOIN levels l ON l.id = p.level_id AND l.collection IN `+in(g)+`
		WHERE p.user_id = ?`, g.Scored, user)
	if err != nil {
		return p, err
	}
	for rows.Next() {
		var id string
		var best, assisted, seconds sql.NullInt64
		var flawless, optimal, onTime bool
		if err := rows.Scan(&id, &best, &flawless, &optimal, &assisted, &onTime, &seconds); err != nil {
			rows.Close()
			return p, err
		}
		if best.Valid {
			p.Best[id] = int(best.Int64)
			if flawless {
				p.Flawless[id] = true
			}
			if optimal {
				second[id] = true
			}
			if seconds.Valid && p.Time != nil {
				p.Time[id] = int(seconds.Int64)
			}
		}
		if assisted.Valid && !g.Scored {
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
		if g.SeenPrefix != "" {
			if !strings.HasPrefix(f, g.SeenPrefix) {
				continue
			}
			f = strings.TrimPrefix(f, g.SeenPrefix)
		} else if other(f) {
			continue
		}
		p.Seen = append(p.Seen, f)
	}
	return p, rows.Err()
}

// other tells whether a help card belongs to a game with a prefix of its own.
func other(f string) bool {
	for _, g := range games.All {
		if g.SeenPrefix != "" && strings.HasPrefix(f, g.SeenPrefix) {
			return true
		}
	}
	return false
}

// Package achievements keeps the achievements players earned and the counters the app keeps for them, and tells how
// many players hold each one. The app decides when an achievement is earned, as it does with the progress: the server
// only checks that what it gets makes sense.
package achievements

import (
	"context"
	"database/sql"
	"errors"
	"regexp"
	"slices"
	"strings"
	"time"

	"github.com/MaSch0212/games/server/internal/games"
)

// Sync is what a device sends: its own counters and every tier it knows to be earned (from any device).
type Sync struct {
	Device   string           `json:"device"`
	Counters map[string]int64 `json:"counters"`
	// Earned: per achievement the times (the app's clock, ms) its tiers were earned: [bronze, silver, gold]. A tier
	// earns the ones below it, so only the count and the times matter.
	Earned map[string][]int64 `json:"earned"`
}

// Community is what other players did with the player's shared levels, for the achievements about them.
type Community struct {
	Solvers int `json:"solvers"` // the most other players who solved one of the player's shared levels
	Liked   int `json:"liked"`   // the most ratings of one of the player's shared levels that averages 4 stars or more
	// BubblesSolvers is Solvers for the player's shared Bubbles levels (Bubbles has no ratings)
	BubblesSolvers int `json:"bubblesSolvers"`
	// HiveSolvers is Solvers for the player's shared Hive levels (Hive has no ratings)
	HiveSolvers int `json:"hiveSolvers"`
	// JewelsSolvers is Solvers for the player's shared Jewels levels (Jewels has no ratings)
	JewelsSolvers int `json:"jewelsSolvers"`
	// EscapeSolvers is Solvers for the player's shared Escape levels (Escape has no ratings)
	EscapeSolvers int `json:"escapeSolvers"`
	// MarblesSolvers: the same for shared Marbles levels
	MarblesSolvers int `json:"marblesSolvers"`
}

// State is everything the server keeps for a player.
type State struct {
	Earned    map[string][]int64          `json:"earned"`
	Devices   map[string]map[string]int64 `json:"devices"` // per device its counters, this one included
	Community Community                   `json:"community"`
}

// Stats is how many players hold each tier, and how many players each game has.
type Stats struct {
	// Players per game ("global" counts the players of any game): those who solved a level of it or earned one of its
	// achievements.
	Players map[string]int `json:"players"`
	// Earned: per achievement how many players hold each tier, [bronze, silver, gold].
	Earned map[string][]int `json:"earned"`
}

var ErrTooMuch = errors.New("too many achievements")

const (
	MaxTier       = 3
	maxEntries    = 500
	maxDevices    = 20 // per player; further devices still sync their earned tiers, but no counters
	maxCountValue = 1_000_000_000
)

var (
	idPattern     = regexp.MustCompile(`^[a-z][a-z0-9]{0,15}\.[a-z0-9][a-z0-9-]{0,47}$`)
	devicePattern = regexp.MustCompile(`^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$`)
)

// GameOf tells the game of an achievement or counter id: the part before the dot.
func GameOf(id string) string {
	game, _, _ := strings.Cut(id, ".")
	return game
}

var now = func() time.Time { return time.Now() }

// formerPrefix is Crates' achievements and counters under the game's former name, as an app from before the rename
// still sends them (until it updates). They are kept under the new name, as migration 0017 moved the stored ones.
const formerPrefix = "sokoban."

func current(id string) string {
	if rest, ok := strings.CutPrefix(id, formerPrefix); ok {
		return games.Crates.ID + "." + rest
	}
	return id
}

// Merge adds a device's achievements and counters to the player's and returns the result. A tier is kept once earned
// (with the earliest time it was earned), a counter keeps its largest value. Entries that make no sense are skipped,
// not refused, so one broken entry never stops a device from syncing.
func Merge(ctx context.Context, d *sql.DB, user int64, s Sync) (State, error) {
	if len(s.Counters) > maxEntries || len(s.Earned) > maxEntries {
		return State{}, ErrTooMuch
	}
	tx, err := d.BeginTx(ctx, nil)
	if err != nil {
		return State{}, err
	}
	defer tx.Rollback()

	latest := now().Add(24 * time.Hour).UnixMilli()
	put, err := tx.PrepareContext(ctx, `
		INSERT INTO achievements (user_id, achievement, tier, earned_at) VALUES (?, ?, ?, ?)
		ON CONFLICT (user_id, achievement, tier) DO UPDATE SET earned_at = MIN(earned_at, excluded.earned_at)`)
	if err != nil {
		return State{}, err
	}
	defer put.Close()
	for id, times := range s.Earned {
		if !idPattern.MatchString(id) {
			continue
		}
		id = current(id)
		for i, at := range times[:min(len(times), MaxTier)] {
			if at <= 0 || at > latest {
				at = now().UnixMilli()
			}
			if _, err := put.ExecContext(ctx, user, id, i+1, at); err != nil {
				return State{}, err
			}
		}
	}

	if devicePattern.MatchString(s.Device) && len(s.Counters) > 0 {
		var known, devices int
		if err := tx.QueryRowContext(ctx, `SELECT COUNT(*) FILTER (WHERE device = ?), COUNT(DISTINCT device) FROM achievement_counters WHERE user_id = ?`,
			s.Device, user).Scan(&known, &devices); err != nil {
			return State{}, err
		}
		if known > 0 || devices < maxDevices {
			count, err := tx.PrepareContext(ctx, `
				INSERT INTO achievement_counters (user_id, device, name, value) VALUES (?, ?, ?, ?)
				ON CONFLICT (user_id, device, name) DO UPDATE SET value = MAX(value, excluded.value)`)
			if err != nil {
				return State{}, err
			}
			defer count.Close()
			for name, v := range s.Counters {
				if !idPattern.MatchString(name) || v <= 0 || v > maxCountValue {
					continue
				}
				name = current(name)
				if _, err := count.ExecContext(ctx, user, s.Device, name, v); err != nil {
					return State{}, err
				}
			}
		}
	}

	st, err := load(ctx, tx, user)
	if err != nil {
		return State{}, err
	}
	return st, tx.Commit()
}

// Load returns what the server keeps for a player.
func Load(ctx context.Context, d *sql.DB, user int64) (State, error) {
	tx, err := d.BeginTx(ctx, nil)
	if err != nil {
		return State{}, err
	}
	defer tx.Rollback()
	return load(ctx, tx, user)
}

func load(ctx context.Context, tx *sql.Tx, user int64) (State, error) {
	st := State{Earned: map[string][]int64{}, Devices: map[string]map[string]int64{}}
	rows, err := tx.QueryContext(ctx, `SELECT achievement, tier, earned_at FROM achievements WHERE user_id = ? ORDER BY achievement, tier`, user)
	if err != nil {
		return st, err
	}
	for rows.Next() {
		var id string
		var tier int
		var at int64
		if err := rows.Scan(&id, &tier, &at); err != nil {
			rows.Close()
			return st, err
		}
		if tier < 1 || tier > MaxTier {
			continue
		}
		times := st.Earned[id]
		for len(times) < tier {
			times = append(times, at) // a tier above earns the ones below: they get its time if they have none
		}
		times[tier-1] = at
		st.Earned[id] = times
	}
	rows.Close()
	if err := rows.Err(); err != nil {
		return st, err
	}

	rows, err = tx.QueryContext(ctx, `SELECT device, name, value FROM achievement_counters WHERE user_id = ?`, user)
	if err != nil {
		return st, err
	}
	for rows.Next() {
		var device, name string
		var v int64
		if err := rows.Scan(&device, &name, &v); err != nil {
			rows.Close()
			return st, err
		}
		if st.Devices[device] == nil {
			st.Devices[device] = map[string]int64{}
		}
		st.Devices[device][name] = v
	}
	rows.Close()
	if err := rows.Err(); err != nil {
		return st, err
	}

	st.Community, err = community(ctx, tx, user)
	return st, err
}

// community looks at the player's shared levels: how many other players solved them, and how they were rated.
// Each game's levels count for its own achievements only.
func community(ctx context.Context, tx *sql.Tx, user int64) (Community, error) {
	var c Community
	solvers := func(game string, into *int) error {
		return tx.QueryRowContext(ctx, `
		SELECT COALESCE(MAX(n), 0) FROM (
			SELECT COUNT(DISTINCT p.user_id) AS n
			FROM user_levels l JOIN progress p ON p.level_id = l.id AND p.user_id != l.user_id
			WHERE l.user_id = ? AND l.game = ? AND l.published_at IS NOT NULL
			GROUP BY l.id)`, user, game).Scan(into)
	}
	if err := solvers("crates", &c.Solvers); err != nil {
		return c, err
	}
	if err := solvers("bubbles", &c.BubblesSolvers); err != nil {
		return c, err
	}
	if err := solvers("hive", &c.HiveSolvers); err != nil {
		return c, err
	}
	if err := solvers("jewels", &c.JewelsSolvers); err != nil {
		return c, err
	}
	if err := solvers("escape", &c.EscapeSolvers); err != nil {
		return c, err
	}
	if err := solvers("marbles", &c.MarblesSolvers); err != nil {
		return c, err
	}
	err := tx.QueryRowContext(ctx, `
		SELECT COALESCE(MAX(n), 0) FROM (
			SELECT COUNT(*) AS n
			FROM user_levels l JOIN ratings r ON r.level_id = l.id
			WHERE l.user_id = ? AND l.game = 'crates' AND l.published_at IS NOT NULL
			GROUP BY l.id HAVING AVG(r.stars) >= 4)`, user).Scan(&c.Liked)
	return c, err
}

// Count tells how many players hold each tier of each achievement, and how many players each game has.
func Count(ctx context.Context, d *sql.DB) (Stats, error) {
	s := Stats{Players: map[string]int{}, Earned: map[string][]int{}}
	players := map[string]map[int64]bool{"global": {}}
	add := func(game string, user int64) {
		if players[game] == nil {
			players[game] = map[int64]bool{}
		}
		players[game][user] = true
		players["global"][user] = true
	}

	// solving a level makes a player of its game (its collections: internal/games)
	rows, err := d.QueryContext(ctx, `SELECT DISTINCT p.user_id, l.collection FROM progress p JOIN levels l ON l.id = p.level_id`)
	if err != nil {
		return s, err
	}
	for rows.Next() {
		var user int64
		var collection string
		if err := rows.Scan(&user, &collection); err != nil {
			rows.Close()
			return s, err
		}
		for _, g := range games.All {
			if slices.Contains(g.Collections(), collection) {
				add(g.ID, user)
			}
		}
	}
	rows.Close()
	if err := rows.Err(); err != nil {
		return s, err
	}

	rows, err = d.QueryContext(ctx, `SELECT user_id, achievement, MAX(tier) FROM achievements GROUP BY user_id, achievement`)
	if err != nil {
		return s, err
	}
	defer rows.Close()
	for rows.Next() {
		var user int64
		var id string
		var tier int
		if err := rows.Scan(&user, &id, &tier); err != nil {
			return s, err
		}
		if game := GameOf(id); game != "global" {
			add(game, user)
		}
		tier = min(max(tier, 1), MaxTier)
		counts := s.Earned[id]
		for len(counts) < MaxTier {
			counts = append(counts, 0)
		}
		for i := range tier {
			counts[i]++
		}
		s.Earned[id] = counts
	}
	if err := rows.Err(); err != nil {
		return s, err
	}
	for game, users := range players {
		s.Players[game] = len(users)
	}
	return s, nil
}

// MergeUsers moves the achievements and counters of one user to another, when two accounts become one.
func MergeUsers(ctx context.Context, tx *sql.Tx, from, into int64) error {
	for _, q := range []string{
		`INSERT INTO achievements (user_id, achievement, tier, earned_at)
			SELECT ?2, achievement, tier, earned_at FROM achievements WHERE user_id = ?1
			ON CONFLICT (user_id, achievement, tier) DO UPDATE SET earned_at = MIN(earned_at, excluded.earned_at)`,
		`INSERT INTO achievement_counters (user_id, device, name, value)
			SELECT ?2, device, name, value FROM achievement_counters WHERE user_id = ?1
			ON CONFLICT (user_id, device, name) DO UPDATE SET value = MAX(value, excluded.value)`,
		`DELETE FROM achievements WHERE user_id = ?1`,
		`DELETE FROM achievement_counters WHERE user_id = ?1`,
	} {
		if _, err := tx.ExecContext(ctx, q, from, into); err != nil {
			return err
		}
	}
	return nil
}

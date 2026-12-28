// Package leaderboard ranks the players who chose a username, per game and over all games. Only the username is ever
// shown: players without one do not appear, and nothing of their sign-in accounts is used.
package leaderboard

import (
	"context"
	"database/sql"
	"math"
	"sort"
	"strings"
	"time"

	"github.com/MaSch0212/games/server/internal/daily"
	"github.com/MaSch0212/games/server/internal/games"
	"github.com/MaSch0212/games/server/internal/scores"
)

// now is the clock, replaced in tests.
var now = time.Now

// Top is how many players a board lists; the own entry is sent besides when it is further down.
const Top = 100

// Overall is the id of the board over all games.
const Overall = "overall"

// Stats is what a player achieved in a game.
type Stats struct {
	Score  int `json:"score"`
	Stars  int `json:"stars"`
	Badges int `json:"badges"`
	Solved int `json:"solved"`
}

func (s *Stats) add(o Stats) {
	s.Score += o.Score
	s.Stars += o.Stars
	s.Badges += o.Badges
	s.Solved += o.Solved
}

// Entry is one row of a board. Players with the same score share a rank.
type Entry struct {
	Rank     int    `json:"rank"`
	Username string `json:"username"`
	Stats
	Me   bool  `json:"me,omitempty"`
	Next *Next `json:"next,omitempty"` // only on the board's own entry (Board.Me); nil for the first
	user int64
}

// Next is the next player ahead: the last one with a better score, not one with the same.
type Next struct {
	Rank     int    `json:"rank"`
	Username string `json:"username"`
	Behind   int    `json:"behind"` // how far it is to their score, in the board's unit
}

// Board is the ranking of one game, or of all of them, or of a score-based mode of a game (Mode and Unit set; Score
// is then the mode's value, in Unit, and the other stats are 0), or of levels of a game that count apart from its own
// board (Mode without Unit: Hive's Legacy levels; everything else as on a game's board).
type Board struct {
	Game    string  `json:"game"`
	Mode    string  `json:"mode,omitempty"`
	Unit    string  `json:"unit,omitempty"` // of a score-based mode: "points" or "ms"
	Levels  int     `json:"levels"`         // levels there are to solve, for "12 of 580"
	Entries []Entry `json:"entries"`
	Me      *Entry  `json:"me"` // the own entry; nil without a username or anything solved
}

// game adds up every ranked player's stats in one game, and tells how many levels it has.
type game struct {
	id    string
	stats func(ctx context.Context, d *sql.DB) (map[int64]Stats, int, error)
}

// games, in the order the app shows them. A new game adds its own function here.
var ranked = []game{{games.Crates.ID, crates}, {games.Bubbles.ID, bubbles}, {games.Hive.ID, hive}, {games.Jewels.ID, jewels}, {games.Escape.ID, escape}, {games.Marbles.ID, marbles}}

// Points per campaign level of a game of moves (Crates, and Escape and Marbles, which are about as hard): 12 per difficulty tier for solving it (half when only solved with a tip), 6 per
// star and 12 for each badge: Flawless (3 stars without undo) and Optimal (the best possible number of moves, without
// undo or a tip). The campaign and the holiday levels count and, at half the points, the daily challenges (late solves
// too, so players who join later can catch up): the same levels for everyone, and nobody can add more. Players' own
// levels do not count.
const (
	pointsPerTier  = 12
	pointsPerStar  = 6
	pointsPerBadge = 12
)

// dailyShare: a daily challenge earns this part of what a campaign level of the same difficulty earns.
const dailyShare = 0.5

// starsFor is the app's rule (core/engine.js): three stars within 20 % of par, two within 60 %.
func starsFor(moves, par int) int {
	round := func(x float64) int { return int(math.Floor(x + 0.5)) }
	if moves <= par+max(1, round(float64(par)*0.2)) {
		return 3
	}
	if moves <= par+max(3, round(float64(par)*0.6)) {
		return 2
	}
	return 1
}

// marblesStars is Marbles' rule (web/src/marbles/core/stars.js): three stars up to two thirds of the way from par to a full
// belt, two while it was not full; marbles lie on the belt in threes, and room counts threes. A par of 1 stands for a belt
// that was always empty.
func marblesStars(made, par, room int) int {
	if par <= 1 {
		par = 0
	}
	three := par + max(3, max(0, room*3-par)*2/9*3)
	if made <= three {
		return 3
	}
	if made <= max(three+3, room*3-3) {
		return 2
	}
	return 1
}

// movesStars are the stars of a result in g, a game of moves; room: the level's, in Marbles.
func movesStars(g games.Game, moves, par, room int) int {
	if g.ID == games.Marbles.ID {
		return marblesStars(moves, par, room)
	}
	return starsFor(moves, par)
}

func crates(ctx context.Context, d *sql.DB) (map[int64]Stats, int, error) {
	return movesStats(ctx, d, games.Crates)
}

func escape(ctx context.Context, d *sql.DB) (map[int64]Stats, int, error) {
	return movesStats(ctx, d, games.Escape)
}

// marbles: the result is how full the belt ever was, with stars by a rule of its own.
func marbles(ctx context.Context, d *sql.DB) (map[int64]Stats, int, error) {
	return movesStats(ctx, d, games.Marbles)
}

// movesStats adds up every ranked player's stats on the levels of g, a game of moves, that count (countedIn), and tells
// how many such levels there are.
func movesStats(ctx context.Context, d *sql.DB, g games.Game) (map[int64]Stats, int, error) {
	today := daily.Today(now())
	var levels int
	if err := d.QueryRowContext(ctx, `SELECT COUNT(*) FROM levels l WHERE `+countedIn(g), today, today).Scan(&levels); err != nil {
		return nil, 0, err
	}
	rows, err := d.QueryContext(ctx, `
		SELECT p.user_id, p.best, p.assisted, p.flawless, p.optimal,
			COALESCE(json_extract(l.data, '$.par'), 0), COALESCE(json_extract(l.data, '$.room'), 0), COALESCE(json_extract(l.data, '$.tier'), 1), l.collection = ?
		FROM progress p
		JOIN users u ON u.id = p.user_id AND u.username IS NOT NULL
		JOIN levels l ON l.id = p.level_id AND `+countedIn(g), g.Daily, today, today)
	if err != nil {
		return nil, 0, err
	}
	defer rows.Close()
	all := map[int64]Stats{}
	for rows.Next() {
		var user int64
		var best, assisted sql.NullInt64
		var flawless, optimal, isDaily bool
		var par, room, tier int
		if err := rows.Scan(&user, &best, &assisted, &flawless, &optimal, &par, &room, &tier, &isDaily); err != nil {
			return nil, 0, err
		}
		moves := best
		if !moves.Valid {
			moves = assisted
		}
		if !moves.Valid {
			continue
		}
		tier = min(max(tier, 1), 5)
		s := Stats{Solved: 1, Stars: movesStars(g, int(moves.Int64), par, room)}
		s.Score = tier*pointsPerTier + s.Stars*pointsPerStar
		if !best.Valid {
			s.Score -= tier * pointsPerTier / 2
		}
		if best.Valid && flawless {
			s.Badges++
			s.Score += pointsPerBadge
		}
		if best.Valid && optimal {
			s.Badges++
			s.Score += pointsPerBadge
		}
		if isDaily {
			s.Score = int(math.Round(float64(s.Score) * dailyShare))
		}
		sum := all[user]
		sum.add(s)
		all[user] = sum
	}
	return all, levels, rows.Err()
}

// usernames of the players who chose one, by user.
func usernames(ctx context.Context, d *sql.DB) (map[int64]string, error) {
	rows, err := d.QueryContext(ctx, `SELECT id, username FROM users WHERE username IS NOT NULL`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	names := map[int64]string{}
	for rows.Next() {
		var id int64
		var name string
		if err := rows.Scan(&id, &name); err != nil {
			return nil, err
		}
		names[id] = name
	}
	return names, rows.Err()
}

// Compute builds the board over all games, one per game, the one of Hive's Legacy levels and one per score-based
// mode. me is the asking player (0: not signed in).
func Compute(ctx context.Context, d *sql.DB, me int64) ([]Board, error) {
	names, err := usernames(ctx, d)
	if err != nil {
		return nil, err
	}

	overall := map[int64]Stats{}
	total := 0
	boards := []Board{{Game: Overall}}
	for _, g := range ranked {
		stats, levels, err := g.stats(ctx, d)
		if err != nil {
			return nil, err
		}
		for user, s := range stats {
			sum := overall[user]
			sum.add(s)
			overall[user] = sum
		}
		total += levels
		boards = append(boards, rank(g.id, levels, stats, names, me))
	}
	boards[0] = rank(Overall, total, overall, names, me)
	// Hive's Legacy levels have a board of their own, apart from Hive's and the overall one
	stats, levels, err := hiveLegacy(ctx, d)
	if err != nil {
		return nil, err
	}
	legacy := rank(games.Hive.ID, levels, stats, names, me)
	legacy.Mode = LegacyMode
	boards = append(boards, legacy)
	// the score-based modes have boards of their own, apart from the overall one
	for _, m := range scores.Modes {
		b, err := ModeBoard(ctx, d, m, "", "", me)
		if err != nil {
			return nil, err
		}
		boards = append(boards, b)
	}
	return boards, nil
}

// ModeBoard ranks a score-based mode by the players' values between the dates from and to (both included; empty: no
// limit): the highest first, on a tie the one who got there first, then by name. me is the asking player (0: not
// signed in).
func ModeBoard(ctx context.Context, d *sql.DB, m scores.Mode, from, to string, me int64) (Board, error) {
	rows, err := scores.Board(ctx, d, m, from, to)
	if err != nil {
		return Board{}, err
	}
	names, err := usernames(ctx, d)
	if err != nil {
		return Board{}, err
	}
	updated := map[int64]string{}
	all := make([]Entry, 0, len(rows))
	for _, r := range rows {
		if name, ok := names[r.User]; ok && r.Value > 0 {
			all = append(all, Entry{Username: name, Stats: Stats{Score: int(r.Value)}, Me: r.User == me && me != 0, user: r.User})
			updated[r.User] = r.Updated
		}
	}
	sort.Slice(all, func(i, j int) bool {
		a, b := all[i], all[j]
		if a.Score != b.Score {
			return a.Score > b.Score
		}
		if updated[a.user] != updated[b.user] {
			return updated[a.user] < updated[b.user]
		}
		return strings.ToLower(a.Username) < strings.ToLower(b.Username)
	})
	b := Board{Game: m.Game, Mode: m.Mode, Unit: m.Unit}
	b.Entries = place(all, &b)
	return b, nil
}

// place numbers the entries (the same score, the same rank), finds the own one with the next player ahead, and keeps the
// top. all is sorted, the best (the highest score) first.
func place(all []Entry, b *Board) []Entry {
	var ahead *Entry // the last one with a better score than all[i]
	for i := range all {
		if i > 0 && all[i].Score != all[i-1].Score {
			ahead = &all[i-1]
		}
		if i > 0 && all[i].Score == all[i-1].Score {
			all[i].Rank = all[i-1].Rank
		} else {
			all[i].Rank = i + 1
		}
		if all[i].Me {
			e := all[i]
			if ahead != nil {
				e.Next = &Next{Rank: ahead.Rank, Username: ahead.Username, Behind: ahead.Score - e.Score}
			}
			b.Me = &e
		}
	}
	return all[:min(len(all), Top)]
}

func rank(id string, levels int, stats map[int64]Stats, names map[int64]string, me int64) Board {
	all := make([]Entry, 0, len(stats))
	for user, s := range stats {
		if name, ok := names[user]; ok && s.Score > 0 {
			all = append(all, Entry{Username: name, Stats: s, Me: user == me && me != 0, user: user})
		}
	}
	sort.Slice(all, func(i, j int) bool {
		a, b := all[i], all[j]
		if a.Score != b.Score {
			return a.Score > b.Score
		}
		if a.Stars != b.Stars {
			return a.Stars > b.Stars
		}
		return strings.ToLower(a.Username) < strings.ToLower(b.Username)
	})
	b := Board{Game: id, Levels: levels}
	b.Entries = place(all, &b)
	return b
}

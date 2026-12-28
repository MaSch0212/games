package leaderboard

import (
	"context"
	"database/sql"
	"encoding/json"
	"sort"
	"strings"
	"time"

	"github.com/MaSch0212/games/server/internal/daily"
	"github.com/MaSch0212/games/server/internal/games"
)

// DailyResult is how one player solved a level. Only players with a username are listed, under that name alone.
type DailyResult struct {
	Rank     int    `json:"rank"`
	Username string `json:"username"`
	Moves    int    `json:"moves,omitempty"`    // Crates and Escape: the fewest moves (Marbles: marbles on the belt) without a tip, else with one
	Points   int    `json:"points,omitempty"`   // a scored game (Bubbles, Jewels): the highest score
	Mistakes *int   `json:"mistakes,omitempty"` // Hive: the fewest mistakes without a tip, else with one (0 is sent)
	Seconds  int    `json:"seconds,omitempty"`  // Hive: the fastest win without a tip, when known
	Stars    int    `json:"stars"`
	Flawless bool   `json:"flawless,omitempty"`
	Optimal  bool   `json:"optimal,omitempty"`
	Swift    bool   `json:"swift,omitempty"`    // Hive's second badge, in Optimal's place
	Assisted bool   `json:"assisted,omitempty"` // only solved with a tip so far
	OnTime   bool   `json:"onTime,omitempty"`
	Me       bool   `json:"me,omitempty"`
}

// LevelResults of a level: who solved it and how.
type LevelResults struct {
	Par     int           `json:"par"`    // Crates and Escape: the fewest moves possible; Marbles: the fewest marbles on the belt; Bubbles: the fewest shots; Hive: seconds; Jewels: the moves for Optimal
	Solved  int           `json:"solved"` // players with a username who solved it
	Entries []DailyResult `json:"entries"`
	Me      *DailyResult  `json:"me"`
}

// DailyResults of a daily challenge.
type DailyResults struct {
	Date string `json:"date"`
	LevelResults
}

// Daily lists how the players with a username solved a game's challenge of date (see Results). It returns sql.ErrNoRows
// when there is no released challenge for the date.
func Daily(ctx context.Context, d *sql.DB, g games.Game, date string, me int64, now time.Time) (DailyResults, error) {
	var id string
	err := d.QueryRowContext(ctx, `SELECT id FROM levels WHERE collection = ? AND active = 1 AND json_extract(data, '$.date') = ?`, g.Daily, date).Scan(&id)
	if err != nil {
		return DailyResults{}, err
	}
	r, err := Results(ctx, d, g, id, me, now)
	return DailyResults{Date: date, LevelResults: r}, err
}

// Results lists the players with a username who solved one of a game's own levels (campaign, daily, holiday, and those of
// its Legacy): the best result first (Crates: the fewest moves, wins without a tip before those with one; Bubbles
// and Jewels: the most points; Hive: the fewest mistakes, wins without a tip first, then the fastest win), then those
// who solved it on
// its day. me is the asking player (0: not signed in). It returns sql.ErrNoRows for any other level and for one that is
// not released yet.
func Results(ctx context.Context, d *sql.DB, g games.Game, id string, me int64, now time.Time) (LevelResults, error) {
	par, all, err := solvers(ctx, d, g, id, me, now)
	if err != nil {
		return LevelResults{}, err
	}
	out := LevelResults{Par: par, Solved: len(all), Entries: []DailyResult{}}
	for i := range all {
		if all[i].Me {
			e := all[i].DailyResult
			out.Me = &e
		}
		if i < Top {
			out.Entries = append(out.Entries, all[i].DailyResult)
		}
	}
	return out, nil
}

// solver is one player's result, with what it is ranked by.
type solver struct {
	DailyResult
	user    int64
	result  int // moves or mistakes, the fewer the better
	seconds int // Hive: the fastest win; 0 when not known
}

// solvers are all players of Results, ranked, and the level's par.
func solvers(ctx context.Context, d *sql.DB, g games.Game, id string, me int64, now time.Time) (int, []solver, error) {
	own := append([]string{g.Campaign, g.Daily, g.Holiday}, g.Legacy...)
	args := []any{id, daily.Today(now)}
	for _, c := range own {
		args = append(args, c)
	}
	var data string
	err := d.QueryRowContext(ctx, `SELECT data FROM levels WHERE id = ? AND active = 1
		AND COALESCE(json_extract(data, '$.date'), json_extract(data, '$.day'), '') <= ?
		AND collection IN (?`+strings.Repeat(", ?", len(own)-1)+`)`, args...).Scan(&data)
	if err != nil {
		return 0, nil, err
	}
	var l struct {
		Par   int       `json:"par"`
		Room  int       `json:"room"`
		Stars []float64 `json:"stars"`
		Best  float64   `json:"points"`
	}
	if err := json.Unmarshal([]byte(data), &l); err != nil {
		return 0, nil, err
	}
	rows, err := d.QueryContext(ctx, `
		SELECT u.id, u.username, p.best, p.assisted, p.score, p.flawless, p.optimal, p.on_time, p.seconds
		FROM progress p JOIN users u ON u.id = p.user_id AND u.username IS NOT NULL
		WHERE p.level_id = ?`, id)
	if err != nil {
		return 0, nil, err
	}
	defer rows.Close()
	var all []solver
	for rows.Next() {
		var r solver
		var best, assisted, score, seconds sql.NullInt64
		if err := rows.Scan(&r.user, &r.Username, &best, &assisted, &score, &r.Flawless, &r.Optimal, &r.OnTime, &seconds); err != nil {
			return 0, nil, err
		}
		switch {
		case g.Scored:
			if !score.Valid {
				continue
			}
			r.Points = int(score.Int64)
		case best.Valid:
			r.Moves = int(best.Int64)
		case assisted.Valid:
			r.Moves, r.Assisted, r.Flawless, r.Optimal = int(assisted.Int64), true, false, false
		default:
			continue
		}
		r.result = r.Moves
		switch {
		case g.Scored:
			r.Stars = scoredStars(int(score.Int64), l.Stars, l.Best)
		case g.Mistakes:
			lines := make([]int, len(l.Stars))
			for i, x := range l.Stars {
				lines[i] = int(x)
			}
			r.Stars = hiveStars(r.Moves, lines)
			n := r.Moves
			r.Mistakes, r.Moves = &n, 0
			if seconds.Valid && !r.Assisted {
				r.seconds, r.Seconds = int(seconds.Int64), int(seconds.Int64)
			}
		default:
			r.Stars = movesStars(g, r.Moves, l.Par, l.Room)
		}
		if g.Swift {
			r.Swift, r.Optimal = r.Optimal, false
		}
		r.Me = me != 0 && r.user == me
		all = append(all, r)
	}
	if err := rows.Err(); err != nil {
		return 0, nil, err
	}
	sort.Slice(all, func(i, j int) bool {
		a, b := all[i], all[j]
		if a.Assisted != b.Assisted {
			return !a.Assisted
		}
		if a.result != b.result {
			return a.result < b.result
		}
		if a.Points != b.Points {
			return a.Points > b.Points
		}
		if a.seconds != b.seconds { // a known time before none, the faster first
			return a.seconds != 0 && (b.seconds == 0 || a.seconds < b.seconds)
		}
		if a.OnTime != b.OnTime {
			return a.OnTime
		}
		return strings.ToLower(a.Username) < strings.ToLower(b.Username)
	})
	for i := range all {
		same := i > 0 && all[i].result == all[i-1].result && all[i].Points == all[i-1].Points && all[i].Assisted == all[i-1].Assisted &&
			all[i].seconds == all[i-1].seconds
		if same {
			all[i].Rank = all[i-1].Rank
		} else {
			all[i].Rank = i + 1
		}
	}
	return l.Par, all, nil
}

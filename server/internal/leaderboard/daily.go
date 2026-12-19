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

// DailyResult is how one player solved a daily challenge. Only players with a username are listed, under that name alone.
type DailyResult struct {
	Rank     int    `json:"rank"`
	Username string `json:"username"`
	Moves    int    `json:"moves,omitempty"`    // Sokoban: the fewest moves without a tip, else with one
	Points   int    `json:"points,omitempty"`   // a scored game (Bubbles): the highest score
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

// DailyResults of a daily challenge: who solved it and how.
type DailyResults struct {
	Date    string        `json:"date"`
	Par     int           `json:"par"`    // Sokoban: the fewest moves possible; Bubbles: the fewest shots; Hive: seconds
	Solved  int           `json:"solved"` // players with a username who solved it
	Entries []DailyResult `json:"entries"`
	Me      *DailyResult  `json:"me"`
}

// Daily lists the players with a username who solved a game's challenge of date: the best result first (Sokoban: the
// fewest moves, wins without a tip before those with one; Bubbles: the most points; Hive: the fewest mistakes, wins
// without a tip first, then the fastest win), then those who solved it on its day. me is the asking player (0: not signed in). It returns sql.ErrNoRows when there is no released challenge for the
// date.
func Daily(ctx context.Context, d *sql.DB, g games.Game, date string, me int64, now time.Time) (DailyResults, error) {
	var data string
	err := d.QueryRowContext(ctx, `SELECT data FROM levels WHERE collection = ? AND active = 1 AND json_extract(data, '$.date') = ? AND json_extract(data, '$.date') <= ?`,
		g.Daily, date, daily.Today(now)).Scan(&data)
	if err != nil {
		return DailyResults{}, err
	}
	var l struct {
		ID    string    `json:"id"`
		Par   int       `json:"par"`
		Stars []float64 `json:"stars"`
		Best  float64   `json:"points"`
	}
	if err := json.Unmarshal([]byte(data), &l); err != nil {
		return DailyResults{}, err
	}
	rows, err := d.QueryContext(ctx, `
		SELECT u.id, u.username, p.best, p.assisted, p.score, p.flawless, p.optimal, p.on_time, p.seconds
		FROM progress p JOIN users u ON u.id = p.user_id AND u.username IS NOT NULL
		WHERE p.level_id = ?`, l.ID)
	if err != nil {
		return DailyResults{}, err
	}
	defer rows.Close()
	type row struct {
		DailyResult
		user    int64
		result  int // moves or mistakes, the fewer the better
		seconds int // Hive: the fastest win; 0 when not known
	}
	var all []row
	for rows.Next() {
		var r row
		var best, assisted, score, seconds sql.NullInt64
		if err := rows.Scan(&r.user, &r.Username, &best, &assisted, &score, &r.Flawless, &r.Optimal, &r.OnTime, &seconds); err != nil {
			return DailyResults{}, err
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
			r.Stars = bubbleStars(int(score.Int64), l.Stars, l.Best)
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
			r.Stars = starsFor(r.Moves, l.Par)
		}
		if g.Swift {
			r.Swift, r.Optimal = r.Optimal, false
		}
		r.Me = me != 0 && r.user == me
		all = append(all, r)
	}
	if err := rows.Err(); err != nil {
		return DailyResults{}, err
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
	out := DailyResults{Date: date, Par: l.Par, Solved: len(all), Entries: []DailyResult{}}
	for i := range all {
		same := i > 0 && all[i].result == all[i-1].result && all[i].Points == all[i-1].Points && all[i].Assisted == all[i-1].Assisted &&
			all[i].seconds == all[i-1].seconds
		if same {
			all[i].Rank = all[i-1].Rank
		} else {
			all[i].Rank = i + 1
		}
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

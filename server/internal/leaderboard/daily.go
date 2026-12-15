package leaderboard

import (
	"context"
	"database/sql"
	"encoding/json"
	"sort"
	"strings"
	"time"

	"github.com/MaSch0212/games/server/internal/daily"
)

// DailyResult is how one player solved a daily challenge. Only players with a username are listed, under that name alone.
type DailyResult struct {
	Rank     int    `json:"rank"`
	Username string `json:"username"`
	Moves    int    `json:"moves"` // the result shown: the fewest moves without a tip, else with one
	Stars    int    `json:"stars"`
	Flawless bool   `json:"flawless,omitempty"`
	Optimal  bool   `json:"optimal,omitempty"`
	Assisted bool   `json:"assisted,omitempty"` // only solved with a tip so far
	OnTime   bool   `json:"onTime,omitempty"`
	Me       bool   `json:"me,omitempty"`
}

// DailyResults of a daily challenge: who solved it and how.
type DailyResults struct {
	Date    string        `json:"date"`
	Par     int           `json:"par"`
	Solved  int           `json:"solved"` // players with a username who solved it
	Entries []DailyResult `json:"entries"`
	Me      *DailyResult  `json:"me"`
}

// Daily lists the players with a username who solved the challenge of date: the fewest moves first (wins without
// a tip before those with one), then those who solved it on its day. me is the asking player (0: not signed in).
// It returns sql.ErrNoRows when there is no released challenge for the date.
func Daily(ctx context.Context, d *sql.DB, date string, me int64, now time.Time) (DailyResults, error) {
	var data string
	err := d.QueryRowContext(ctx, `SELECT data FROM levels WHERE id = ? AND collection = ? AND active = 1 AND json_extract(data, '$.date') <= ?`,
		daily.ID(date), daily.Collection, daily.Today(now)).Scan(&data)
	if err != nil {
		return DailyResults{}, err
	}
	var l daily.Level
	if err := json.Unmarshal([]byte(data), &l); err != nil {
		return DailyResults{}, err
	}
	rows, err := d.QueryContext(ctx, `
		SELECT u.id, u.username, p.best, p.assisted, p.flawless, p.optimal, p.on_time
		FROM progress p JOIN users u ON u.id = p.user_id AND u.username IS NOT NULL
		WHERE p.level_id = ?`, l.ID)
	if err != nil {
		return DailyResults{}, err
	}
	defer rows.Close()
	type row struct {
		DailyResult
		user int64
	}
	var all []row
	for rows.Next() {
		var r row
		var best, assisted sql.NullInt64
		if err := rows.Scan(&r.user, &r.Username, &best, &assisted, &r.Flawless, &r.Optimal, &r.OnTime); err != nil {
			return DailyResults{}, err
		}
		switch {
		case best.Valid:
			r.Moves = int(best.Int64)
		case assisted.Valid:
			r.Moves, r.Assisted, r.Flawless, r.Optimal = int(assisted.Int64), true, false, false
		default:
			continue
		}
		r.Stars = starsFor(r.Moves, l.Par)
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
		if a.Moves != b.Moves {
			return a.Moves < b.Moves
		}
		if a.OnTime != b.OnTime {
			return a.OnTime
		}
		return strings.ToLower(a.Username) < strings.ToLower(b.Username)
	})
	out := DailyResults{Date: date, Par: l.Par, Solved: len(all), Entries: []DailyResult{}}
	for i := range all {
		same := i > 0 && all[i].Moves == all[i-1].Moves && all[i].Assisted == all[i-1].Assisted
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

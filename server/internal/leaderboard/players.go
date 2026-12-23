package leaderboard

import (
	"context"
	"database/sql"
	"sort"
	"strings"
	"time"

	"github.com/MaSch0212/games/server/internal/daily"
	"github.com/MaSch0212/games/server/internal/games"
)

// Player of a daily challenge: how they solved it, or that they have not yet.
type Player struct {
	DailyResult
	Days    int  `json:"days"`              // challenges in a row solved on their day, as the app counts them (streak)
	Waiting bool `json:"waiting,omitempty"` // has days in a row, but this challenge is still open
}

// DailyPlayers of a daily challenge. Only players with a username are listed and counted.
type DailyPlayers struct {
	Date    string   `json:"date"`
	Solved  int      `json:"solved"`
	Count   int      `json:"count"` // those who solved it and those who wait
	Entries []Player `json:"entries"`
	Me      *Player  `json:"me"`
}

// Players lists who solved a game's challenge of date: the best result first (as Results), among the same results the most
// days in a row; then those whose days in a row end the day before, the most first. It returns sql.ErrNoRows when there
// is no released challenge for the date.
func Players(ctx context.Context, d *sql.DB, g games.Game, date string, me int64, now time.Time) (DailyPlayers, error) {
	var id string
	err := d.QueryRowContext(ctx, `SELECT id FROM levels WHERE collection = ? AND active = 1 AND json_extract(data, '$.date') = ?`, g.Daily, date).Scan(&id)
	if err != nil {
		return DailyPlayers{}, err
	}
	_, solved, err := solvers(ctx, d, g, id, me, now)
	if err != nil {
		return DailyPlayers{}, err
	}
	names, rows, err := daysInARow(ctx, d, g, date)
	if err != nil {
		return DailyPlayers{}, err
	}
	all := make([]Player, 0, len(solved))
	for _, s := range solved {
		all = append(all, Player{DailyResult: s.DailyResult, Days: rows[s.user]})
		delete(rows, s.user)
	}
	sort.SliceStable(all, func(i, j int) bool {
		return all[i].Rank < all[j].Rank || all[i].Rank == all[j].Rank && all[i].Days > all[j].Days
	})
	for user, n := range rows {
		all = append(all, Player{DailyResult: DailyResult{Username: names[user], Me: me != 0 && user == me}, Days: n, Waiting: true})
	}
	waiting := all[len(solved):]
	sort.Slice(waiting, func(i, j int) bool {
		if waiting[i].Days != waiting[j].Days {
			return waiting[i].Days > waiting[j].Days
		}
		return strings.ToLower(waiting[i].Username) < strings.ToLower(waiting[j].Username)
	})
	out := DailyPlayers{Date: date, Solved: len(solved), Count: len(all), Entries: all[:min(Top, len(all))]}
	for i := range all {
		if all[i].Me {
			out.Me = &all[i]
		}
	}
	return out, nil
}

// daysInARow counts, for each player with a username, the challenges in a row solved on their day up to date; date itself
// only counts once solved, until then the row that ends the day before still stands. Players without a row are left out.
func daysInARow(ctx context.Context, d *sql.DB, g games.Game, date string) (map[int64]string, map[int64]int, error) {
	res, err := d.QueryContext(ctx, `
		SELECT u.id, u.username, json_extract(l.data, '$.date') AS day
		FROM progress p JOIN levels l ON l.id = p.level_id AND l.collection = ? AND l.active = 1
		JOIN users u ON u.id = p.user_id AND u.username IS NOT NULL
		WHERE p.on_time = 1 AND day <= ? ORDER BY u.id, day DESC`, g.Daily, date)
	if err != nil {
		return nil, nil, err
	}
	defer res.Close()
	names, rows := map[int64]string{}, map[int64]int{}
	next := map[int64]string{} // the day that would carry the player's row on
	before := func(day string) string {
		t, _ := daily.ParseDate(day)
		return t.AddDate(0, 0, -1).Format(time.DateOnly)
	}
	for res.Next() {
		var user int64
		var name, day string
		if err := res.Scan(&user, &name, &day); err != nil {
			return nil, nil, err
		}
		if _, seen := names[user]; !seen {
			names[user] = name
			if day != date && day != before(date) {
				continue
			}
		} else if next[user] != day {
			next[user] = ""
			continue
		}
		rows[user]++
		next[user] = before(day)
	}
	return names, rows, res.Err()
}

package stats

import (
	"context"
	"database/sql"
	"maps"
	"slices"
	"time"

	"github.com/MaSch0212/games/server/internal/games"
)

// MineGame is a player's numbers in one game (or the time elsewhere in the app, Other, with only the time).
type MineGame struct {
	ID       string `json:"id"`
	Seconds  int64  `json:"seconds"`
	Days     int    `json:"days"`     // days played
	Solved   int    `json:"solved"`   // campaign, holiday and shared levels solved
	Daily    int    `json:"daily"`    // daily challenges solved
	OnTime   int    `json:"onTime"`   // of them on their day
	Flawless int    `json:"flawless"` // levels with the first badge
	Built    int    `json:"built"`
	Shared   int    `json:"shared"`
	// the same three as for all games together, from this game's days alone
	Streak     int          `json:"streak"`
	BestStreak int          `json:"bestStreak"`
	Recent     []DaySeconds `json:"recent"`
}

// DaySeconds is the time played on one day.
type DaySeconds struct {
	Day     string `json:"day"`
	Seconds int64  `json:"seconds"`
}

// Mine is what the settings show a signed-in player about themselves. The time counts from the devices they played on
// while signed in (and what those devices played before).
type Mine struct {
	Seconds      int64        `json:"seconds"`
	Days         int          `json:"days"`
	First        string       `json:"first"` // the first day played, "" for none
	Streak       int          `json:"streak"`
	BestStreak   int          `json:"bestStreak"`
	Achievements int          `json:"achievements"`
	Games        []MineGame   `json:"games"`
	Recent       []DaySeconds `json:"recent"` // the last 14 days up to today, oldest first
}

// MyStats makes a player's numbers. today is the player's own date (YYYY-MM-DD), for the streak and the last days.
func MyStats(ctx context.Context, d *sql.DB, user int64, today string) (Mine, error) {
	x := &q{ctx: ctx, d: d}
	m := Mine{Games: []MineGame{}}
	all := map[string]int64{}                // seconds per day
	perGame := map[string]map[string]int64{} // and of each game
	x.each(`SELECT game, day, SUM(seconds) FROM play_time WHERE user_id = ? GROUP BY game, day`, a(user), func(scan func(...any) error) error {
		var game, day string
		var s int64
		if err := scan(&game, &day, &s); err != nil {
			return err
		}
		if perGame[game] == nil {
			perGame[game] = map[string]int64{}
		}
		perGame[game][day] = s
		all[day] += s
		m.Seconds += s
		return nil
	})
	days := slices.Sorted(maps.Keys(all))
	m.Days = len(days)
	if len(days) > 0 {
		m.First = days[0]
	}
	m.Streak, m.BestStreak = streaks(days, today)
	m.Recent = lastDays(all, today)
	x.one(`SELECT COUNT(*) FROM achievements WHERE user_id = ?`, a(user), &m.Achievements)
	for _, g := range append(games.All, games.Game{ID: Other}) {
		v := MineGame{ID: g.ID}
		played := slices.Sorted(maps.Keys(perGame[g.ID]))
		for _, day := range played {
			v.Seconds += perGame[g.ID][day]
		}
		v.Days = len(played)
		v.Streak, v.BestStreak = streaks(played, today)
		v.Recent = lastDays(perGame[g.ID], today)
		if g.Campaign != "" {
			x.one(`SELECT COALESCE(SUM(l.collection != ?2), 0), COALESCE(SUM(l.collection = ?2), 0), COALESCE(SUM(l.collection = ?2 AND p.on_time), 0),
					COALESCE(SUM(p.flawless), 0)
				FROM progress p JOIN levels l ON l.id = p.level_id
				WHERE p.user_id = ?1 AND l.collection IN (?3, ?2, ?4, ?5)`,
				a(user, g.Daily, g.Campaign, g.Holiday, g.Other[0]), &v.Solved, &v.Daily, &v.OnTime, &v.Flawless)
			x.one(`SELECT COUNT(*), COUNT(published_at) FROM user_levels WHERE user_id = ? AND game = ? AND deleted = 0`, a(user, g.ID), &v.Built, &v.Shared)
		}
		m.Games = append(m.Games, v)
	}
	return m, x.err
}

// lastDays: the 14 days up to today, oldest first.
func lastDays(seconds map[string]int64, today string) []DaySeconds {
	recent := make([]DaySeconds, 0, 14)
	for i := 13; i >= 0; i-- {
		day := daysBefore(today, i)
		recent = append(recent, DaySeconds{Day: day, Seconds: seconds[day]})
	}
	return recent
}

// streaks: the days in a row up to today (or yesterday, while today is not played yet) and the longest run. days are
// sorted.
func streaks(days []string, today string) (current, best int) {
	run := 0
	var last time.Time
	for _, day := range days {
		t, err := time.Parse(time.DateOnly, day)
		if err != nil {
			continue
		}
		if run > 0 && t.Sub(last) == 24*time.Hour {
			run++
		} else {
			run = 1
		}
		last = t
		best = max(best, run)
	}
	if run > 0 {
		end := last.Format(time.DateOnly)
		if end == today || end == daysBefore(today, 1) || end > today {
			current = run
		}
	}
	return current, best
}

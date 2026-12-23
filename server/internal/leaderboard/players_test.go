package leaderboard

import (
	"database/sql"
	"errors"
	"testing"

	"github.com/MaSch0212/games/server/internal/accounts"
	"github.com/MaSch0212/games/server/internal/daily"
	"github.com/MaSch0212/games/server/internal/games"
)

// days solved on time, by their dates
func onTime(best int, dates ...string) accounts.Progress {
	p := accounts.Progress{Best: map[string]int{}, OnTime: map[string]bool{}}
	for _, d := range dates {
		p.Best[daily.ID(d)], p.OnTime[daily.ID(d)] = best, true
	}
	return p
}

func week(t *testing.T, d *sql.DB) {
	t.Helper()
	dailies(t, d)
	for _, date := range []string{"2026-12-13", "2026-12-14"} {
		l := daily.Level{ID: daily.ID(date), Date: date, Theme: "ice", Rows: []string{"#####", "#@$.#", "#####"}, Par: 10, Score: 40, Tier: 4, Label: "Expert", Mech: []string{}}
		if err := daily.Store(ctx, d, l); err != nil {
			t.Fatal(err)
		}
	}
}

func TestTodaysPlayers(t *testing.T) {
	d := setup(t)
	week(t, d)
	today := "2026-12-16"
	player(t, d, "ann", "Ann", onTime(12, today))
	player(t, d, "bob", "Bob", onTime(12, "2026-12-14", "2026-12-15", today)) // as good as Ann, more days in a row
	player(t, d, "cid", "Cid", onTime(10, "2026-12-14", today))               // the best; yesterday is missing
	player(t, d, "dan", "Dan", onTime(10, "2026-12-15"))                      // waiting, 1 day
	eve := player(t, d, "eve", "Eve", onTime(10, "2026-12-13", "2026-12-14", "2026-12-15"))
	player(t, d, "fay", "Fay", onTime(10, "2026-12-14")) // her row is broken: not listed
	player(t, d, "gus", "", onTime(10, "2026-12-15", today))
	late := onTime(10, "2026-12-14", "2026-12-15")
	late.OnTime = map[string]bool{daily.ID("2026-12-14"): true} // yesterday's solved later
	player(t, d, "hal", "Hal", late)

	got, err := Players(ctx, d, games.Crates, today, eve, clock)
	if err != nil {
		t.Fatal(err)
	}
	type line struct {
		name       string
		rank, days int
		waiting    bool
	}
	want := []line{{"Cid", 1, 1, false}, {"Bob", 2, 3, false}, {"Ann", 2, 1, false}, {"Eve", 0, 3, true}, {"Dan", 0, 1, true}}
	if got.Date != today || got.Solved != 3 || got.Count != 5 || len(got.Entries) != len(want) {
		t.Fatalf("players %+v", got)
	}
	for i, w := range want {
		if e := got.Entries[i]; (line{e.Username, e.Rank, e.Days, e.Waiting}) != w {
			t.Errorf("row %d: %+v, want %+v", i, e, w)
		}
	}
	if got.Me == nil || got.Me.Username != "Eve" || !got.Me.Me {
		t.Errorf("me %+v", got.Me)
	}
	for _, date := range []string{"2026-12-17", "2026-12-01"} {
		if _, err := Players(ctx, d, games.Crates, date, 0, clock); !errors.Is(err, sql.ErrNoRows) {
			t.Errorf("%s: %v", date, err)
		}
	}
}

func TestTodaysPlayersTellMeWhereIAmBeyondTheList(t *testing.T) {
	d := setup(t)
	dailies(t, d)
	for i := range Top {
		n := string(rune('a'+i/26)) + string(rune('a'+i%26))
		player(t, d, n, "Player "+n, onTime(10, "2026-12-16"))
	}
	me := player(t, d, "me", "Mia", onTime(30, "2026-12-16"))
	got, err := Players(ctx, d, games.Crates, "2026-12-16", me, clock)
	if err != nil {
		t.Fatal(err)
	}
	if len(got.Entries) != Top || got.Count != Top+1 || got.Me == nil || got.Me.Rank != Top+1 {
		t.Errorf("%d entries of %d, me %+v", len(got.Entries), got.Count, got.Me)
	}
}

// Only the days of the game asked for count.
func TestTodaysPlayersOfAnotherGame(t *testing.T) {
	d := setup(t)
	dailies(t, d)
	player(t, d, "ann", "Ann", onTime(10, "2026-12-15", "2026-12-16"))
	if _, err := Players(ctx, d, games.Hive, "2026-12-16", 0, clock); !errors.Is(err, sql.ErrNoRows) {
		t.Errorf("Hive has no level that day: %v", err)
	}
}

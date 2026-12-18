package leaderboard

import (
	"database/sql"
	"errors"
	"testing"
	"time"

	"github.com/MaSch0212/games/server/internal/accounts"
	"github.com/MaSch0212/games/server/internal/daily"
	"github.com/MaSch0212/games/server/internal/games"
)

// at 2026-12-16 08:00 UTC: the 16th is served, the 17th not yet
var clock, _ = time.Parse(time.RFC3339, "2026-12-16T08:00:00Z")

func dailies(t *testing.T, d *sql.DB) {
	t.Helper()
	for _, date := range []string{"2026-12-15", "2026-12-16", "2026-12-17"} {
		l := daily.Level{ID: daily.ID(date), Date: date, Theme: "ice", Rows: []string{"#####", "#@$.#", "#####"}, Par: 10, Score: 40, Tier: 4, Label: "Expert", Mech: []string{}}
		if err := daily.Store(ctx, d, l); err != nil {
			t.Fatal(err)
		}
	}
	now = func() time.Time { return clock }
	t.Cleanup(func() { now = time.Now })
}

func TestDailyChallengesEarnHalfPointsOnTimeOrLate(t *testing.T) {
	d := setup(t)
	dailies(t, d)
	day := daily.ID("2026-12-15")
	// on time, 3 stars, both badges: (48 + 18 + 24) / 2 = 45
	ann := player(t, d, "ann", "Ann", accounts.Progress{Best: map[string]int{day: 10}, Flawless: map[string]bool{day: true}, Optimal: map[string]bool{day: true}, OnTime: map[string]bool{day: true}})
	// late, the same result: the same points
	player(t, d, "bob", "Bob", accounts.Progress{Best: map[string]int{day: 10}, Flawless: map[string]bool{day: true}, Optimal: map[string]bool{day: true}})
	boards, err := Compute(ctx, d, ann)
	if err != nil {
		t.Fatal(err)
	}
	sokoban := boards[1]
	// the campaign's 2 levels and the 2 challenges served so far
	if sokoban.Levels != 4 || len(sokoban.Entries) != 2 {
		t.Fatalf("board: %+v", sokoban)
	}
	for _, e := range sokoban.Entries {
		if e.Score != 45 || e.Rank != 1 || e.Badges != 2 || e.Solved != 1 {
			t.Errorf("entry %+v", e)
		}
	}
}

func TestDailyResultsListPlayersWithAUsername(t *testing.T) {
	d := setup(t)
	dailies(t, d)
	day := daily.ID("2026-12-16")
	ann := player(t, d, "ann", "Ann", accounts.Progress{Best: map[string]int{day: 14}})
	player(t, d, "bob", "Bob", accounts.Progress{Best: map[string]int{day: 10}, Flawless: map[string]bool{day: true}, Optimal: map[string]bool{day: true}, OnTime: map[string]bool{day: true}})
	player(t, d, "cid", "cid", accounts.Progress{Best: map[string]int{day: 14}, OnTime: map[string]bool{day: true}})
	player(t, d, "dan", "Dan", accounts.Progress{Assisted: map[string]int{day: 9}, OnTime: map[string]bool{day: true}}) // a tip: after the others
	player(t, d, "eve", "", accounts.Progress{Best: map[string]int{day: 9}})                                            // no username: not listed

	got, err := Daily(ctx, d, games.Sokoban, "2026-12-16", ann, clock)
	if err != nil {
		t.Fatal(err)
	}
	want := []DailyResult{
		{Rank: 1, Username: "Bob", Moves: 10, Stars: 3, Flawless: true, Optimal: true, OnTime: true},
		{Rank: 2, Username: "cid", Moves: 14, Stars: 2, OnTime: true},
		{Rank: 2, Username: "Ann", Moves: 14, Stars: 2, Me: true},
		{Rank: 4, Username: "Dan", Moves: 9, Stars: 3, Assisted: true, OnTime: true},
	}
	if got.Par != 10 || got.Solved != 4 || len(got.Entries) != len(want) || got.Me == nil || got.Me.Username != "Ann" {
		t.Fatalf("results %+v", got)
	}
	for i := range want {
		if got.Entries[i] != want[i] {
			t.Errorf("row %d: %+v, want %+v", i, got.Entries[i], want[i])
		}
	}
	// a challenge not served yet, and a campaign level, have no results
	for _, date := range []string{"2026-12-17", "2026-12-01"} {
		if _, err := Daily(ctx, d, games.Sokoban, date, 0, clock); !errors.Is(err, sql.ErrNoRows) {
			t.Errorf("%s: %v", date, err)
		}
	}
}

func TestHolidayLevelsEarnFullPointsFromTheirFirstDay(t *testing.T) {
	d := setup(t)
	dailies(t, d)
	for _, l := range []daily.HolidayLevel{
		{ID: daily.HolidayID("christmas", 2026, 1), Holiday: "christmas", Year: 2026, N: 1, From: "2026-12-01", To: "2026-12-26", Day: "2026-12-01", Rows: []string{"#####", "#@$.#", "#####"}, Par: 10, Score: 60, Tier: 5, Label: "Master", Mech: []string{}},
		{ID: daily.HolidayID("newyear", 2026, 1), Holiday: "newyear", Year: 2026, N: 1, From: "2026-12-27", To: "2027-01-09", Day: "2026-12-27", Rows: []string{"#####", "#@$.#", "#####"}, Par: 10, Score: 60, Tier: 5, Label: "Master", Mech: []string{}},
	} {
		if err := daily.StoreHoliday(ctx, d, l); err != nil {
			t.Fatal(err)
		}
	}
	xmas, eve := daily.HolidayID("christmas", 2026, 1), daily.HolidayID("newyear", 2026, 1)
	// Master, 3 stars, Flawless: 60 + 18 + 12; New Year's level is not out yet and does not count (nor would it sync)
	ann := player(t, d, "ann", "Ann", accounts.Progress{Best: map[string]int{xmas: 10, eve: 10}, Flawless: map[string]bool{xmas: true}})
	boards, err := Compute(ctx, d, ann)
	if err != nil {
		t.Fatal(err)
	}
	sokoban := boards[1]
	// the campaign's 2 levels, the 2 challenges and the 1 holiday level served so far
	if sokoban.Levels != 5 || len(sokoban.Entries) != 1 || sokoban.Entries[0].Score != 90 || sokoban.Entries[0].Solved != 1 {
		t.Fatalf("board: %+v", sokoban)
	}
}

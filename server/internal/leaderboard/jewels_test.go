package leaderboard

import (
	"testing"
	"testing/fstest"
	"time"

	"github.com/MaSch0212/games/server/internal/accounts"
	"github.com/MaSch0212/games/server/internal/catalog"
	"github.com/MaSch0212/games/server/internal/games"
)

// Jewels counts as Bubbles does, apart from it: the highest score wins, the stars come from the level's lines.
func TestJewelsProgressAndBoard(t *testing.T) {
	d := setup(t)
	if err := catalog.Import(ctx, d, fstest.MapFS{
		"levels.json": {Data: []byte(`{"levels":[]}`)},
		"jewels.json": {Data: []byte(`[{"id":"j1","rows":["a.a.a."],"par":2,"moves":3,"tier":2,"stars":[1,600,900]},` +
			`{"id":"j2","rows":["b.b.b."],"par":3,"moves":4,"tier":5,"stars":[1,600,900]}]`)},
	}); err != nil {
		t.Fatal(err)
	}
	ann := player(t, d, "ann", "Ann", accounts.Progress{})
	got, err := accounts.MergeGame(ctx, d, ann, games.Jewels, accounts.Progress{
		Best: map[string]int{"j1": 950, "j2": 20, easy: 5}, Flawless: map[string]bool{"j1": true}, Seen: []string{"chain"},
	})
	if err != nil {
		t.Fatal(err)
	}
	if len(got.Best) != 2 || got.Best["j1"] != 950 || len(got.Seen) != 1 || got.Seen[0] != "chain" {
		t.Fatalf("jewels progress: %+v", got)
	}
	if got, _ := accounts.MergeGame(ctx, d, ann, games.Jewels, accounts.Progress{Best: map[string]int{"j1": 400}}); got.Best["j1"] != 950 {
		t.Errorf("lower score replaced the best: %+v", got.Best)
	}
	if other, _ := accounts.MergeGame(ctx, d, ann, games.Bubbles, accounts.Progress{Best: map[string]int{"j1": 400}}); len(other.Best) != 0 || len(other.Seen) != 0 {
		t.Errorf("bubbles progress: %+v", other)
	}
	boards, err := Compute(ctx, d, ann)
	if err != nil {
		t.Fatal(err)
	}
	// j1: tier 2, 3 stars, Flawless: 8 + 6 + 4; j2: tier 5, 1 star: 20 + 2
	if b := boards[4]; b.Game != "jewels" || b.Levels != 2 || len(b.Entries) != 1 || b.Entries[0].Score != 40 || b.Entries[0].Stars != 4 || b.Entries[0].Badges != 1 {
		t.Fatalf("jewels board: %+v", b)
	}
	if o := boards[0]; len(o.Entries) != 1 || o.Entries[0].Score != 40 {
		t.Errorf("overall: %+v", o)
	}
}

func TestJewelsDailyResultsRankByPoints(t *testing.T) {
	d := setup(t)
	clock := time.Date(2026, 12, 18, 12, 0, 0, 0, time.UTC)
	if _, err := d.Exec(`INSERT INTO levels (id, collection, set_key, position, rows, data, layout_hash, active) VALUES
		('jdaily-2026-12-18', 'jewels-daily', '', 0, 'a.', '{"id":"jdaily-2026-12-18","date":"2026-12-18","par":4,"tier":2,"stars":[1,200,300]}', 'x', 1)`); err != nil {
		t.Fatal(err)
	}
	ann := player(t, d, "ann", "Ann", accounts.Progress{})
	bob := player(t, d, "bob", "Bob", accounts.Progress{})
	for user, score := range map[int64]int{ann: 250, bob: 320} {
		if _, err := accounts.MergeGame(ctx, d, user, games.Jewels, accounts.Progress{Best: map[string]int{"jdaily-2026-12-18": score}, OnTime: map[string]bool{"jdaily-2026-12-18": true}}); err != nil {
			t.Fatal(err)
		}
	}
	got, err := Daily(ctx, d, games.Jewels, "2026-12-18", ann, clock)
	if err != nil {
		t.Fatal(err)
	}
	if len(got.Entries) != 2 || got.Entries[0].Username != "Bob" || got.Entries[0].Points != 320 || got.Entries[0].Stars != 3 ||
		!got.Entries[0].OnTime || got.Me == nil || got.Me.Rank != 2 || got.Me.Stars != 2 {
		t.Fatalf("results: %+v", got)
	}
	// a daily challenge earns half: (8 + 6) / 2
	stats, levels, err := jewels(ctx, d)
	if err != nil || levels != 1 || stats[bob].Score != 7 {
		t.Fatalf("%d levels, %+v, %v", levels, stats, err)
	}
}

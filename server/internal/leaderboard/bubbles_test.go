package leaderboard

import (
	"testing"
	"testing/fstest"
	"time"

	"github.com/MaSch0212/games/server/internal/accounts"
	"github.com/MaSch0212/games/server/internal/catalog"
	"github.com/MaSch0212/games/server/internal/games"
)

func TestBubbleStarsFollowTheApp(t *testing.T) {
	for _, c := range []struct {
		score int
		lines []float64
		best  float64
		want  int
	}{
		{900, []float64{300, 600, 900}, 0, 3}, {899, []float64{300, 600, 900}, 0, 2}, {300, []float64{300, 600, 900}, 0, 1},
		{1000, []float64{600, 1000}, 0, 3}, {600, []float64{600, 1000}, 0, 2},
		{800, nil, 1000, 3}, {500, nil, 1000, 2}, {499, nil, 1000, 1},
	} {
		if got := bubbleStars(c.score, c.lines, c.best); got != c.want {
			t.Errorf("%d points, lines %v, best %v: %d stars, want %d", c.score, c.lines, c.best, got, c.want)
		}
	}
}

// Bubbles progress syncs on its own (the highest score wins, its help cards apart from Sokoban's), earns a third of
// what Sokoban's levels earn, and adds into the overall board.
func TestBubblesProgressAndBoard(t *testing.T) {
	d := setup(t)
	if err := catalog.Import(ctx, d, fstest.MapFS{
		"levels.json": {Data: []byte(`{"levels":[{"id":"` + easy + `","rows":["#####","#@$.#","#####"],"par":10,"tier":1}]}`)},
		"bubbles.json": {Data: []byte(`[{"id":"b1","rows":["11"],"par":2,"tier":2,"stars":[300,600,900]},` +
			`{"id":"b2","rows":["22"],"par":3,"tier":5,"stars":[300,600,900]}]`)},
	}); err != nil {
		t.Fatal(err)
	}
	ann := player(t, d, "ann", "Ann", accounts.Progress{Best: map[string]int{easy: 10}, Flawless: map[string]bool{easy: true}, Seen: []string{"ice"}})
	got, err := accounts.MergeGame(ctx, d, ann, games.Bubbles, accounts.Progress{
		Best: map[string]int{"b1": 950, "b2": 650, easy: 5}, Flawless: map[string]bool{"b1": true}, Seen: []string{"blast"},
	})
	if err != nil {
		t.Fatal(err)
	}
	if len(got.Best) != 2 || got.Best["b1"] != 950 || len(got.Seen) != 1 || got.Seen[0] != "blast" {
		t.Fatalf("bubbles progress: %+v", got)
	}
	// a lower score later never wins
	if got, _ := accounts.MergeGame(ctx, d, ann, games.Bubbles, accounts.Progress{Best: map[string]int{"b1": 400}}); got.Best["b1"] != 950 {
		t.Errorf("lower score replaced the best: %+v", got.Best)
	}
	if p, _ := accounts.Load(ctx, d, ann); len(p.Best) != 1 || p.Best[easy] != 10 || len(p.Seen) != 1 || p.Seen[0] != "ice" {
		t.Errorf("sokoban progress: %+v", p)
	}
	boards, err := Compute(ctx, d, ann)
	if err != nil {
		t.Fatal(err)
	}
	// b1: tier 2, 3 stars, Flawless: 8 + 6 + 4; b2: tier 5, 2 stars: 20 + 4. Sokoban: 12 + 18 + 12 (+ 12 Optimal at par)
	if b := boards[2]; b.Game != "bubbles" || b.Levels != 2 || len(b.Entries) != 1 || b.Entries[0].Score != 42 || b.Entries[0].Stars != 5 {
		t.Fatalf("bubbles board: %+v", b)
	}
	if o := boards[0]; len(o.Entries) != 1 || o.Entries[0].Score != boards[1].Entries[0].Score+42 {
		t.Errorf("overall: %+v", o)
	}
}

func TestBubblesDailyResultsRankByPoints(t *testing.T) {
	d := setup(t)
	clock := time.Date(2026, 12, 18, 12, 0, 0, 0, time.UTC)
	if _, err := d.Exec(`INSERT INTO levels (id, collection, set_key, position, rows, data, layout_hash, active) VALUES
		('bdaily-2026-12-18', 'bubbles-daily', '', 0, '11', '{"id":"bdaily-2026-12-18","date":"2026-12-18","par":4,"stars":[100,200,300]}', 'x', 1)`); err != nil {
		t.Fatal(err)
	}
	ann := player(t, d, "ann", "Ann", accounts.Progress{})
	bob := player(t, d, "bob", "Bob", accounts.Progress{})
	for user, score := range map[int64]int{ann: 250, bob: 320} {
		if _, err := accounts.MergeGame(ctx, d, user, games.Bubbles, accounts.Progress{Best: map[string]int{"bdaily-2026-12-18": score}, OnTime: map[string]bool{"bdaily-2026-12-18": true}}); err != nil {
			t.Fatal(err)
		}
	}
	got, err := Daily(ctx, d, games.Bubbles, "2026-12-18", ann, clock)
	if err != nil {
		t.Fatal(err)
	}
	if len(got.Entries) != 2 || got.Entries[0].Username != "Bob" || got.Entries[0].Points != 320 || got.Entries[0].Stars != 3 ||
		!got.Entries[0].OnTime || got.Me == nil || got.Me.Rank != 2 || got.Me.Stars != 2 {
		t.Fatalf("results: %+v", got)
	}
}

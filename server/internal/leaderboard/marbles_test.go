package leaderboard

import (
	"testing"
	"testing/fstest"

	"github.com/MaSch0212/games/server/internal/accounts"
	"github.com/MaSch0212/games/server/internal/catalog"
	"github.com/MaSch0212/games/server/internal/games"
)

func TestMarblesStarsFollowTheApp(t *testing.T) {
	for _, c := range [][4]int{{1, 1, 4, 3}, {6, 1, 4, 3}, {9, 1, 4, 2}, {12, 1, 4, 1}, {15, 9, 7, 3}, {18, 9, 7, 2}, {21, 9, 7, 1}, {12, 9, 4, 3}, {15, 9, 5, 2}, {21, 9, 10, 3}, {24, 9, 10, 2}} {
		if got := movesStars(games.Marbles, c[0], c[1], c[2]); got != c[3] {
			t.Errorf("%d marbles at par %d on a belt for %d threes: %d stars, want %d", c[0], c[1], c[2], got, c[3])
		}
	}
}

// Marbles' progress syncs on its own, earns what Crates' levels earn, and adds into the overall board.
func TestMarblesProgressAndBoard(t *testing.T) {
	d := setup(t)
	field := `"rows":["12"],"parts":[],"covers":[],"lanes":["111","222"],"room":4`
	if err := catalog.Import(ctx, d, fstest.MapFS{
		"levels.json":  {Data: []byte(`{"levels":[{"id":"` + easy + `","rows":["#####","#@$.#","#####"],"par":10,"tier":1}]}`)},
		"marbles.json": {Data: []byte(`[{"id":"m1",` + field + `,"par":10,"tier":3},{"id":"m2",` + field + `,"par":10,"tier":5}]`)},
	}); err != nil {
		t.Fatal(err)
	}
	ann := player(t, d, "ann", "Ann", accounts.Progress{Best: map[string]int{easy: 10}})
	got, err := accounts.MergeGame(ctx, d, ann, games.Marbles, accounts.Progress{
		Best: map[string]int{"m1": 10, easy: 1}, Assisted: map[string]int{"m2": 14},
		Flawless: map[string]bool{"m1": true}, Optimal: map[string]bool{"m1": true}, Seen: []string{"geode"},
	})
	if err != nil || len(got.Best) != 1 || got.Best["m1"] != 10 || !got.Optimal["m1"] || len(got.Seen) != 1 || got.Seen[0] != "geode" {
		t.Fatalf("progress: %+v %v", got, err)
	}
	if p, _ := accounts.Load(ctx, d, ann); len(p.Best) != 1 || p.Best[easy] != 10 || len(p.Seen) != 0 {
		t.Errorf("crates progress: %+v", p)
	}
	// the emptier belt wins
	if got, _ = accounts.MergeGame(ctx, d, ann, games.Marbles, accounts.Progress{Best: map[string]int{"m1": 12}}); got.Best["m1"] != 10 {
		t.Errorf("merged: %+v", got)
	}
	boards, err := Compute(ctx, d, ann)
	if err != nil {
		t.Fatal(err)
	}
	var board, crates *Board
	for i := range boards {
		if boards[i].Mode == "" && boards[i].Game == games.Marbles.ID {
			board = &boards[i]
		}
		if boards[i].Mode == "" && boards[i].Game == games.Crates.ID {
			crates = &boards[i]
		}
	}
	// m1: 3 × 12 + 3 stars × 6 + 2 badges × 12; m2 with a tip: half of 5 × 12 + 2 stars × 6
	if board == nil || board.Me == nil || board.Me.Score != 78+42 || board.Me.Stars != 5 || board.Me.Badges != 2 || board.Me.Solved != 2 || board.Levels != 2 {
		t.Fatalf("board: %+v", board)
	}
	if boards[0].Me.Score != board.Me.Score+crates.Me.Score {
		t.Errorf("overall: %+v", boards[0].Me)
	}
}

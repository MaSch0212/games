package leaderboard

import (
	"testing"
	"testing/fstest"

	"github.com/MaSch0212/games/server/internal/accounts"
	"github.com/MaSch0212/games/server/internal/catalog"
	"github.com/MaSch0212/games/server/internal/games"
)

// Escape's progress syncs on its own, earns what Crates' levels earn, and adds into the overall board.
func TestEscapeProgressAndBoard(t *testing.T) {
	d := setup(t)
	field := `"rows":["####","#..1","####"],"blocks":["....",".A..","...."],"kinds":["A1"],"exits":[]`
	if err := catalog.Import(ctx, d, fstest.MapFS{
		"levels.json": {Data: []byte(`{"levels":[{"id":"` + easy + `","rows":["#####","#@$.#","#####"],"par":10,"tier":1}]}`)},
		"escape.json": {Data: []byte(`[{"id":"e1",` + field + `,"par":10,"tier":3},{"id":"e2",` + field + `,"par":10,"tier":5}]`)},
	}); err != nil {
		t.Fatal(err)
	}
	ann := player(t, d, "ann", "Ann", accounts.Progress{Best: map[string]int{easy: 10}})
	got, err := accounts.MergeGame(ctx, d, ann, games.Escape, accounts.Progress{
		Best: map[string]int{"e1": 10, easy: 1}, Assisted: map[string]int{"e2": 14},
		Flawless: map[string]bool{"e1": true}, Optimal: map[string]bool{"e1": true}, Seen: []string{"ice"},
	})
	if err != nil || len(got.Best) != 1 || got.Best["e1"] != 10 || !got.Optimal["e1"] || len(got.Seen) != 1 || got.Seen[0] != "ice" {
		t.Fatalf("progress: %+v %v", got, err)
	}
	if p, _ := accounts.Load(ctx, d, ann); len(p.Best) != 1 || p.Best[easy] != 10 || len(p.Seen) != 0 {
		t.Errorf("crates progress: %+v", p)
	}
	// fewer moves win
	if got, _ = accounts.MergeGame(ctx, d, ann, games.Escape, accounts.Progress{Best: map[string]int{"e1": 12}}); got.Best["e1"] != 10 {
		t.Errorf("merged: %+v", got)
	}
	boards, err := Compute(ctx, d, ann)
	if err != nil {
		t.Fatal(err)
	}
	var board, crates *Board
	for i := range boards {
		if boards[i].Mode == "" && boards[i].Game == games.Escape.ID {
			board = &boards[i]
		}
		if boards[i].Mode == "" && boards[i].Game == games.Crates.ID {
			crates = &boards[i]
		}
	}
	// e1: 3 × 12 + 3 stars × 6 + 2 badges × 12; e2 with a tip: half of 5 × 12 + 2 stars × 6
	if board == nil || board.Me == nil || board.Me.Score != 78+42 || board.Me.Stars != 5 || board.Me.Badges != 2 || board.Me.Solved != 2 || board.Levels != 2 {
		t.Fatalf("board: %+v", board)
	}
	if boards[0].Me.Score != board.Me.Score+crates.Me.Score {
		t.Errorf("overall: %+v", boards[0].Me)
	}
}

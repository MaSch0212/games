package devseed

import (
	"context"
	"path/filepath"
	"testing"

	"github.com/MaSch0212/games/server/internal/catalog"
	"github.com/MaSch0212/games/server/internal/db"
	"github.com/MaSch0212/games/server/internal/leaderboard"
)

func TestSeedFillsTheBoardsOnce(t *testing.T) {
	ctx := context.Background()
	d, err := db.Open(filepath.Join(t.TempDir(), "games.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer d.Close()
	if err := catalog.Import(ctx, d, catalog.Embedded); err != nil {
		t.Fatal(err)
	}
	if n, err := Seed(ctx, d); err != nil || n != len(Players) {
		t.Fatalf("first seed: %d players, %v", n, err)
	}
	count := func() (n int) {
		d.QueryRow(`SELECT (SELECT COUNT(*) FROM progress) + (SELECT COUNT(*) FROM scores)`).Scan(&n)
		return n
	}
	before := count()
	if n, err := Seed(ctx, d); err != nil || n != 0 || count() != before {
		t.Fatalf("second seed: %d players, %v, %d rows (was %d)", n, err, count(), before)
	}
	boards, err := leaderboard.Compute(ctx, d, 0)
	if err != nil {
		t.Fatal(err)
	}
	for _, b := range boards {
		if len(b.Entries) < len(Players)/2 {
			t.Errorf("%s %s: %d entries", b.Game, b.Mode, len(b.Entries))
		}
	}
	jo, twin := -1, -2
	for _, e := range boards[0].Entries {
		switch e.Username {
		case "Jo":
			jo = e.Rank
		case "Twin":
			twin = e.Rank
		}
	}
	if jo != twin {
		t.Errorf("Jo ranks %d, Twin %d: they should share a rank", jo, twin)
	}
}

package versions

import (
	"context"
	"path/filepath"
	"testing"
	"time"

	"github.com/MaSch0212/games/server/internal/db"
)

func TestRecordKeepsTheFirstStartOfEachVersion(t *testing.T) {
	ctx := context.Background()
	d, err := db.Open(filepath.Join(t.TempDir(), "games.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer d.Close()
	berlin := time.FixedZone("CET", 3600)
	first := time.Date(2026, 12, 19, 23, 30, 0, 0, berlin) // 22:30 UTC
	for _, s := range []struct {
		v string
		t time.Time
	}{{"1.6.0", first}, {"1.6.0", first.Add(48 * time.Hour)}, {"1.7.0", first.Add(72 * time.Hour)}, {"", first}} {
		if err := Record(ctx, d, s.v, s.t); err != nil {
			t.Fatal(err)
		}
	}
	list, err := List(ctx, d)
	if err != nil {
		t.Fatal(err)
	}
	want := []Version{{"1.6.0", "2026-12-19T22:30:00Z"}, {"1.7.0", "2026-12-22T22:30:00Z"}}
	if len(list) != len(want) || list[0] != want[0] || list[1] != want[1] {
		t.Fatalf("got %v, want %v", list, want)
	}
}

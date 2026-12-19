package daily

import (
	"context"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/MaSch0212/games/server/internal/db"
)

// Hive's generator (hive.js) gives a Monday a Medium level of the week's clue, and a holiday level its plan's day;
// stored, a challenge is served from its day on.
func TestHiveLevelsAreGeneratedStoredAndServed(t *testing.T) {
	if testing.Short() {
		t.Skip("runs the generator")
	}
	l, raw, err := generateHive(ctx, "generateHiveDaily", "2026-12-21")
	if err != nil {
		t.Fatal(err)
	}
	if l.ID != "hdaily-2026-12-21" || l.Date != "2026-12-21" || l.Tier != 2 || l.W != 12 || l.H != 8 || !l.valid() {
		t.Fatalf("daily: %+v", l)
	}
	for _, field := range []string{`"theme":"`, `"features":[`, `"lines":[`, `"marks":[`} {
		if !strings.Contains(string(raw), field) {
			t.Errorf("no %s in %s", field, raw)
		}
	}
	h, _, err := generateHive(ctx, "generateHiveHoliday", "christmas", 2026, 1)
	if err != nil {
		t.Fatal(err)
	}
	if h.ID != HiveHolidayID("christmas", 2026, 1) || h.ID != "hholiday-christmas-2026-1" || h.Tier < 1 || h.Day == "" || h.From == "" {
		t.Fatalf("holiday: %+v", h)
	}

	d, err := db.Open(filepath.Join(t.TempDir(), "games.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer d.Close()
	if err := storeHive(ctx, d, HiveDailyCollection, monday(l.Date), 1, l, raw); err != nil {
		t.Fatal(err)
	}
	before, _ := time.Parse(time.RFC3339, "2026-12-20T09:00:00Z") // the 20th everywhere
	after, _ := time.Parse(time.RFC3339, "2026-12-21T12:00:00Z")
	if served, _ := ReleasedHive(ctx, d, before); len(served) != 0 {
		t.Fatalf("served before its day: %s", served)
	}
	served, err := ReleasedHive(ctx, d, after)
	if err != nil || len(served) != 1 || string(served[0]) != string(raw) {
		t.Fatalf("served %s %v", served, err)
	}
	// the Sokoban challenges know nothing of it
	if s, _ := Released(ctx, d, after); len(s) != 0 {
		t.Fatalf("a Hive level among Sokoban's: %s", s)
	}
}

func TestGeneratingAHiveLevelStopsWithTheContext(t *testing.T) {
	c, cancel := context.WithTimeout(ctx, 50*time.Millisecond)
	defer cancel()
	start := time.Now()
	_, _, err := generateHive(c, "generateHiveDaily", "2026-12-27") // a Sunday: the biggest Master
	if err == nil || time.Since(start) > 5*time.Second {
		t.Fatalf("got %v after %s, want a quick stop", err, time.Since(start))
	}
}

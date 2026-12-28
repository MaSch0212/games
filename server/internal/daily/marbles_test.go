package daily

import (
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/MaSch0212/games/server/internal/db"
)

// Marbles' generator (marbles.js) gives a Monday a Hard level with the week's extra, and a holiday level its plan's day;
// stored, a challenge is served from its day on.
func TestMarblesLevelsAreGeneratedStoredAndServed(t *testing.T) {
	if testing.Short() {
		t.Skip("runs the generator")
	}
	l, raw, err := generateMarbles(ctx, "generateMarblesDaily", "2026-12-21")
	if err != nil {
		t.Fatal(err)
	}
	if l.ID != "mdaily-2026-12-21" || l.Date != "2026-12-21" || l.Tier != 3 {
		t.Fatalf("daily: %+v", l)
	}
	for _, field := range []string{`"theme":"`, `"features":[`, `"parts":[`, `"covers":[`, `"lanes":[`, `"room":`} {
		if !strings.Contains(string(raw), field) {
			t.Errorf("no %s in %s", field, raw)
		}
	}
	h, _, err := generateMarbles(ctx, "generateMarblesHoliday", "christmas", 2026, 1)
	if err != nil {
		t.Fatal(err)
	}
	if h.ID != MarblesHolidayID("christmas", 2026, 1) || h.ID != "mholiday-christmas-2026-1" || h.Day == "" || h.From == "" {
		t.Fatalf("holiday: %+v", h)
	}

	d, err := db.Open(filepath.Join(t.TempDir(), "games.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer d.Close()
	if err := storeMarbles(ctx, d, MarblesDailyCollection, monday(l.Date), 1, l, raw); err != nil {
		t.Fatal(err)
	}
	before, _ := time.Parse(time.RFC3339, "2026-12-20T09:00:00Z") // the 20th everywhere
	after, _ := time.Parse(time.RFC3339, "2026-12-21T12:00:00Z")
	if served, _ := ReleasedMarbles(ctx, d, before); len(served) != 0 {
		t.Fatalf("served before its day: %s", served)
	}
	served, err := ReleasedMarbles(ctx, d, after)
	if err != nil || len(served) != 1 || string(served[0]) != string(raw) {
		t.Fatalf("served %s %v", served, err)
	}
}

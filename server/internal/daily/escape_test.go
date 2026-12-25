package daily

import (
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/MaSch0212/games/server/internal/db"
)

// Escape's generator (escape.js) gives a Monday a Hard level with the week's extra, and a holiday level its plan's day;
// stored, a challenge is served from its day on.
func TestEscapeLevelsAreGeneratedStoredAndServed(t *testing.T) {
	if testing.Short() {
		t.Skip("runs the generator")
	}
	l, raw, err := generateEscape(ctx, "generateEscapeDaily", "2026-12-21")
	if err != nil {
		t.Fatal(err)
	}
	if l.ID != "edaily-2026-12-21" || l.Date != "2026-12-21" || l.Tier != 3 {
		t.Fatalf("daily: %+v", l)
	}
	for _, field := range []string{`"theme":"`, `"features":[`, `"blocks":[`, `"kinds":[`, `"exits":[`} {
		if !strings.Contains(string(raw), field) {
			t.Errorf("no %s in %s", field, raw)
		}
	}
	h, _, err := generateEscape(ctx, "generateEscapeHoliday", "christmas", 2026, 1)
	if err != nil {
		t.Fatal(err)
	}
	if h.ID != EscapeHolidayID("christmas", 2026, 1) || h.ID != "eholiday-christmas-2026-1" || h.Day == "" || h.From == "" {
		t.Fatalf("holiday: %+v", h)
	}

	d, err := db.Open(filepath.Join(t.TempDir(), "games.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer d.Close()
	if err := storeEscape(ctx, d, EscapeDailyCollection, monday(l.Date), 1, l, raw); err != nil {
		t.Fatal(err)
	}
	before, _ := time.Parse(time.RFC3339, "2026-12-20T09:00:00Z") // the 20th everywhere
	after, _ := time.Parse(time.RFC3339, "2026-12-21T12:00:00Z")
	if served, _ := ReleasedEscape(ctx, d, before); len(served) != 0 {
		t.Fatalf("served before its day: %s", served)
	}
	served, err := ReleasedEscape(ctx, d, after)
	if err != nil || len(served) != 1 || string(served[0]) != string(raw) {
		t.Fatalf("served %s %v", served, err)
	}
}

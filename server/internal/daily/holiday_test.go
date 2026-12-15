package daily

import (
	"context"
	"fmt"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/MaSch0212/games/server/internal/db"
)

func holidayLevel(ref HolidayRef, from, to string) HolidayLevel {
	return HolidayLevel{ID: HolidayID(ref.Holiday, ref.Year, ref.N), Holiday: ref.Holiday, Year: ref.Year, N: ref.N, From: from, To: to,
		Theme: "ice", Rows: []string{"#####", "#@$.#", "#####"}, Par: 90, Score: 60, Tier: 5, Label: "Master", Mech: []string{"ice"}}
}

func names(refs []HolidayRef) string {
	var out []string
	for _, r := range refs {
		out = append(out, fmt.Sprintf("%s-%d-%d", r.Holiday, r.Year, r.N))
	}
	return strings.Join(out, ",")
}

// The holidays come from the app's calendar (core/holidays.js), run in goja.
func TestHolidayLevelsAreWantedAMonthAheadAndServedFromTheFirstDay(t *testing.T) {
	d, err := db.Open(filepath.Join(t.TempDir(), "games.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer d.Close()
	// 15 December 2026 (UTC+14: still the 15th): Christmas is on, New Year's Eve is less than a month away. The holidays
	// that began in the year before went by: they come after, the newest first.
	now, _ := time.Parse(time.RFC3339, "2026-12-15T08:00:00Z")
	wanted, err := HolidaysWanted(ctx, d, now)
	if err != nil {
		t.Fatal(err)
	}
	want := "christmas-2026-1,christmas-2026-2,christmas-2026-3,newyear-2026-1,newyear-2026-2,newyear-2026-3," +
		"halloween-2026-1,halloween-2026-2,halloween-2026-3,aprilfools-2026-1,aprilfools-2026-2,aprilfools-2026-3," +
		"easter-2026-1,easter-2026-2,easter-2026-3,valentine-2026-1,valentine-2026-2,valentine-2026-3," +
		"carnival-2026-1,carnival-2026-2,carnival-2026-3,newyear-2025-1,newyear-2025-2,newyear-2025-3"
	if names(wanted) != want {
		t.Fatalf("wanted %s", names(wanted))
	}
	days := map[string][2]string{"christmas": {"2026-12-01", "2026-12-26"}, "newyear": {"2026-12-31", "2027-01-01"}}
	for _, ref := range wanted[:6] {
		w := days[ref.Holiday]
		if err := StoreHoliday(ctx, d, holidayLevel(ref, w[0], w[1])); err != nil {
			t.Fatal(err)
		}
	}
	if w, _ := HolidaysWanted(ctx, d, now); len(w) != 18 || w[0].Holiday != "halloween" {
		t.Fatalf("still wanted: %s", names(w))
	}
	// Christmas is served, New Year not yet
	served, err := ReleasedHolidays(ctx, d, now)
	if err != nil {
		t.Fatal(err)
	}
	if len(served) != 3 || !strings.Contains(string(served[0]), `"id":"holiday-christmas-2026-1"`) || !strings.Contains(string(served[2]), `"n":3`) {
		t.Fatalf("served %s", served)
	}
	// New Year's Eve has begun at UTC+14 on 30 December at 10:00 UTC: its levels first, then Christmas's
	eve, _ := time.Parse(time.RFC3339, "2026-12-30T10:00:00Z")
	served, _ = ReleasedHolidays(ctx, d, eve)
	if len(served) != 6 || !strings.Contains(string(served[0]), `"id":"holiday-newyear-2026-1"`) || !strings.Contains(string(served[3]), `"id":"holiday-christmas-2026-1"`) {
		t.Fatalf("served %d: %s", len(served), served[0])
	}
	// on 14 January, Carnival 2027 (from 4 February) is wanted first; New Year 2025 began more than a year ago
	jan, _ := time.Parse(time.RFC3339, "2027-01-14T08:00:00Z")
	w, _ := HolidaysWanted(ctx, d, jan)
	if !strings.HasPrefix(names(w), "carnival-2027-1,carnival-2027-2,carnival-2027-3,halloween-2026-1") || strings.Contains(names(w), "2025") {
		t.Fatalf("wanted %s", names(w))
	}
}

func TestGeneratingAHolidayLevelStopsWithTheContext(t *testing.T) {
	c, cancel := context.WithTimeout(ctx, 50*time.Millisecond)
	defer cancel()
	start := time.Now()
	_, err := GenerateHoliday(c, HolidayRef{"christmas", 2026, 1})
	if err == nil || time.Since(start) > 5*time.Second {
		t.Fatalf("got %v after %s, want a quick stop", err, time.Since(start))
	}
}

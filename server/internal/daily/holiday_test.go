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

func holidayLevel(ref HolidayRef, from, to, day string) HolidayLevel {
	return HolidayLevel{ID: HolidayID(ref.Holiday, ref.Year, ref.N), Holiday: ref.Holiday, Year: ref.Year, N: ref.N, From: from, To: to, Day: day,
		Theme: "ice", Rows: []string{"#####", "#@$.#", "#####"}, Par: 90, Score: 60, Tier: 5, Label: "Master", Mech: []string{"ice"}}
}

// the holidays in the order wanted, each once, with how many levels: "christmas-2026:24,..."
func sets(refs []HolidayRef) string {
	var out []string
	for i, r := range refs {
		name := fmt.Sprintf("%s-%d", r.Holiday, r.Year)
		if i > 0 && strings.HasPrefix(out[len(out)-1], name+":") {
			var n int
			fmt.Sscanf(strings.TrimPrefix(out[len(out)-1], name+":"), "%d", &n)
			out[len(out)-1] = fmt.Sprintf("%s:%d", name, n+1)
			continue
		}
		out = append(out, name+":1")
	}
	return strings.Join(out, ",")
}

// The holidays come from the app's calendar (core/holidays.js), run with Node.
func TestHolidayLevelsAreWantedAMonthAheadAndServedFromTheirDay(t *testing.T) {
	d, err := db.Open(filepath.Join(t.TempDir(), "games.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer d.Close()
	// 15 December 2026 (UTC+14: still the 15th): Christmas is on, New Year's Eve is less than a month away. The holidays
	// that went by before the server knew of them (Halloween and the others this year) are not made at all.
	now, _ := time.Parse(time.RFC3339, "2026-12-15T08:00:00Z")
	wanted, err := HolidaysWanted(ctx, d, now)
	if err != nil {
		t.Fatal(err)
	}
	want := "christmas-2026:24,newyear-2026:24"
	if sets(wanted) != want || wanted[0].N != 1 || wanted[23].N != 24 {
		t.Fatalf("wanted %s", sets(wanted))
	}
	// Christmas is an Advent calendar: door n from n December; New Year's levels all from its first day, 27 December
	for _, ref := range wanted {
		from, to, day := "2026-12-01", "2026-12-26", fmt.Sprintf("2026-12-%02d", ref.N)
		if ref.Holiday == "newyear" {
			from, to, day = "2026-12-27", "2027-01-09", "2026-12-27"
		}
		if err := StoreHoliday(ctx, d, holidayLevel(ref, from, to, day)); err != nil {
			t.Fatal(err)
		}
	}
	if w, _ := HolidaysWanted(ctx, d, now); len(w) != 0 {
		t.Fatalf("still wanted: %s", sets(w))
	}
	served, err := ReleasedHolidays(ctx, d, now)
	if err != nil {
		t.Fatal(err)
	}
	if len(served) != 15 || !strings.Contains(string(served[0]), `"id":"holiday-christmas-2026-1"`) || !strings.Contains(string(served[14]), `"n":15`) {
		t.Fatalf("served %d: %s", len(served), served[0])
	}
	// New Year's days have begun at UTC+14 on 26 December at 10:00 UTC: its levels first, then all of Christmas's
	eve, _ := time.Parse(time.RFC3339, "2026-12-26T10:00:00Z")
	served, _ = ReleasedHolidays(ctx, d, eve)
	if len(served) != 48 || !strings.Contains(string(served[0]), `"id":"holiday-newyear-2026-1"`) || !strings.Contains(string(served[24]), `"id":"holiday-christmas-2026-1"`) {
		t.Fatalf("served %d: %s", len(served), served[0])
	}
	// on 14 January, Carnival 2027 (from 27 January) is wanted, and nothing that is over
	jan, _ := time.Parse(time.RFC3339, "2027-01-14T08:00:00Z")
	if w, _ := HolidaysWanted(ctx, d, jan); sets(w) != "carnival-2027:24" {
		t.Fatalf("wanted %s", sets(w))
	}
}

// A holiday the server began but did not finish (it was off near the end) is finished afterwards, after the coming ones.
func TestAHolidayBegunIsFinishedAfterItIsOver(t *testing.T) {
	d, err := db.Open(filepath.Join(t.TempDir(), "games.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer d.Close()
	for n := 1; n <= 10; n++ {
		ref := HolidayRef{"christmas", 2026, n}
		if err := StoreHoliday(ctx, d, holidayLevel(ref, "2026-12-01", "2026-12-26", fmt.Sprintf("2026-12-%02d", n))); err != nil {
			t.Fatal(err)
		}
	}
	jan, _ := time.Parse(time.RFC3339, "2027-01-14T08:00:00Z")
	w, _ := HolidaysWanted(ctx, d, jan)
	if sets(w) != "carnival-2027:24,christmas-2026:14" || w[24].N != 11 {
		t.Fatalf("wanted %s", sets(w))
	}
}

func TestGeneratingAHolidayLevelStopsWithTheContext(t *testing.T) {
	c, cancel := context.WithTimeout(ctx, 50*time.Millisecond)
	defer cancel()
	start := time.Now()
	_, err := GenerateHoliday(c, HolidayRef{"christmas", 2026, 24}) // the hardest: far from done by then
	if err == nil || time.Since(start) > 5*time.Second {
		t.Fatalf("got %v after %s, want a quick stop", err, time.Since(start))
	}
}

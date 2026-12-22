package daily

import (
	"context"
	"encoding/json"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/MaSch0212/games/server/internal/db"
)

// Hive's generator (hive.js) gives a Monday a Hard level of the week's clue, and a holiday level its plan's day;
// stored, a challenge is served from its day on.
func TestHiveLevelsAreGeneratedStoredAndServed(t *testing.T) {
	if testing.Short() {
		t.Skip("runs the generator")
	}
	l, raw, err := generateHive(ctx, "generateHiveDaily", "2026-12-21")
	if err != nil {
		t.Fatal(err)
	}
	if l.ID != "h2daily-2026-12-21" || l.ID != HiveDailyID("2026-12-21") || l.Date != "2026-12-21" || l.Tier != 3 || l.W != 14 || l.H != 9 || !l.valid() {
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
	if h.ID != HiveHolidayID("christmas", 2026, 1) || h.ID != "h2holiday-christmas-2026-1" || h.Tier < 1 || h.Day == "" || h.From == "" {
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
	// the Crates challenges know nothing of it
	if s, _ := Released(ctx, d, after); len(s) != 0 {
		t.Fatalf("a Hive level among Crates': %s", s)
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

// A level of an older make (another id for the same day or holiday level) is made anew: it is wanted again, the days
// long past too, and leaves play when the new one is stored. It stays in the table, and so do the results on it.
func TestHiveLevelsOfAnOlderMakeAreMadeAnewAndKept(t *testing.T) {
	d, err := db.Open(filepath.Join(t.TempDir(), "games.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer d.Close()
	old := func(id, collection string, position int, data string) {
		t.Helper()
		if _, err := d.ExecContext(ctx, `INSERT INTO levels (id, collection, set_key, position, rows, data, layout_hash, active) VALUES (?, ?, '', ?, 'eh', ?, 'x', 1)`,
			id, collection, position, data); err != nil {
			t.Fatal(err)
		}
	}
	old("hdaily-2026-10-05", HiveDailyCollection, 1, `{"id":"hdaily-2026-10-05","date":"2026-10-05"}`) // long ago
	old("hdaily-2026-12-21", HiveDailyCollection, 2, `{"id":"hdaily-2026-12-21","date":"2026-12-21"}`) // this week
	old("hholiday-halloween-2026-2", HiveHolidayCollection, 100, `{"id":"hholiday-halloween-2026-2","holiday":"halloween","year":2026,"n":2,"day":"2026-10-31"}`)
	if _, err := d.ExecContext(ctx, `INSERT INTO users (id, created_at) VALUES (1, '2026-12-01T00:00:00Z')`); err != nil {
		t.Fatal(err)
	}
	if _, err := d.ExecContext(ctx, `INSERT INTO progress (user_id, level_id, best, updated_at) VALUES (1, 'hdaily-2026-12-21', 0, '2026-12-21T10:00:00Z')`); err != nil {
		t.Fatal(err)
	}
	now, _ := time.Parse(time.RFC3339, "2026-12-22T09:00:00Z") // a Tuesday, the 22nd everywhere

	dates, err := hiveDailyWanted(ctx, d, now)
	if err != nil {
		t.Fatal(err)
	}
	// today first, then this week and the next (the 21st among them: its level is of the old make), then the old days
	if len(dates) != 15 || dates[0] != "2026-12-22" || dates[1] != "2026-12-21" || dates[13] != "2027-01-03" || dates[14] != "2026-10-05" {
		t.Fatalf("wanted: %v", dates)
	}
	refs, err := hiveHolidaysWanted(ctx, d, now)
	if err != nil {
		t.Fatal(err)
	}
	if len(refs) == 0 || refs[len(refs)-1] != (HolidayRef{"halloween", 2026, 2}) {
		t.Fatalf("holiday levels wanted: %v", refs)
	}

	day := hiveLevel{ID: HiveDailyID("2026-12-21"), Date: "2026-12-21", Rows: []string{"he"}}
	if err := storeHive(ctx, d, HiveDailyCollection, "2026-12-21", 2, day, json.RawMessage(`{"id":"h2daily-2026-12-21","date":"2026-12-21"}`)); err != nil {
		t.Fatal(err)
	}
	hol := hiveLevel{ID: HiveHolidayID("halloween", 2026, 2), Holiday: "halloween", Year: 2026, N: 2, Rows: []string{"he"}}
	if err := storeHive(ctx, d, HiveHolidayCollection, "halloween-2026", 100, hol, json.RawMessage(`{"id":"h2holiday-halloween-2026-2","holiday":"halloween","year":2026,"n":2,"day":"2026-10-31"}`)); err != nil {
		t.Fatal(err)
	}
	served, _ := ReleasedHive(ctx, d, now)
	if len(served) != 2 || !strings.Contains(string(served[0]), `"h2daily-2026-12-21"`) || !strings.Contains(string(served[1]), `"hdaily-2026-10-05"`) {
		t.Fatalf("served: %s", served) // the new level of the 21st; the old day keeps its old level until its new one is made
	}
	if h, _ := ReleasedHiveHolidays(ctx, d, now); len(h) != 1 || !strings.Contains(string(h[0]), `"h2holiday-halloween-2026-2"`) {
		t.Fatalf("holiday levels served: %s", h)
	}
	var levels, inactive, results int
	if err := d.QueryRowContext(ctx, `SELECT COUNT(*), SUM(active = 0), (SELECT COUNT(*) FROM progress) FROM levels`).Scan(&levels, &inactive, &results); err != nil {
		t.Fatal(err)
	}
	if levels != 5 || inactive != 2 || results != 1 {
		t.Fatalf("%d levels, %d out of play, %d results: nothing may be deleted", levels, inactive, results)
	}
	// made anew, they are not wanted again
	dates, _ = hiveDailyWanted(ctx, d, now)
	for _, date := range dates {
		if date == "2026-12-21" {
			t.Fatalf("still wanted: %v", dates)
		}
	}
	if refs, _ = hiveHolidaysWanted(ctx, d, now); len(refs) > 0 && refs[len(refs)-1] == (HolidayRef{"halloween", 2026, 2}) {
		t.Fatalf("still wanted: %v", refs)
	}
}

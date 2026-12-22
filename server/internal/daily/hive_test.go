package daily

import (
	"context"
	"encoding/json"
	"io/fs"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/MaSch0212/games/server/internal/accounts"
	"github.com/MaSch0212/games/server/internal/catalog"
	"github.com/MaSch0212/games/server/internal/db"
	"github.com/MaSch0212/games/server/internal/games"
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

// A level of an older make (another id for the same day or holiday level) becomes a Legacy level: it moves to the
// legacy collection of its kind under its id, with the results on it, and is rated as levels are rated today. One never
// served goes out of play. Its day or holiday level is wanted again, the days long past too, and gets a level of this
// make. Nothing is deleted.
func TestHiveLevelsOfAnOlderMakeBecomeLegacyAndAreMadeAnew(t *testing.T) {
	d, err := db.Open(filepath.Join(t.TempDir(), "games.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer d.Close()
	old := func(id, collection, set string, position int, data string) {
		t.Helper()
		if _, err := d.ExecContext(ctx, `INSERT INTO levels (id, collection, set_key, position, rows, data, layout_hash, active) VALUES (?, ?, ?, ?, 'eh', ?, 'x', 1)`,
			id, collection, set, position, data); err != nil {
			t.Fatal(err)
		}
	}
	// a small Easy level (par 25 s, star lines 2 and 1) with a rating it would not get today
	const comb = `"features":["count"],"tier":4,"stars":[9,9],"w":7,"h":5,"rows":[".......",".hheeh.",".heEee.","..hEh..","......."],` +
		`"marks":[".......","...nn..","..nnnn.","...n...","......."],"lines":[],"par":999`
	// and the first level of the legacy campaign that needs a trial, without its mark
	var campaign []map[string]any
	raw, err := fs.ReadFile(catalog.Embedded, "hive-legacy.json")
	if err == nil {
		err = json.Unmarshal(raw, &campaign)
	}
	if err != nil {
		t.Fatal(err)
	}
	var trial map[string]any
	for _, l := range campaign {
		if l["unfair"] == true {
			trial = l
			break
		}
	}
	if trial == nil {
		t.Fatal("no legacy level needs a trial")
	}
	delete(trial, "unfair")
	trial["id"], trial["tier"], trial["holiday"], trial["year"], trial["n"], trial["day"] = "hholiday-halloween-2026-2", 2, "halloween", 2026, 2, "2026-10-31"
	halloween, _ := json.Marshal(trial)

	old("hdaily-2026-10-05", HiveDailyCollection, "2026-10-05", 1, `{"id":"hdaily-2026-10-05","date":"2026-10-05"}`) // long ago, and no level to rate
	// (taken out of play before, as an earlier build did when it stored the new level: it was served, so it is in play again)
	if _, err := d.ExecContext(ctx, `UPDATE levels SET active = 0 WHERE id = 'hdaily-2026-10-05'`); err != nil {
		t.Fatal(err)
	}
	old("hdaily-2026-12-21", HiveDailyCollection, "2026-12-21", 2, `{"id":"hdaily-2026-12-21","date":"2026-12-21",`+comb+`}`) // this week
	old("hdaily-2026-12-25", HiveDailyCollection, "2026-12-21", 3, `{"id":"hdaily-2026-12-25","date":"2026-12-25",`+comb+`}`) // made ahead
	old("hholiday-halloween-2026-2", HiveHolidayCollection, "halloween-2026", 100, string(halloween))
	old("hholiday-christmas-2026-24", HiveHolidayCollection, "christmas-2026", 201, // opens on the 24th
		`{"id":"hholiday-christmas-2026-24","holiday":"christmas","year":2026,"n":24,"day":"2026-12-24",`+comb+`}`)
	if _, err := d.ExecContext(ctx, `INSERT INTO users (id, created_at) VALUES (1, '2026-12-01T00:00:00Z')`); err != nil {
		t.Fatal(err)
	}
	if _, err := d.ExecContext(ctx, `INSERT INTO progress (user_id, level_id, best, flawless, on_time, seconds, updated_at) VALUES
		(1, 'hdaily-2026-12-21', 0, 1, 1, 40, '2026-12-21T10:00:00Z'), (1, 'hholiday-halloween-2026-2', 3, 0, 0, 900, '2026-10-31T10:00:00Z')`); err != nil {
		t.Fatal(err)
	}
	now, _ := time.Parse(time.RFC3339, "2026-12-22T09:00:00Z") // a Tuesday, the 22nd everywhere

	if err := MoveHiveLegacy(ctx, d, func() time.Time { return now }); err != nil {
		t.Fatal(err)
	}
	type row struct {
		collection, set string
		position        int
		active          bool
		data            string
	}
	stored := func(id string) (r row) {
		t.Helper()
		if err := d.QueryRowContext(ctx, `SELECT collection, set_key, position, active, data FROM levels WHERE id = ?`, id).Scan(&r.collection, &r.set, &r.position, &r.active, &r.data); err != nil {
			t.Fatalf("%s: %v", id, err)
		}
		return r
	}
	// rated anew, everything else as it was
	day := stored("hdaily-2026-12-21")
	if day.collection != "hive-legacy-daily" || day.set != "2026-12-21" || day.position != 2 || !day.active ||
		day.data != `{"id":"hdaily-2026-12-21","date":"2026-12-21","features":["count"],"tier":1,"stars":[2,1],"w":7,"h":5,`+
			`"rows":[".......",".hheeh.",".heEee.","..hEh..","......."],"marks":[".......","...nn..","..nnnn.","...n...","......."],"lines":[],"par":25}` {
		t.Fatalf("the level of the 21st: %+v", day)
	}
	hol := stored("hholiday-halloween-2026-2")
	if hol.collection != "hive-legacy-holiday" || hol.set != "halloween-2026" || hol.position != 100 || !hol.active ||
		!strings.Contains(hol.data, `"id":"hholiday-halloween-2026-2"`) || !strings.Contains(hol.data, `"tier":5`) || !strings.Contains(hol.data, `"unfair":true`) ||
		!strings.Contains(hol.data, `"day":"2026-10-31"`) {
		t.Fatalf("the Halloween level: %+v", hol)
	}
	// a level that cannot be rated moves as it is
	if l := stored("hdaily-2026-10-05"); l.collection != "hive-legacy-daily" || !l.active || l.data != `{"id":"hdaily-2026-10-05","date":"2026-10-05"}` {
		t.Fatalf("the level of 5 October: %+v", l)
	}
	// never served: out of play
	if l := stored("hdaily-2026-12-25"); l.collection != "hive-legacy-daily" || l.active || !strings.Contains(l.data, `"tier":1`) {
		t.Fatalf("the level of the 25th: %+v", l)
	}
	if l := stored("hholiday-christmas-2026-24"); l.collection != "hive-legacy-holiday" || l.active {
		t.Fatalf("the Christmas level: %+v", l)
	}
	// moving again changes nothing
	if err := MoveHiveLegacy(ctx, d, func() time.Time { return now.AddDate(0, 0, 7) }); err != nil {
		t.Fatal(err)
	}
	if l := stored("hdaily-2026-12-25"); l.active || stored("hdaily-2026-12-21") != day {
		t.Fatalf("moved twice: %+v", l)
	}

	// the results stay with their levels, and a new one on a Legacy level is kept
	p, err := accounts.LoadGame(ctx, d, 1, games.Hive)
	if err != nil {
		t.Fatal(err)
	}
	if b, ok := p.Best["hdaily-2026-12-21"]; !ok || b != 0 || !p.Flawless["hdaily-2026-12-21"] || !p.OnTime["hdaily-2026-12-21"] || p.Time["hdaily-2026-12-21"] != 40 ||
		p.Best["hholiday-halloween-2026-2"] != 3 || len(p.Best) != 2 {
		t.Fatalf("progress after the move: %+v", p)
	}
	p, err = accounts.MergeGame(ctx, d, 1, games.Hive, accounts.Progress{Best: map[string]int{"hholiday-halloween-2026-2": 1, "hdaily-2026-10-05": 2},
		OnTime: map[string]bool{"hdaily-2026-10-05": true, "hholiday-halloween-2026-2": true}})
	if err != nil {
		t.Fatal(err)
	}
	if p.Best["hholiday-halloween-2026-2"] != 1 || p.Best["hdaily-2026-10-05"] != 2 || !p.OnTime["hdaily-2026-10-05"] || p.OnTime["hholiday-halloween-2026-2"] || len(p.Best) != 3 {
		t.Fatalf("progress on Legacy levels: %+v", p) // a win on the day itself, synced after the move, stays one
	}
	if p, _ := accounts.LoadGame(ctx, d, 1, games.Crates); len(p.Best) != 0 {
		t.Fatalf("Crates progress: %+v", p)
	}

	dates, err := hiveDailyWanted(ctx, d, now)
	if err != nil {
		t.Fatal(err)
	}
	// today first, then this week and the next (the 21st and the 25th among them: they have no level of this make),
	// then the old days
	if len(dates) != 15 || dates[0] != "2026-12-22" || dates[1] != "2026-12-21" || dates[13] != "2027-01-03" || dates[14] != "2026-10-05" {
		t.Fatalf("wanted: %v", dates)
	}
	refs, err := hiveHolidaysWanted(ctx, d, now)
	if err != nil {
		t.Fatal(err)
	}
	christmas := 0
	for _, r := range refs {
		if r == (HolidayRef{"christmas", 2026, 24}) {
			christmas++
		}
	}
	if len(refs) == 0 || refs[len(refs)-1] != (HolidayRef{"halloween", 2026, 2}) || christmas != 1 {
		t.Fatalf("holiday levels wanted: %v", refs)
	}

	made := hiveLevel{ID: HiveDailyID("2026-12-21"), Date: "2026-12-21", Rows: []string{"he"}}
	if err := storeHive(ctx, d, HiveDailyCollection, "2026-12-21", 2, made, json.RawMessage(`{"id":"h2daily-2026-12-21","date":"2026-12-21"}`)); err != nil {
		t.Fatal(err)
	}
	made = hiveLevel{ID: HiveHolidayID("halloween", 2026, 2), Holiday: "halloween", Year: 2026, N: 2, Rows: []string{"he"}}
	if err := storeHive(ctx, d, HiveHolidayCollection, "halloween-2026", 100, made, json.RawMessage(`{"id":"h2holiday-halloween-2026-2","holiday":"halloween","year":2026,"n":2,"day":"2026-10-31"}`)); err != nil {
		t.Fatal(err)
	}
	// the challenges and holiday levels served are of this make only; the old ones are listed as Legacy levels
	if served, _ := ReleasedHive(ctx, d, now); len(served) != 1 || !strings.Contains(string(served[0]), `"h2daily-2026-12-21"`) {
		t.Fatalf("served: %s", served)
	}
	if h, _ := ReleasedHiveHolidays(ctx, d, now); len(h) != 1 || !strings.Contains(string(h[0]), `"h2holiday-halloween-2026-2"`) {
		t.Fatalf("holiday levels served: %s", h)
	}
	legacy, err := ReleasedHiveLegacy(ctx, d, now)
	if err != nil {
		t.Fatal(err)
	}
	if len(legacy.Daily) != 2 || string(legacy.Daily[0]) != day.data || !strings.Contains(string(legacy.Daily[1]), `"hdaily-2026-10-05"`) ||
		len(legacy.Holidays) != 1 || string(legacy.Holidays[0]) != hol.data {
		t.Fatalf("legacy levels served: %+v", legacy)
	}
	var levels, inactive, results int
	if err := d.QueryRowContext(ctx, `SELECT COUNT(*), SUM(active = 0), (SELECT COUNT(*) FROM progress) FROM levels`).Scan(&levels, &inactive, &results); err != nil {
		t.Fatal(err)
	}
	if levels != 7 || inactive != 2 || results != 3 {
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

package leaderboard

import (
	"encoding/json"
	"strings"
	"testing"
	"testing/fstest"
	"time"

	"github.com/MaSch0212/games/server/internal/accounts"
	"github.com/MaSch0212/games/server/internal/catalog"
	"github.com/MaSch0212/games/server/internal/games"
	"github.com/MaSch0212/games/server/internal/scores"
)

func TestHiveStarsFollowTheApp(t *testing.T) {
	for _, c := range []struct {
		mistakes int
		lines    []int
		want     int
	}{
		{0, []int{1, 0}, 3}, {1, []int{1, 0}, 2}, {2, []int{1, 0}, 1}, {1, []int{3, 1}, 3}, {3, []int{3, 1}, 2}, {4, []int{3, 1}, 1},
	} {
		if got := hiveStars(c.mistakes, c.lines); got != c.want {
			t.Errorf("%d mistakes, lines %v: %d stars, want %d", c.mistakes, c.lines, got, c.want)
		}
	}
}

// Hive progress syncs on its own (the fewest mistakes win and 0 is a result, Swift and the fastest time travel as
// such), earns what Crates' levels earn, and adds into the overall board.
func TestHiveProgressAndBoard(t *testing.T) {
	d := setup(t)
	if err := catalog.Import(ctx, d, fstest.MapFS{
		"levels.json": {Data: []byte(`{"levels":[{"id":"` + easy + `","rows":["#####","#@$.#","#####"],"par":10,"tier":1}]}`)},
		"hive.json": {Data: []byte(`[{"id":"hc1","w":2,"h":1,"rows":["eh"],"marks":["n."],"lines":[],"tier":3,"stars":[2,0],"par":30},` +
			`{"id":"hc2","w":2,"h":1,"rows":["he"],"marks":[".n"],"lines":[],"tier":5,"stars":[4,1],"par":60}]`)},
	}); err != nil {
		t.Fatal(err)
	}
	ann := player(t, d, "ann", "Ann", accounts.Progress{Best: map[string]int{easy: 10}, Seen: []string{"ice"}})
	got, err := accounts.MergeGame(ctx, d, ann, games.Hive, accounts.Progress{
		Best: map[string]int{"hc1": 0, "hc2": 3, easy: 1}, Flawless: map[string]bool{"hc1": true}, Swift: map[string]bool{"hc1": true},
		Optimal: map[string]bool{"hc2": true}, Time: map[string]int{"hc1": 25, "hc2": 70}, Seen: []string{"radius"},
	})
	if err != nil {
		t.Fatal(err)
	}
	if b, ok := got.Best["hc1"]; !ok || b != 0 || len(got.Best) != 2 || !got.Swift["hc1"] || got.Swift["hc2"] || len(got.Optimal) != 0 ||
		got.Time["hc1"] != 25 || len(got.Seen) != 1 || got.Seen[0] != "radius" {
		t.Fatalf("hive progress: %+v", got)
	}
	// a card on a technique and the mark of cards forgotten have dots in their names
	seen, _ := accounts.MergeGame(ctx, d, ann, games.Hive, accounts.Progress{Seen: []string{"tech.overlap.numbers", "round.1", "r1.tech.single.need", "No.Good"}})
	if strings.Join(seen.Seen, " ") != "r1.tech.single.need radius round.1 tech.overlap.numbers" {
		t.Errorf("seen: %v", seen.Seen)
	}
	raw, _ := json.Marshal(got)
	if !strings.Contains(string(raw), `"best":{"hc1":0,"hc2":3}`) || !strings.Contains(string(raw), `"swift":{"hc1":true}`) || !strings.Contains(string(raw), `"time":{"hc1":25,"hc2":70}`) {
		t.Fatalf("hive progress JSON: %s", raw)
	}
	// more mistakes later never win; a faster time does
	got, _ = accounts.MergeGame(ctx, d, ann, games.Hive, accounts.Progress{Best: map[string]int{"hc1": 2, "hc2": 3}, Time: map[string]int{"hc1": 40, "hc2": 50}})
	if got.Best["hc1"] != 0 || got.Time["hc1"] != 25 || got.Time["hc2"] != 50 {
		t.Errorf("merged: %+v", got)
	}
	if p, _ := accounts.Load(ctx, d, ann); len(p.Best) != 1 || p.Best[easy] != 10 || len(p.Seen) != 1 || p.Seen[0] != "ice" || p.Swift != nil {
		t.Errorf("crates progress: %+v", p)
	}
	// solved only with a tip: half the tier's points, no badge
	bob := player(t, d, "bob", "Bob", accounts.Progress{})
	if _, err := accounts.MergeGame(ctx, d, bob, games.Hive, accounts.Progress{Assisted: map[string]int{"hc1": 1}, Flawless: map[string]bool{"hc1": true}}); err != nil {
		t.Fatal(err)
	}
	boards, err := Compute(ctx, d, ann)
	if err != nil {
		t.Fatal(err)
	}
	// Ann: hc1 tier 3, 3 stars, Flawless and Swift: 36 + 18 + 24; hc2 tier 5, 2 stars: 60 + 12. Bob: 18 + 12
	b := boards[3]
	if b.Game != "hive" || b.Levels != 2 || len(b.Entries) != 2 || b.Entries[0].Score != 150 || b.Entries[0].Stars != 5 ||
		b.Entries[0].Badges != 2 || b.Entries[1].Score != 30 || b.Entries[1].Badges != 0 {
		t.Fatalf("hive board: %+v", b)
	}
	if o := boards[0]; o.Entries[0].Username != "Ann" || o.Entries[0].Score != boards[1].Entries[0].Score+150 {
		t.Errorf("overall: %+v", o)
	}
}

func TestHiveDailyResultsRankByMistakesThenTime(t *testing.T) {
	d := setup(t)
	clock := time.Date(2026, 12, 18, 12, 0, 0, 0, time.UTC)
	const id = "hdaily-2026-12-18"
	if _, err := d.Exec(`INSERT INTO levels (id, collection, set_key, position, rows, data, layout_hash, active) VALUES
		(?, 'hive-daily', '', 0, 'eh', '{"id":"hdaily-2026-12-18","date":"2026-12-18","par":100,"tier":4,"stars":[2,0]}', 'x', 1)`, id); err != nil {
		t.Fatal(err)
	}
	for _, p := range []struct {
		name string
		prog accounts.Progress
	}{
		{"Ann", accounts.Progress{Best: map[string]int{id: 0}, Time: map[string]int{id: 80}, Flawless: map[string]bool{id: true}, Swift: map[string]bool{id: true}}},
		{"Bob", accounts.Progress{Best: map[string]int{id: 0}, Time: map[string]int{id: 60}, OnTime: map[string]bool{id: true}}},
		{"Cid", accounts.Progress{Best: map[string]int{id: 1}, Time: map[string]int{id: 30}}},
		{"Dan", accounts.Progress{Assisted: map[string]int{id: 0}}},
	} {
		user := player(t, d, strings.ToLower(p.name), p.name, accounts.Progress{})
		if _, err := accounts.MergeGame(ctx, d, user, games.Hive, p.prog); err != nil {
			t.Fatal(err)
		}
	}
	got, err := Daily(ctx, d, games.Hive, "2026-12-18", 0, clock)
	if err != nil {
		t.Fatal(err)
	}
	var names []string
	for _, e := range got.Entries {
		names = append(names, e.Username)
	}
	if strings.Join(names, " ") != "Bob Ann Cid Dan" || got.Par != 100 {
		t.Fatalf("results: %v", names)
	}
	ann, cid, dan := got.Entries[1], got.Entries[2], got.Entries[3]
	if ann.Rank != 2 || *ann.Mistakes != 0 || ann.Seconds != 80 || !ann.Swift || ann.Optimal || ann.Stars != 3 || cid.Stars != 2 ||
		!dan.Assisted || dan.Seconds != 0 || dan.Rank != 4 {
		t.Fatalf("results: %+v", got.Entries)
	}
	raw, _ := json.Marshal(got.Entries[0])
	if !strings.Contains(string(raw), `"mistakes":0`) || strings.Contains(string(raw), `"moves"`) {
		t.Fatalf("result JSON: %s", raw)
	}
}

// Hive's Legacy levels (the old campaign, daily challenges and holiday levels) earn what Hive's levels earn, on a board
// of their own: neither Hive's board nor the overall one counts them.
func TestHiveLegacyBoard(t *testing.T) {
	d := setup(t)
	clock := time.Date(2026, 12, 22, 12, 0, 0, 0, time.UTC)
	now = func() time.Time { return clock }
	t.Cleanup(func() { now = time.Now })
	if err := catalog.Import(ctx, d, fstest.MapFS{
		"levels.json": {Data: []byte(`{"levels":[{"id":"` + easy + `","rows":["#####","#@$.#","#####"],"par":10,"tier":1}]}`)},
		"hive.json":   {Data: []byte(`[{"id":"hc1","w":2,"h":1,"rows":["eh"],"marks":["n."],"lines":[],"tier":3,"stars":[2,0],"par":30}]`)},
		"hive-legacy.json": {Data: []byte(`[{"id":"hl1","w":2,"h":1,"rows":["he"],"marks":[".n"],"lines":[],"tier":2,"stars":[2,0],"par":30},` +
			`{"id":"hl2","w":2,"h":1,"rows":["hh"],"marks":[".."],"lines":[],"tier":5,"stars":[4,1],"par":60,"unfair":true}]`)},
	}); err != nil {
		t.Fatal(err)
	}
	if _, err := d.Exec(`INSERT INTO levels (id, collection, set_key, position, rows, data, layout_hash, active) VALUES
		('hdaily-2026-12-18', 'hive-legacy-daily', '', 1, 'eh', '{"id":"hdaily-2026-12-18","date":"2026-12-18","par":100,"tier":4,"stars":[2,0]}', 'x', 1),
		('hdaily-2026-12-25', 'hive-legacy-daily', '', 2, 'eh', '{"id":"hdaily-2026-12-25","date":"2026-12-25","par":100,"tier":4,"stars":[2,0]}', 'x', 0),
		('hholiday-halloween-2026-1', 'hive-legacy-holiday', '', 100, 'eh', '{"id":"hholiday-halloween-2026-1","day":"2026-10-31","par":100,"tier":3,"stars":[2,0]}', 'x', 1),
		('h2daily-2026-12-18', 'hive-daily', '', 1, 'eh', '{"id":"h2daily-2026-12-18","date":"2026-12-18","par":100,"tier":3,"stars":[2,0]}', 'x', 1)`); err != nil {
		t.Fatal(err)
	}
	ann := player(t, d, "ann", "Ann", accounts.Progress{})
	// the legacy campaign: hl1 tier 2, 3 stars and Flawless (24 + 18 + 12), hl2 a Master whatever its mark, 2 stars
	// (60 + 12); the legacy challenge at half: tier 4, 3 stars (48 + 18 = 66, so 33). The level never served earns nothing.
	got, err := accounts.MergeGame(ctx, d, ann, games.Hive, accounts.Progress{
		Best:     map[string]int{"hl1": 0, "hl2": 3, "hdaily-2026-12-18": 0, "hdaily-2026-12-25": 0},
		Flawless: map[string]bool{"hl1": true},
	})
	if err != nil {
		t.Fatal(err)
	}
	if len(got.Best) != 4 || got.Best["hl2"] != 3 {
		t.Fatalf("progress on Legacy levels: %+v", got)
	}
	// Bob plays today's levels only: hc1 tier 3, 3 stars (36 + 18), and today's challenge at half (36 + 18 = 54, so 27)
	bob := player(t, d, "bob", "Bob", accounts.Progress{})
	if _, err := accounts.MergeGame(ctx, d, bob, games.Hive, accounts.Progress{Best: map[string]int{"hc1": 0, "h2daily-2026-12-18": 0}}); err != nil {
		t.Fatal(err)
	}
	boards, err := Compute(ctx, d, ann)
	if err != nil {
		t.Fatal(err)
	}
	hive, legacy := boards[3], boards[6]
	if hive.Game != "hive" || hive.Mode != "" || hive.Levels != 2 || len(hive.Entries) != 1 || hive.Entries[0].Username != "Bob" || hive.Entries[0].Score != 81 || hive.Me != nil {
		t.Fatalf("hive board: %+v", hive)
	}
	// four Legacy levels in play: two of the campaign, a challenge and a holiday level
	want := Entry{Rank: 1, Username: "Ann", Stats: Stats{Score: 159, Stars: 8, Badges: 1, Solved: 3}, Me: true}
	if legacy.Game != "hive" || legacy.Mode != LegacyMode || legacy.Unit != "" || legacy.Levels != 4 || len(legacy.Entries) != 1 || legacy.Me == nil {
		t.Fatalf("legacy board: %+v", legacy)
	}
	if e := legacy.Entries[0]; e.Rank != want.Rank || e.Username != want.Username || e.Stats != want.Stats || !e.Me {
		t.Fatalf("legacy board: %+v, want %+v", e, want)
	}
	if o := boards[0]; o.Levels != 3 || len(o.Entries) != 1 || o.Entries[0].Username != "Bob" || o.Entries[0].Score != 81 {
		t.Fatalf("overall: %+v", o) // Crates' level and Hive's two
	}
	// what goes out: a board of Hive with a mode and no unit
	raw, _ := json.Marshal(legacy)
	if string(raw) != `{"game":"hive","mode":"legacy","levels":4,"entries":[{"rank":1,"username":"Ann","score":159,"stars":8,"badges":1,"solved":3,"me":true}],`+
		`"me":{"rank":1,"username":"Ann","score":159,"stars":8,"badges":1,"solved":3,"me":true}}` {
		t.Fatalf("legacy board JSON: %s", raw)
	}
	// it is no score-based mode: nobody can send a value for it
	if _, ok := scores.Find("hive", LegacyMode); ok {
		t.Fatal("legacy is a score mode")
	}
	if err := scores.Submit(ctx, d, ann, "hive", LegacyMode, time.Now().UTC().Format(time.DateOnly), 5); err != scores.ErrInvalid {
		t.Fatalf("a score for the legacy board: %v", err)
	}
	// the results of a day are those on the challenge of today's make, not on the Legacy one
	if r, err := Daily(ctx, d, games.Hive, "2026-12-18", 0, clock); err != nil || r.Solved != 1 || r.Entries[0].Username != "Bob" {
		t.Fatalf("results of the 18th: %+v %v", r, err)
	}
}

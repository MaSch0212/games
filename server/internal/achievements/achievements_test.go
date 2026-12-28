package achievements

import (
	"context"
	"database/sql"
	"errors"
	"path/filepath"
	"reflect"
	"testing"
	"time"

	"github.com/MaSch0212/games/server/internal/db"
)

var ctx = context.Background()

const (
	phone  = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
	laptop = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"
)

func database(t *testing.T) *sql.DB {
	t.Helper()
	d, err := db.Open(filepath.Join(t.TempDir(), "games.db"))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { d.Close() })
	for _, q := range []string{
		`INSERT INTO users (id, created_at) VALUES (1, 't'), (2, 't'), (3, 't'), (4, 't')`,
		`INSERT INTO levels (id, collection, rows, data, layout_hash) VALUES ('c1', 'campaign', '', '{}', ''), ('s1', 'community', '', '{}', ''), ('s2', 'community', '', '{}', '')`,
		`INSERT INTO user_levels (id, user_id, rows, updated_at, published_at) VALUES ('s1', 1, '', 1, 't'), ('s2', 1, '', 1, 't')`,
	} {
		if _, err := d.Exec(q); err != nil {
			t.Fatal(err)
		}
	}
	return d
}

func exec(t *testing.T, d *sql.DB, q string) {
	t.Helper()
	if _, err := d.Exec(q); err != nil {
		t.Fatal(err)
	}
}

func TestMergeKeepsTiersAndLargestCounters(t *testing.T) {
	d := database(t)
	st, err := Merge(ctx, d, 1, Sync{
		Device:   phone,
		Counters: map[string]int64{"crates.undo": 40, "crates.teleport": 3},
		Earned:   map[string][]int64{"crates.flawless": {1000, 2000}, "global.hunter": {500}},
	})
	if err != nil {
		t.Fatal(err)
	}
	if !reflect.DeepEqual(st.Earned, map[string][]int64{"crates.flawless": {1000, 2000}, "global.hunter": {500}}) {
		t.Fatalf("earned %v", st.Earned)
	}
	// another device: its own counters, an earlier time for a tier, a new tier; lower values never win
	st, err = Merge(ctx, d, 1, Sync{
		Device:   laptop,
		Counters: map[string]int64{"crates.undo": 7},
		Earned:   map[string][]int64{"crates.flawless": {800, 3000, 4000}},
	})
	if err != nil {
		t.Fatal(err)
	}
	if got := st.Earned["crates.flawless"]; !reflect.DeepEqual(got, []int64{800, 2000, 4000}) {
		t.Fatalf("flawless %v", got)
	}
	st, err = Merge(ctx, d, 1, Sync{Device: phone, Counters: map[string]int64{"crates.undo": 12}})
	if err != nil {
		t.Fatal(err)
	}
	want := map[string]map[string]int64{phone: {"crates.undo": 40, "crates.teleport": 3}, laptop: {"crates.undo": 7}}
	if !reflect.DeepEqual(st.Devices, want) {
		t.Fatalf("devices %v", st.Devices)
	}
	if len(st.Earned) != 2 {
		t.Fatalf("a sync without earned tiers lost some: %v", st.Earned)
	}
}

func TestMergeSkipsNonsense(t *testing.T) {
	d := database(t)
	later := time.Now().Add(48 * time.Hour).UnixMilli()
	st, err := Merge(ctx, d, 1, Sync{
		Device:   "not-a-uuid",
		Counters: map[string]int64{"crates.undo": 5},
		Earned:   map[string][]int64{"Bad Id": {1}, "nodot": {1}, "crates.ok": {1, 2, 3, 4, 5}, "crates.future": {later}},
	})
	if err != nil {
		t.Fatal(err)
	}
	if len(st.Devices) != 0 {
		t.Fatalf("counters of a device without a proper id were kept: %v", st.Devices)
	}
	if len(st.Earned) != 2 || len(st.Earned["crates.ok"]) != MaxTier {
		t.Fatalf("earned %v", st.Earned)
	}
	if at := st.Earned["crates.future"][0]; at >= later {
		t.Fatalf("a time in the future was kept: %d", at)
	}
	st, err = Merge(ctx, d, 1, Sync{Device: phone, Counters: map[string]int64{"crates.neg": -1, "crates.huge": maxCountValue + 1, "x": 3}})
	if err != nil {
		t.Fatal(err)
	}
	if len(st.Devices) != 0 {
		t.Fatalf("nonsense counters were kept: %v", st.Devices)
	}
	big := map[string]int64{}
	for i := 0; i <= maxEntries; i++ {
		big["crates.c"+string(rune('a'+i%26))+string(rune('a'+i/26))] = 1
	}
	if _, err := Merge(ctx, d, 1, Sync{Device: phone, Counters: big}); !errors.Is(err, ErrTooMuch) {
		t.Fatalf("too many counters: %v", err)
	}
}

func TestDeviceLimit(t *testing.T) {
	d := database(t)
	for i := range maxDevices {
		exec(t, d, `INSERT INTO achievement_counters (user_id, device, name, value) VALUES (1, 'd`+string(rune('a'+i))+`', 'crates.undo', 1)`)
	}
	st, err := Merge(ctx, d, 1, Sync{Device: phone, Counters: map[string]int64{"crates.undo": 3}, Earned: map[string][]int64{"crates.first": {1}}})
	if err != nil {
		t.Fatal(err)
	}
	if _, ok := st.Devices[phone]; ok || len(st.Earned) != 1 {
		t.Fatalf("one device too many: devices %d, earned %v", len(st.Devices), st.Earned)
	}
}

func TestCommunity(t *testing.T) {
	d := database(t)
	exec(t, d, `INSERT INTO progress (user_id, level_id, best, updated_at) VALUES (1, 's1', 5, 't'), (2, 's1', 5, 't'), (3, 's1', 6, 't'), (4, 's2', 4, 't')`)
	exec(t, d, `INSERT INTO ratings (level_id, layout_hash, rows, stars, created_at) VALUES
		('s1', '', '', 5, 't'), ('s1', '', '', 3, 't'), ('s1', '', '', 4, 't'),
		('s2', '', '', 2, 't'), ('s2', '', '', 2, 't'), ('s2', '', '', 2, 't'), ('s2', '', '', 2, 't')`)
	st, err := Load(ctx, d, 1)
	if err != nil {
		t.Fatal(err)
	}
	// s1: two other players solved it (the author does not count), rated 4 on average by three
	if st.Community != (Community{Solvers: 2, Liked: 3}) {
		t.Fatalf("community %+v", st.Community)
	}
	if st, _ := Load(ctx, d, 2); st.Community != (Community{}) {
		t.Fatalf("a player without shared levels: %+v", st.Community)
	}
	// a shared Bubbles level counts for Bubbles only
	exec(t, d, `INSERT INTO levels (id, collection, rows, data, layout_hash) VALUES ('b1', 'bubbles-community', '', '{}', '')`)
	exec(t, d, `INSERT INTO user_levels (id, user_id, rows, updated_at, published_at, game) VALUES ('b1', 1, '', 1, 't', 'bubbles')`)
	exec(t, d, `INSERT INTO progress (user_id, level_id, best, updated_at) VALUES (2, 'b1', 900, 't'), (3, 'b1', 800, 't'), (1, 'b1', 700, 't')`)
	if st, _ := Load(ctx, d, 1); st.Community != (Community{Solvers: 2, Liked: 3, BubblesSolvers: 2}) {
		t.Fatalf("community with a Bubbles level %+v", st.Community)
	}
	// and a shared Hive level for Hive only (0 mistakes is a win)
	exec(t, d, `INSERT INTO levels (id, collection, rows, data, layout_hash) VALUES ('h1', 'hive-community', '', '{}', '')`)
	exec(t, d, `INSERT INTO user_levels (id, user_id, rows, updated_at, published_at, game) VALUES ('h1', 1, '', 1, 't', 'hive')`)
	exec(t, d, `INSERT INTO progress (user_id, level_id, best, updated_at) VALUES (4, 'h1', 0, 't')`)
	if st, _ := Load(ctx, d, 1); st.Community != (Community{Solvers: 2, Liked: 3, BubblesSolvers: 2, HiveSolvers: 1}) {
		t.Fatalf("community with a Hive level %+v", st.Community)
	}
	// and a shared Jewels level for Jewels only
	exec(t, d, `INSERT INTO levels (id, collection, rows, data, layout_hash) VALUES ('j1', 'jewels-community', '', '{}', '')`)
	exec(t, d, `INSERT INTO user_levels (id, user_id, rows, updated_at, published_at, game) VALUES ('j1', 1, '', 1, 't', 'jewels')`)
	exec(t, d, `INSERT INTO progress (user_id, level_id, score, updated_at) VALUES (2, 'j1', 900, 't'), (3, 'j1', 900, 't'), (4, 'j1', 800, 't')`)
	if st, _ := Load(ctx, d, 1); st.Community != (Community{Solvers: 2, Liked: 3, BubblesSolvers: 2, HiveSolvers: 1, JewelsSolvers: 3}) {
		t.Fatalf("community with a Jewels level %+v", st.Community)
	}
	// and a shared Escape level for Escape only
	exec(t, d, `INSERT INTO levels (id, collection, rows, data, layout_hash) VALUES ('e1', 'escape-community', '', '{}', '')`)
	exec(t, d, `INSERT INTO user_levels (id, user_id, rows, updated_at, published_at, game) VALUES ('e1', 1, '', 1, 't', 'escape')`)
	exec(t, d, `INSERT INTO progress (user_id, level_id, best, updated_at) VALUES (4, 'e1', 7, 't')`)
	if st, _ := Load(ctx, d, 1); st.Community != (Community{Solvers: 2, Liked: 3, BubblesSolvers: 2, HiveSolvers: 1, JewelsSolvers: 3, EscapeSolvers: 1}) {
		t.Fatalf("community with an Escape level %+v", st.Community)
	}
	// and a shared Marbles level for Marbles only
	exec(t, d, `INSERT INTO levels (id, collection, rows, data, layout_hash) VALUES ('m1', 'marbles-community', '', '{}', '')`)
	exec(t, d, `INSERT INTO user_levels (id, user_id, rows, updated_at, published_at, game) VALUES ('m1', 1, '', 1, 't', 'marbles')`)
	exec(t, d, `INSERT INTO progress (user_id, level_id, best, updated_at) VALUES (2, 'm1', 7, 't'), (4, 'm1', 7, 't')`)
	if st, _ := Load(ctx, d, 1); st.Community != (Community{Solvers: 2, Liked: 3, BubblesSolvers: 2, HiveSolvers: 1, JewelsSolvers: 3, EscapeSolvers: 1, MarblesSolvers: 2}) {
		t.Fatalf("community with a Marbles level %+v", st.Community)
	}
}

func TestCount(t *testing.T) {
	d := database(t)
	exec(t, d, `INSERT INTO progress (user_id, level_id, best, updated_at) VALUES (1, 'c1', 5, 't'), (2, 'c1', 5, 't')`)
	if _, err := Merge(ctx, d, 1, Sync{Earned: map[string][]int64{"crates.flawless": {1, 2, 3}, "global.hunter": {1}}}); err != nil {
		t.Fatal(err)
	}
	if _, err := Merge(ctx, d, 2, Sync{Earned: map[string][]int64{"crates.flawless": {1}}}); err != nil {
		t.Fatal(err)
	}
	// player 3 only has an achievement of another game; player 4 did nothing and is no player of anything
	if _, err := Merge(ctx, d, 3, Sync{Earned: map[string][]int64{"chess.mate": {1, 2}}}); err != nil {
		t.Fatal(err)
	}
	s, err := Count(ctx, d)
	if err != nil {
		t.Fatal(err)
	}
	if !reflect.DeepEqual(s.Players, map[string]int{"global": 3, "crates": 2, "chess": 1}) {
		t.Fatalf("players %v", s.Players)
	}
	want := map[string][]int{"crates.flawless": {2, 1, 1}, "global.hunter": {1, 0, 0}, "chess.mate": {1, 1, 0}}
	if !reflect.DeepEqual(s.Earned, want) {
		t.Fatalf("earned %v", s.Earned)
	}
}

func TestMergeUsers(t *testing.T) {
	d := database(t)
	if _, err := Merge(ctx, d, 1, Sync{Device: phone, Counters: map[string]int64{"crates.undo": 4}, Earned: map[string][]int64{"crates.flawless": {50}}}); err != nil {
		t.Fatal(err)
	}
	if _, err := Merge(ctx, d, 2, Sync{Device: phone, Counters: map[string]int64{"crates.undo": 9}, Earned: map[string][]int64{"crates.flawless": {70, 80}}}); err != nil {
		t.Fatal(err)
	}
	tx, err := d.Begin()
	if err != nil {
		t.Fatal(err)
	}
	if err := MergeUsers(ctx, tx, 2, 1); err != nil {
		t.Fatal(err)
	}
	if err := tx.Commit(); err != nil {
		t.Fatal(err)
	}
	st, err := Load(ctx, d, 1)
	if err != nil {
		t.Fatal(err)
	}
	if !reflect.DeepEqual(st.Earned["crates.flawless"], []int64{50, 80}) || st.Devices[phone]["crates.undo"] != 9 {
		t.Fatalf("merged %+v", st)
	}
	if st, _ := Load(ctx, d, 2); len(st.Earned) != 0 || len(st.Devices) != 0 {
		t.Fatalf("left behind %+v", st)
	}
}

func TestAnAppFromBeforeTheRenameSyncsUnderTheNewName(t *testing.T) {
	d := database(t)
	st, err := Merge(ctx, d, 1, Sync{
		Device:   phone,
		Counters: map[string]int64{formerPrefix + "undo": 5},
		Earned:   map[string][]int64{formerPrefix + "flawless": {100}, "crates.flawless": {50, 200}},
	})
	if err != nil {
		t.Fatal(err)
	}
	if !reflect.DeepEqual(st.Earned, map[string][]int64{"crates.flawless": {50, 200}}) {
		t.Fatalf("earned %v", st.Earned)
	}
	if !reflect.DeepEqual(st.Devices, map[string]map[string]int64{phone: {"crates.undo": 5}}) {
		t.Fatalf("devices %v", st.Devices)
	}
}

package community

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"path/filepath"
	"strings"
	"testing"
	"testing/fstest"

	"github.com/MaSch0212/games/server/internal/accounts"
	"github.com/MaSch0212/games/server/internal/catalog"
	"github.com/MaSch0212/games/server/internal/db"
	"github.com/MaSch0212/games/server/internal/games"
)

const (
	campaign = "11111111-1111-4111-8111-111111111111"
	levelA   = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
	levelB   = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"
)

var (
	ctx  = context.Background()
	room = []string{"#####", "#@$.#", "#####"}
	ok   = Check{Status: "ok", Par: 1, Score: 3, Tier: 1, Label: "Easy", Mech: []string{}}
)

func database(t *testing.T) *sql.DB {
	t.Helper()
	d, err := db.Open(filepath.Join(t.TempDir(), "games.db"))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { d.Close() })
	files := fstest.MapFS{
		"levels.json": {Data: []byte(`{"levels":[{"id":"` + campaign + `","rows":["#####","#@$.#","#####"]}]}`)},
	}
	if err := catalog.Import(ctx, d, files); err != nil {
		t.Fatal(err)
	}
	return d
}

func user(t *testing.T, d *sql.DB, subject string) int64 {
	t.Helper()
	u, err := accounts.SignIn(ctx, d, accounts.Identity{Provider: "google", Subject: subject}, 0)
	if err != nil {
		t.Fatal(err)
	}
	return u
}

func byID(levels []Level) map[string]Level {
	m := map[string]Level{}
	for _, l := range levels {
		m[l.ID] = l
	}
	return m
}

func TestSyncKeepsTheNewerEdit(t *testing.T) {
	d := database(t)
	u := user(t, d, "1")
	got, err := Sync(ctx, d, u, []Level{
		{ID: levelA, Name: "  First\nlevel ", Rows: room, Check: ok, UpdatedAt: 100},
		{ID: "not-a-uuid", Rows: room, UpdatedAt: 100},
		{ID: levelB, Rows: []string{"###", "#.#", "###"}, UpdatedAt: 100}, // no player
	})
	if err != nil {
		t.Fatal(err)
	}
	if len(got) != 1 || got[0].Name != "First level" || got[0].Check.Par != 1 {
		t.Fatalf("first sync: %+v", got)
	}
	// an older edit from another device loses, a newer one wins, a deletion travels
	got, _ = Sync(ctx, d, u, []Level{{ID: levelA, Name: "old", Rows: room, UpdatedAt: 50}})
	if got[0].Name != "First level" {
		t.Fatalf("older edit won: %+v", got[0])
	}
	got, _ = Sync(ctx, d, u, []Level{{ID: levelA, Name: "new", Rows: room, Check: Check{Status: "weird"}, UpdatedAt: 200, Deleted: true}})
	if got[0].Name != "new" || !got[0].Deleted || got[0].Check.Status != "unknown" {
		t.Fatalf("newer edit lost: %+v", got[0])
	}
	// another player cannot touch it
	other := user(t, d, "2")
	if got, _ := Sync(ctx, d, other, []Level{{ID: levelA, Name: "mine now", Rows: room, UpdatedAt: 300}}); len(got) != 0 {
		t.Fatalf("other player got %+v", got)
	}
	if got, _ := Mine(ctx, d, u); got[0].Name != "new" {
		t.Fatalf("other player changed it: %+v", got[0])
	}
}

func TestPublishedLevelsNeverChange(t *testing.T) {
	d := database(t)
	u := user(t, d, "1")
	if _, err := Publish(ctx, d, u, Level{ID: levelA, Rows: room, Check: Check{Status: "unsolvable"}, UpdatedAt: 1}); !errors.Is(err, ErrUnchecked) {
		t.Fatalf("unsolvable level published: %v", err)
	}
	p, err := Publish(ctx, d, u, Level{ID: levelA, Name: "Push", Author: "Ann", Rows: room, Check: ok, UpdatedAt: 10})
	if err != nil || p.Published == "" {
		t.Fatalf("publish: %+v %v", p, err)
	}
	if again, err := Publish(ctx, d, u, Level{ID: levelA, Name: "Other", Rows: room, Check: ok, UpdatedAt: 20}); err != nil || again.Name != "Push" {
		t.Fatalf("publishing again should change nothing: %+v %v", again, err)
	}
	changed := []string{"######", "#@$ .#", "######"}
	if _, err := Publish(ctx, d, u, Level{ID: levelA, Rows: changed, Check: ok, UpdatedAt: 30}); !errors.Is(err, ErrPublished) {
		t.Fatalf("changed published level: %v", err)
	}
	got, _ := Sync(ctx, d, u, []Level{{ID: levelA, Name: "edited", Rows: changed, UpdatedAt: 99, Deleted: true}})
	if got[0].Name != "Push" || got[0].Deleted || len(got[0].Rows) != 3 || got[0].Published == "" {
		t.Fatalf("sync changed a published level: %+v", got[0])
	}
	if _, err := Publish(ctx, d, user(t, d, "2"), Level{ID: levelA, Rows: room, Check: ok, UpdatedAt: 40}); !errors.Is(err, ErrNotYours) {
		t.Fatalf("another player published it: %v", err)
	}
	if _, err := Publish(ctx, d, u, Level{ID: campaign, Rows: room, Check: ok, UpdatedAt: 40}); !errors.Is(err, ErrNotYours) {
		t.Fatalf("a campaign level was taken over: %v", err)
	}

	list, err := List(ctx, d)
	if err != nil || len(list) != 1 || list[0].Author != "Ann" || list[0].Par != 1 || list[0].Label != "Easy" {
		t.Fatalf("list: %+v %v", list, err)
	}
	// progress on a published level syncs like progress on a campaign level
	progress, err := accounts.Merge(ctx, d, u, accounts.Progress{Best: map[string]int{levelA: 1}})
	if err != nil || progress.Best[levelA] != 1 {
		t.Fatalf("progress: %+v %v", progress, err)
	}
}

func TestDeletingTheAccountUnpublishes(t *testing.T) {
	d := database(t)
	u := user(t, d, "1")
	if _, err := Publish(ctx, d, u, Level{ID: levelA, Rows: room, Check: ok, UpdatedAt: 1}); err != nil {
		t.Fatal(err)
	}
	if err := accounts.Delete(ctx, d, u); err != nil {
		t.Fatal(err)
	}
	var active bool
	d.QueryRow(`SELECT active FROM levels WHERE id = ?`, levelA).Scan(&active)
	if list, _ := List(ctx, d); len(list) != 0 || active {
		t.Fatalf("still shared: %+v, active %v", list, active)
	}
}

func TestLinkingMovesTheLevels(t *testing.T) {
	d := database(t)
	first, second := user(t, d, "1"), user(t, d, "2")
	Sync(ctx, d, second, []Level{{ID: levelB, Rows: room, UpdatedAt: 1}})
	if _, err := accounts.SignIn(ctx, d, accounts.Identity{Provider: "google", Subject: "2"}, first); err != nil {
		t.Fatal(err)
	}
	if got, _ := Mine(ctx, d, first); len(byID(got)) != 1 || byID(got)[levelB].ID == "" {
		t.Fatalf("levels not moved: %+v", got)
	}
}

func TestTheCopiedMarkStays(t *testing.T) {
	d := database(t)
	u := user(t, d, "1")
	Sync(ctx, d, u, []Level{{ID: levelA, Name: "copy", Rows: room, UpdatedAt: 10, Copied: true}, {ID: levelB, Rows: room, UpdatedAt: 10}})
	// a newer edit without the mark (an older app) keeps it
	got := byID(must(Sync(ctx, d, u, []Level{{ID: levelA, Name: "edited", Rows: room, UpdatedAt: 20}})))
	if got[levelA].Name != "edited" || !got[levelA].Copied {
		t.Fatalf("newer edit: %+v", got[levelA])
	}
	// the mark comes in from a device whose edit is older
	got = byID(must(Sync(ctx, d, u, []Level{{ID: levelB, Name: "old", Rows: room, UpdatedAt: 5, Copied: true}})))
	if got[levelB].Name != "" || !got[levelB].Copied {
		t.Fatalf("older edit with the mark: %+v", got[levelB])
	}
	p, err := Publish(ctx, d, u, Level{ID: levelA, Name: "Push", Rows: room, Check: ok, UpdatedAt: 30})
	if err != nil || !p.Copied {
		t.Fatalf("publishing lost the mark: %+v %v", p, err)
	}
}

func must(levels []Level, err error) []Level {
	if err != nil {
		panic(err)
	}
	return levels
}

// Bubbles' own levels

var (
	board    = []string{"11223344556", "1.....2...", "..S..B..W.."}
	bubbleOK = BubblesCheck{Status: "ok", Par: 4, Shots: 12, Points: 900, Stars: []int{300, 600, 800}, Tier: 2, Label: "Medium", Mech: []string{"stone"}}
)

func bubblesByID(levels []BubblesLevel) map[string]BubblesLevel {
	m := map[string]BubblesLevel{}
	for _, l := range levels {
		m[l.ID] = l
	}
	return m
}

func TestBubbleRows(t *testing.T) {
	for _, rows := range [][]string{board, {"..........1"}, {"...........", "..........", "f.........À"}, {"Ņ.........."}} {
		if !validBubbleRows(rows) {
			t.Errorf("refused %q", rows)
		}
	}
	for _, rows := range [][]string{
		nil,
		{"..........."},                // no bubble at all
		{"1111111111"},                 // an even row of 10
		{"11111111111", "11111111111"}, // an odd row of 11
		{"1111111111Z"},                // an unknown cell
		{"1111111111g"},                // past the letters
		{"1111111111ņ"},                // past U+0145
		{"1111111111\xff"},             // not UTF-8
		{"1111111111¿"},                // below U+00C0
		append(make([]string, 0), strings.Split(strings.Repeat("11111111111\n1111111111\n", 51), "\n")[:101]...), // 101 rows
	} {
		if validBubbleRows(rows) {
			t.Errorf("took %q", rows)
		}
	}
}

func TestBubblesDraftsSync(t *testing.T) {
	d := database(t)
	u := user(t, d, "1")
	got, err := SyncBubbles(ctx, d, u, []BubblesLevel{
		{ID: levelA, Name: " Pop ", Rows: board, Seed: 4294967295, Powers: true, Check: bubbleOK, UpdatedAt: 100},
		{ID: levelB, Rows: []string{"1111111111"}, UpdatedAt: 100},                          // an even row of 10
		{ID: campaign, Rows: board, Seed: 4294967296, UpdatedAt: 100},                       // the seed out of range
		{ID: "cccccccc-cccc-4ccc-8ccc-cccccccccccc", Rows: board, Seed: -1, UpdatedAt: 100}, // so is this one
	})
	if err != nil {
		t.Fatal(err)
	}
	if len(got) != 1 || got[0].Name != "Pop" || got[0].Seed != 4294967295 || !got[0].Powers || got[0].Check.Stars[2] != 800 {
		t.Fatalf("first sync: %+v", got)
	}
	// a newer edit wins with its seed and powers; a broken check becomes unknown
	broken := bubbleOK
	broken.Stars = []int{300, 200, 800}
	got = must2(SyncBubbles(ctx, d, u, []BubblesLevel{{ID: levelA, Name: "Pop", Rows: board, Seed: 7, Check: broken, UpdatedAt: 200}}))
	if got[0].Seed != 7 || got[0].Powers || got[0].Check.Status != "unknown" {
		t.Fatalf("newer edit: %+v", got[0])
	}
	got = must2(SyncBubbles(ctx, d, u, []BubblesLevel{{ID: levelA, Rows: board, Seed: 9, UpdatedAt: 150}}))
	if got[0].Seed != 7 {
		t.Fatalf("older edit won: %+v", got[0])
	}
	// the app gets the level back in its own shape
	raw, _ := json.Marshal(must2(MineBubbles(ctx, d, u))[0])
	want := `{"id":"` + levelA + `","name":"Pop","rows":["11223344556","1.....2...","..S..B..W.."],"seed":7,"check":{"status":"unknown"},"updatedAt":200}`
	if string(raw) != want {
		t.Fatalf("got  %s\nwant %s", raw, want)
	}
	if mine, _ := Mine(ctx, d, u); len(mine) != 0 {
		t.Fatalf("a Bubbles level among the Sokoban ones: %+v", mine)
	}
}

func TestBubblesPublish(t *testing.T) {
	d := database(t)
	u := user(t, d, "1")
	level := BubblesLevel{ID: levelA, Name: "Pop", Author: "Ann", Rows: board, Seed: 42, Powers: true, Check: bubbleOK, UpdatedAt: 10}
	for _, c := range []BubblesCheck{
		{Status: "unsolvable"},
		{Status: "ok", Par: 4, Shots: 12, Points: 900, Stars: []int{300, 600}, Tier: 2, Label: "Medium"},        // two stars
		{Status: "ok", Par: 4, Shots: 3, Points: 900, Stars: []int{300, 600, 800}, Tier: 2, Label: "Medium"},    // fewer shots than par
		{Status: "ok", Par: 4, Shots: 12, Points: 700, Stars: []int{300, 600, 800}, Tier: 2, Label: "Medium"},   // more for stars than there is
		{Status: "ok", Par: 4, Shots: 12, Points: 900, Stars: []int{0, 600, 800}, Tier: 2, Label: "Medium"},     // a star for nothing
		{Status: "ok", Par: 4, Shots: 12, Points: 900, Stars: []int{300, 600, 800}, Tier: 6, Label: "Medium"},   // no such tier
		{Status: "ok", Par: 301, Shots: 320, Points: 900, Stars: []int{300, 600, 800}, Tier: 2, Label: "Medium"}, // par too high
	} {
		l := level
		l.Check = c
		if _, err := PublishBubbles(ctx, d, u, l); !errors.Is(err, ErrUnchecked) {
			t.Fatalf("published with %+v: %v", c, err)
		}
	}
	bad := level
	bad.Rows = []string{"1111111111"}
	if _, err := PublishBubbles(ctx, d, u, bad); !errors.Is(err, ErrInvalid) {
		t.Fatalf("published invalid rows: %v", err)
	}
	p, err := PublishBubbles(ctx, d, u, level)
	if err != nil || p.Published == "" || p.Seed != 42 || !p.Powers || p.Author != "Ann" {
		t.Fatalf("publish: %+v %v", p, err)
	}
	if again, err := PublishBubbles(ctx, d, u, BubblesLevel{ID: levelA, Name: "Other", Rows: board, Seed: 42, Powers: true, Check: bubbleOK, UpdatedAt: 20}); err != nil || again.Name != "Pop" {
		t.Fatalf("publishing again should change nothing: %+v %v", again, err)
	}
	other := level
	other.Seed = 43
	if _, err := PublishBubbles(ctx, d, u, other); !errors.Is(err, ErrPublished) {
		t.Fatalf("changed the seed of a published level: %v", err)
	}
	if _, err := PublishBubbles(ctx, d, user(t, d, "2"), level); !errors.Is(err, ErrNotYours) {
		t.Fatalf("another player published it: %v", err)
	}
	if _, err := PublishBubbles(ctx, d, u, BubblesLevel{ID: campaign, Rows: board, Check: bubbleOK, UpdatedAt: 1}); !errors.Is(err, ErrNotYours) {
		t.Fatalf("a campaign level was taken over: %v", err)
	}

	list, err := ListBubbles(ctx, d)
	if err != nil || len(list) != 1 || list[0].Cols != 11 || list[0].Seed != 42 || !list[0].Powers || list[0].Stars[0] != 300 || list[0].Label != "Medium" {
		t.Fatalf("list: %+v %v", list, err)
	}
	var data string
	d.QueryRow(`SELECT data FROM levels WHERE id = ? AND collection = 'bubbles-community' AND active = 1`, levelA).Scan(&data)
	if raw, _ := json.Marshal(list[0]); data != string(raw) {
		t.Fatalf("levels.data %s, listed %s", data, raw)
	}
	if sokoban, _ := List(ctx, d); len(sokoban) != 0 {
		t.Fatalf("a Bubbles level shared as Sokoban: %+v", sokoban)
	}
	// progress on it is Bubbles progress, not Sokoban's
	progress, err := accounts.MergeGame(ctx, d, u, games.Bubbles, accounts.Progress{Best: map[string]int{levelA: 700}})
	if err != nil || progress.Best[levelA] != 700 {
		t.Fatalf("progress: %+v %v", progress, err)
	}
	if progress, _ := accounts.Load(ctx, d, u); len(progress.Best) != 0 {
		t.Fatalf("Sokoban progress: %+v", progress)
	}

	// deleting the account takes it off the list
	if err := accounts.Delete(ctx, d, u); err != nil {
		t.Fatal(err)
	}
	var active bool
	d.QueryRow(`SELECT active FROM levels WHERE id = ?`, levelA).Scan(&active)
	if list, _ := ListBubbles(ctx, d); len(list) != 0 || active {
		t.Fatalf("still shared: %+v, active %v", list, active)
	}
}

func TestTheGamesKeepTheirLevelsApart(t *testing.T) {
	d := database(t)
	u := user(t, d, "1")
	must(Sync(ctx, d, u, []Level{{ID: levelA, Name: "box", Rows: room, Check: ok, UpdatedAt: 10}}))
	must2(SyncBubbles(ctx, d, u, []BubblesLevel{{ID: levelB, Name: "pop", Rows: board, Check: bubbleOK, UpdatedAt: 10}}))

	// the same id from the other game is skipped in a sync and refused to publish, also for its own player
	if got := must2(SyncBubbles(ctx, d, u, []BubblesLevel{{ID: levelA, Name: "taken", Rows: board, UpdatedAt: 99}})); len(got) != 1 || got[0].ID != levelB {
		t.Fatalf("Bubbles levels: %+v", got)
	}
	if got := must(Sync(ctx, d, u, []Level{{ID: levelB, Name: "taken", Rows: room, UpdatedAt: 99}})); len(got) != 1 || got[0].ID != levelA || got[0].Name != "box" {
		t.Fatalf("Sokoban levels: %+v", got)
	}
	if _, err := PublishBubbles(ctx, d, u, BubblesLevel{ID: levelA, Rows: board, Check: bubbleOK, UpdatedAt: 99}); !errors.Is(err, ErrNotYours) {
		t.Fatalf("a Sokoban id published for Bubbles: %v", err)
	}
	if _, err := Publish(ctx, d, u, Level{ID: levelB, Rows: room, Check: ok, UpdatedAt: 99}); !errors.Is(err, ErrNotYours) {
		t.Fatalf("a Bubbles id published for Sokoban: %v", err)
	}
	if got := must2(MineBubbles(ctx, d, u)); got[0].Name != "pop" {
		t.Fatalf("Bubbles level changed: %+v", got[0])
	}

	// published, each is listed for its own game only
	must1(Publish(ctx, d, u, Level{ID: levelA, Name: "box", Rows: room, Check: ok, UpdatedAt: 20}))
	must1(PublishBubbles(ctx, d, u, BubblesLevel{ID: levelB, Rows: board, Check: bubbleOK, UpdatedAt: 20}))
	if list, _ := List(ctx, d); len(list) != 1 || list[0].ID != levelA {
		t.Fatalf("Sokoban list: %+v", list)
	}
	if list, _ := ListBubbles(ctx, d); len(list) != 1 || list[0].ID != levelB {
		t.Fatalf("Bubbles list: %+v", list)
	}
	// a Sokoban level stays in the shape it always had
	raw, _ := json.Marshal(must(Mine(ctx, d, u))[0])
	if s := string(raw); strings.Contains(s, "seed") || strings.Contains(s, "powers") || !strings.HasPrefix(s, `{"id":"`+levelA+`","name":"box","rows":["#####","#@$.#","#####"],"check":{"status":"ok","par":1,"score":3,"tier":1,"label":"Easy"},"updatedAt":20,"publishedAt":`) {
		t.Fatalf("Sokoban level: %s", s)
	}
}

func must1[T any](v T, err error) T {
	if err != nil {
		panic(err)
	}
	return v
}

func must2(levels []BubblesLevel, err error) []BubblesLevel { return must1(levels, err) }

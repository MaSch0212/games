package community

import (
	"context"
	"database/sql"
	"errors"
	"path/filepath"
	"testing"
	"testing/fstest"

	"github.com/MaSch0212/games/server/internal/accounts"
	"github.com/MaSch0212/games/server/internal/catalog"
	"github.com/MaSch0212/games/server/internal/db"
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

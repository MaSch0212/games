package accounts

import (
	"context"
	"database/sql"
	"errors"
	"path/filepath"
	"reflect"
	"testing"
	"testing/fstest"

	"github.com/MaSch0212/games/server/internal/catalog"
	"github.com/MaSch0212/games/server/internal/db"
	"github.com/MaSch0212/games/server/internal/games"
)

const (
	levelA  = "11111111-1111-4111-8111-111111111111"
	levelB  = "33333333-3333-4333-8333-333333333333"
	endless = "22222222-2222-4222-8222-222222222222"
)

var ctx = context.Background()

func database(t *testing.T) *sql.DB {
	t.Helper()
	d, err := db.Open(filepath.Join(t.TempDir(), "games.db"))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { d.Close() })
	files := fstest.MapFS{
		"levels.json": {Data: []byte(`{"levels":[{"id":"` + levelA + `","rows":["#####","#@$.#","#####"]},` +
			`{"id":"` + levelB + `","rows":["######","#@$ .#","######"]}]}`)},
	}
	if err := catalog.Import(ctx, d, files); err != nil {
		t.Fatal(err)
	}
	return d
}

func must[T any](t *testing.T) func(T, error) T {
	return func(v T, err error) T {
		t.Helper()
		if err != nil {
			t.Fatal(err)
		}
		return v
	}
}

func TestMergeKeepsTheBestOfBothDevices(t *testing.T) {
	d := database(t)
	user := must[int64](t)(SignIn(ctx, d, Identity{Provider: "google", Subject: "1"}, 0))
	merge := must[Progress](t)

	got := merge(Merge(ctx, d, user, Progress{Best: map[string]int{levelA: 10, endless: 3}, Flawless: map[string]bool{levelA: true}, Optimal: map[string]bool{levelA: true, levelB: true}, Seen: []string{"basic"}}))
	want := Progress{Best: map[string]int{levelA: 10}, Flawless: map[string]bool{levelA: true}, Seen: []string{"basic"}, Assisted: map[string]int{}, Optimal: map[string]bool{levelA: true}, OnTime: map[string]bool{}}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("first device: got %+v, want %+v (endless levels stay on the device)", got, want)
	}
	// the second device was worse on A, better on B, and never saw the badges
	got = merge(Merge(ctx, d, user, Progress{Best: map[string]int{levelA: 12, levelB: 7}, Seen: []string{"ice", "basic"}}))
	want = Progress{Best: map[string]int{levelA: 10, levelB: 7}, Flawless: map[string]bool{levelA: true}, Seen: []string{"basic", "ice"}, Assisted: map[string]int{}, Optimal: map[string]bool{levelA: true}, OnTime: map[string]bool{}}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("second device: got %+v, want %+v", got, want)
	}
	got = merge(Merge(ctx, d, user, Progress{Best: map[string]int{levelA: 8, levelB: 0, "bad id!": 1}, Seen: []string{"<script>"}}))
	if got.Best[levelA] != 8 || got.Best[levelB] != 7 || !got.Flawless[levelA] || len(got.Seen) != 2 {
		t.Fatalf("fewer moves should win and nonsense be skipped: %+v", got)
	}
}

func TestMergeKeepsTipsApart(t *testing.T) {
	d := database(t)
	user := must[int64](t)(SignIn(ctx, d, Identity{Provider: "google", Subject: "1"}, 0))
	merge := must[Progress](t)

	// A solved only with a tip
	got := merge(Merge(ctx, d, user, Progress{Assisted: map[string]int{levelA: 9}, Optimal: map[string]bool{}}))
	want := Progress{Best: map[string]int{}, Flawless: map[string]bool{}, Seen: []string{}, Assisted: map[string]int{levelA: 9}, Optimal: map[string]bool{}, OnTime: map[string]bool{}}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("first device: got %+v, want %+v", got, want)
	}
	// another device solved A on its own, and with a tip in fewer moves
	got = merge(Merge(ctx, d, user, Progress{Best: map[string]int{levelA: 12}, Assisted: map[string]int{levelA: 7, levelB: 0}}))
	want = Progress{Best: map[string]int{levelA: 12}, Flawless: map[string]bool{}, Seen: []string{}, Assisted: map[string]int{levelA: 7}, Optimal: map[string]bool{}, OnTime: map[string]bool{}}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("second device: got %+v, want %+v", got, want)
	}
	// a device of the old app sends best alone: the assisted result stays
	got = merge(Merge(ctx, d, user, Progress{Best: map[string]int{levelA: 11}}))
	if got.Best[levelA] != 11 || got.Assisted[levelA] != 7 {
		t.Fatalf("old app: %+v", got)
	}
}

func TestLinkingAnAccountOfAnotherPlayerMergesThem(t *testing.T) {
	d := database(t)
	google := Identity{Provider: "google", Subject: "g", Name: "Ann"}
	github := Identity{Provider: "github", Subject: "h", Name: "ann"}
	first := must[int64](t)(SignIn(ctx, d, google, 0))
	second := must[int64](t)(SignIn(ctx, d, github, 0))
	if first == second {
		t.Fatal("two unrelated accounts must be two players")
	}
	must[Progress](t)(Merge(ctx, d, first, Progress{Best: map[string]int{levelA: 10}, Assisted: map[string]int{levelB: 6}}))
	must[Progress](t)(Merge(ctx, d, second, Progress{Best: map[string]int{levelA: 9, levelB: 4}, Flawless: map[string]bool{levelB: true}, Optimal: map[string]bool{levelB: true}}))
	oldSession := must[string](t)(NewSession(ctx, d, second))

	if got := must[int64](t)(SignIn(ctx, d, github, first)); got != first {
		t.Fatalf("linking signs into the current player, got %d want %d", got, first)
	}
	p := must[Progress](t)(Load(ctx, d, first))
	if p.Best[levelA] != 9 || p.Best[levelB] != 4 || !p.Flawless[levelB] || !p.Optimal[levelB] || p.Assisted[levelB] != 6 {
		t.Fatalf("progress not merged: %+v", p)
	}
	if user, _, err := Session(ctx, d, oldSession); err != nil || user != first {
		t.Fatalf("the merged player's devices should stay signed in, as the merged player: %d %v", user, err)
	}
	a := must[Account](t)(Get(ctx, d, first))
	if len(a.Identities) != 2 {
		t.Fatalf("want both sign-in accounts, got %+v", a)
	}
	if got := must[int64](t)(SignIn(ctx, d, Identity{Provider: "github", Subject: "h"}, 0)); got != first {
		t.Fatal("signing in with the linked account should reach the merged player")
	}
	for _, id := range must[Account](t)(Get(ctx, d, first)).Identities {
		if id.Provider == "github" && id.Name != "ann" {
			t.Fatalf("a sign-in without a name keeps the known one: %+v", id)
		}
	}
}

func TestUnlinkKeepsTheLastAccount(t *testing.T) {
	d := database(t)
	user := must[int64](t)(SignIn(ctx, d, Identity{Provider: "google", Subject: "g"}, 0))
	if err := Unlink(ctx, d, user, "google"); !errors.Is(err, ErrLastIdentity) {
		t.Fatalf("got %v", err)
	}
	must[int64](t)(SignIn(ctx, d, Identity{Provider: "apple", Subject: "a"}, user))
	if err := Unlink(ctx, d, user, "github"); !errors.Is(err, ErrNotLinked) {
		t.Fatalf("got %v", err)
	}
	if err := Unlink(ctx, d, user, "google"); err != nil {
		t.Fatal(err)
	}
	if got := must[int64](t)(SignIn(ctx, d, Identity{Provider: "google", Subject: "g"}, 0)); got == user {
		t.Fatal("an unlinked account starts a new player")
	}
}

func TestDeleteRemovesEverything(t *testing.T) {
	d := database(t)
	user := must[int64](t)(SignIn(ctx, d, Identity{Provider: "google", Subject: "g"}, 0))
	token := must[string](t)(NewSession(ctx, d, user))
	must[Progress](t)(Merge(ctx, d, user, Progress{Best: map[string]int{levelA: 3}, Seen: []string{"basic"}}))
	must[MyGames](t)(SyncMyGames(ctx, d, user, MyGames{Favorites: []string{"hive"}, At: 1}))
	if err := Delete(ctx, d, user); err != nil {
		t.Fatal(err)
	}
	if _, _, err := Session(ctx, d, token); !errors.Is(err, ErrNoSession) {
		t.Fatalf("session should be gone: %v", err)
	}
	for _, table := range []string{"users", "identities", "sessions", "progress", "seen", "my_games"} {
		var n int
		d.QueryRow(`SELECT COUNT(*) FROM ` + table).Scan(&n)
		if n != 0 {
			t.Errorf("%s still has %d rows", table, n)
		}
	}
}

func TestSessions(t *testing.T) {
	d := database(t)
	user := must[int64](t)(SignIn(ctx, d, Identity{Provider: "google", Subject: "g"}, 0))
	token := must[string](t)(NewSession(ctx, d, user))
	if got, renewed, err := Session(ctx, d, token); err != nil || got != user || renewed {
		t.Fatalf("got %d %v %v", got, renewed, err)
	}
	d.Exec(`UPDATE sessions SET expires_at = '2000-01-01T00:00:00Z'`)
	if _, _, err := Session(ctx, d, token); !errors.Is(err, ErrNoSession) {
		t.Fatalf("an expired session must not count: %v", err)
	}
	d.Exec(`UPDATE sessions SET expires_at = '2999-01-01T00:00:00Z'`)
	if _, _, err := Session(ctx, d, token+"x"); !errors.Is(err, ErrNoSession) {
		t.Fatal("a wrong token must not count")
	}
	if err := EndSession(ctx, d, token); err != nil {
		t.Fatal(err)
	}
	if _, _, err := Session(ctx, d, token); !errors.Is(err, ErrNoSession) {
		t.Fatal("ended session still counts")
	}
}

func TestFlowsWorkOnceAndOnlyInTheirBrowser(t *testing.T) {
	d := database(t)
	f := Flow{State: "s1", Provider: "google", Nonce: "n", Verifier: "v", ReturnTo: "/x"}
	if err := StartFlow(ctx, d, "browser", f); err != nil {
		t.Fatal(err)
	}
	if _, err := TakeFlow(ctx, d, "s1", "other"); !errors.Is(err, ErrNoFlow) {
		t.Fatalf("another browser must not finish the sign-in: %v", err)
	}
	StartFlow(ctx, d, "browser", Flow{State: "s2", Provider: "google", ReturnTo: "/"})
	got, err := TakeFlow(ctx, d, "s2", "browser")
	if err != nil || got.Provider != "google" {
		t.Fatalf("got %+v %v", got, err)
	}
	if _, err := TakeFlow(ctx, d, "s2", "browser"); !errors.Is(err, ErrNoFlow) {
		t.Fatal("a flow must work only once")
	}
}

func TestOnTimeIsKeptForDailyChallengesOnly(t *testing.T) {
	d := database(t)
	if _, err := d.Exec(`INSERT INTO levels (id, collection, rows, data, layout_hash) VALUES ('daily-2026-12-15', 'daily', '', '{"par": 5}', 'x')`); err != nil {
		t.Fatal(err)
	}
	user := must[int64](t)(SignIn(ctx, d, Identity{Provider: "google", Subject: "1"}, 0))
	day := "daily-2026-12-15"
	got := must[Progress](t)(Merge(ctx, d, user, Progress{Best: map[string]int{day: 7, levelA: 3}, OnTime: map[string]bool{day: true, levelA: true}}))
	if !got.OnTime[day] || got.OnTime[levelA] || got.Best[day] != 7 {
		t.Fatalf("first device: %+v", got)
	}
	// a late, better result from another device keeps the on-time mark
	got = must[Progress](t)(Merge(ctx, d, user, Progress{Best: map[string]int{day: 5}}))
	if !got.OnTime[day] || got.Best[day] != 5 {
		t.Fatalf("second device: %+v", got)
	}
}

func TestOnTimeIsKeptForAWinWithATip(t *testing.T) {
	d := database(t)
	day := "h2daily-2026-12-27"
	if _, err := d.Exec(`INSERT INTO levels (id, collection, rows, data, layout_hash) VALUES (?, ?, '', '{}', 'x')`, day, games.Hive.Daily); err != nil {
		t.Fatal(err)
	}
	user := must[int64](t)(SignIn(ctx, d, Identity{Provider: "google", Subject: "1"}, 0))
	must[Progress](t)(MergeGame(ctx, d, user, games.Hive, Progress{Assisted: map[string]int{day: 1}, OnTime: map[string]bool{day: true}}))
	// a device that lost the mark gets it back
	got := must[Progress](t)(MergeGame(ctx, d, user, games.Hive, Progress{Assisted: map[string]int{day: 1}}))
	if !got.OnTime[day] || got.Assisted[day] != 1 {
		t.Fatalf("%+v", got)
	}
}

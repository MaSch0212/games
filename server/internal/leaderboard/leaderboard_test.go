package leaderboard

import (
	"context"
	"database/sql"
	"encoding/json"
	"path/filepath"
	"strings"
	"testing"
	"testing/fstest"

	"github.com/MaSch0212/games/server/internal/accounts"
	"github.com/MaSch0212/games/server/internal/catalog"
	"github.com/MaSch0212/games/server/internal/db"
)

const (
	easy = "11111111-1111-4111-8111-111111111111" // tier 1, par 10
	hard = "33333333-3333-4333-8333-333333333333" // tier 4, par 20
	lab  = "44444444-4444-4444-8444-444444444444"
)

var ctx = context.Background()

func setup(t *testing.T) *sql.DB {
	t.Helper()
	d, err := db.Open(filepath.Join(t.TempDir(), "games.db"))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { d.Close() })
	files := fstest.MapFS{
		"levels.json": {Data: []byte(`{"levels":[{"id":"` + easy + `","rows":["#####","#@$.#","#####"],"par":10,"tier":1},` +
			`{"id":"` + hard + `","rows":["######","#@$ .#","######"],"par":20,"tier":4}]}`)},
		"compare-levels.json":  {Data: []byte(`{"sets":[{"key":"r1","title":"R1","columns":[],"levels":[{"id":"` + lab + `","rows":["#####","#@$.#","#####"],"par":1,"tier":5}]}]}`)},
		"compare-ratings.json": {Data: []byte(`{}`)},
	}
	if err := catalog.Import(ctx, d, files); err != nil {
		t.Fatal(err)
	}
	return d
}

func player(t *testing.T, d *sql.DB, subject, username string, p accounts.Progress) int64 {
	t.Helper()
	user, err := accounts.SignIn(ctx, d, accounts.Identity{Provider: "google", Subject: subject, Name: "Real " + subject, Email: subject + "@example.com"}, 0)
	if err != nil {
		t.Fatal(err)
	}
	if username != "" {
		if _, err := accounts.SetUsername(ctx, d, user, username, false); err != nil {
			t.Fatal(err)
		}
	}
	if _, err := accounts.Merge(ctx, d, user, p); err != nil {
		t.Fatal(err)
	}
	return user
}

func TestStarsFollowTheApp(t *testing.T) {
	// par 10: three stars up to 12, two up to 16; par 1: up to 2 and 4
	for _, c := range [][3]int{{10, 10, 3}, {12, 10, 3}, {13, 10, 2}, {16, 10, 2}, {17, 10, 1}, {2, 1, 3}, {4, 1, 2}, {5, 1, 1}} {
		if got := starsFor(c[0], c[1]); got != c[2] {
			t.Errorf("%d moves at par %d: %d stars, want %d", c[0], c[1], got, c[2])
		}
	}
}

func TestBoardsRankPlayersWithAUsername(t *testing.T) {
	d := setup(t)
	// Ann: easy with 3 stars and the badge (10 + 15 + 10), hard with 2 stars (40 + 10): 85
	ann := player(t, d, "ann", "Ann", accounts.Progress{Best: map[string]int{easy: 10, hard: 30}, Flawless: map[string]bool{easy: true}})
	// Bob: hard only with a tip, 3 stars (20 + 15) and the lab level, which does not count: 35
	player(t, d, "bob", "Bob", accounts.Progress{Assisted: map[string]int{hard: 20}, Best: map[string]int{lab: 1}})
	// Cid: easy with 3 stars and the badge, the same 35 as Bob, so the same rank (then by name, in any case)
	player(t, d, "cid", "cid", accounts.Progress{Best: map[string]int{easy: 11}, Flawless: map[string]bool{easy: true}})
	// no username: never listed, however good
	hidden := player(t, d, "dan", "", accounts.Progress{Best: map[string]int{easy: 10, hard: 20}, Flawless: map[string]bool{easy: true, hard: true}})
	// a username but nothing solved
	player(t, d, "eve", "Eve", accounts.Progress{})

	boards, err := Compute(ctx, d, ann)
	if err != nil {
		t.Fatal(err)
	}
	if len(boards) != 2 || boards[0].Game != Overall || boards[1].Game != "sokoban" || boards[1].Levels != 2 {
		t.Fatalf("boards: %+v", boards)
	}
	for _, b := range boards {
		got := b.Entries
		if len(got) != 3 {
			t.Fatalf("%s: %+v", b.Game, got)
		}
		want := []Entry{
			{Rank: 1, Username: "Ann", Stats: Stats{Score: 85, Stars: 5, Badges: 1, Solved: 2}, Me: true},
			{Rank: 2, Username: "Bob", Stats: Stats{Score: 35, Stars: 3, Solved: 1}},
			{Rank: 2, Username: "cid", Stats: Stats{Score: 35, Stars: 3, Badges: 1, Solved: 1}},
		}
		for i := range want {
			g := got[i]
			g.user = 0
			if g != want[i] {
				t.Errorf("%s row %d: %+v, want %+v", b.Game, i, g, want[i])
			}
		}
		if b.Me == nil || b.Me.Username != "Ann" {
			t.Errorf("%s: own entry %+v", b.Game, b.Me)
		}
	}
	// what goes out holds nothing but the username and the numbers
	raw, _ := json.Marshal(boards)
	for _, secret := range []string{"Real", "example.com", "google", "dan"} {
		if strings.Contains(string(raw), secret) {
			t.Errorf("the leaderboard shows %q: %s", secret, raw)
		}
	}

	boards, _ = Compute(ctx, d, hidden)
	if boards[0].Me != nil || boards[0].Entries[0].Me {
		t.Fatal("a player without a username has no entry")
	}
}

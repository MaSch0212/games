package leaderboard

import (
	"context"
	"database/sql"
	"encoding/json"
	"fmt"
	"path/filepath"
	"strings"
	"testing"
	"testing/fstest"

	"github.com/MaSch0212/games/server/internal/accounts"
	"github.com/MaSch0212/games/server/internal/catalog"
	"github.com/MaSch0212/games/server/internal/db"
	"github.com/MaSch0212/games/server/internal/scores"
)

const (
	easy  = "11111111-1111-4111-8111-111111111111" // tier 1, par 10
	hard  = "33333333-3333-4333-8333-333333333333" // tier 4, par 20
	other = "44444444-4444-4444-8444-444444444444"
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
	// Ann: easy with 3 stars, Flawless and, in the best possible 10 moves without undo, Optimal (12 + 18 + 12 + 12), hard with
	// 2 stars (48 + 12): 114
	ann := player(t, d, "ann", "Ann", accounts.Progress{Best: map[string]int{easy: 10, hard: 30}, Flawless: map[string]bool{easy: true}, Optimal: map[string]bool{easy: true}})
	// Bob: hard only with a tip, 3 stars (24 + 18; at par, but a tip earns no badge) and a level that is not in the
	// campaign, which does not count: 35
	player(t, d, "bob", "Bob", accounts.Progress{Assisted: map[string]int{hard: 20}, Best: map[string]int{other: 1}})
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
	if len(boards) != 16 || boards[0].Game != Overall || boards[1].Game != "crates" || boards[1].Levels != 2 || boards[2].Game != "bubbles" || boards[2].Mode != "" ||
		boards[3].Game != "hive" || boards[3].Mode != "" || boards[4].Game != "jewels" || boards[4].Mode != "" || boards[5].Game != "escape" || boards[5].Mode != "" || boards[6].Game != "marbles" || boards[6].Mode != "" || boards[7].Game != "hive" || boards[7].Mode != "legacy" || boards[7].Unit != "" ||
		boards[8].Game != "bubbles" || boards[8].Mode != "zen" || boards[8].Unit != "points" || boards[9].Mode != "rush" || boards[9].Unit != "ms" ||
		boards[10].Game != "jewels" || boards[10].Mode != "classic" || boards[10].Unit != "points" || boards[13].Mode != "whirl" || boards[14].Mode != "lanterns" || boards[15].Mode != "dig" {
		t.Fatalf("boards: %+v", boards)
	}
	for _, b := range boards[:2] {
		got := b.Entries
		if len(got) != 3 {
			t.Fatalf("%s: %+v", b.Game, got)
		}
		want := []Entry{
			{Rank: 1, Username: "Ann", Stats: Stats{Score: 114, Stars: 5, Badges: 2, Solved: 2}, Me: true},
			{Rank: 2, Username: "Bob", Stats: Stats{Score: 42, Stars: 3, Solved: 1}},
			{Rank: 2, Username: "cid", Stats: Stats{Score: 42, Stars: 3, Badges: 1, Solved: 1}},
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

// score sets a player's value of a day directly, with the time it was reached.
func score(t *testing.T, d *sql.DB, user int64, mode, day string, value int64, at string) {
	t.Helper()
	if _, err := d.Exec(`INSERT INTO scores (user_id, game, mode, day, value, updated_at) VALUES (?, 'bubbles', ?, ?, ?, ?)`,
		user, mode, day, value, at); err != nil {
		t.Fatal(err)
	}
}

func TestModeBoards(t *testing.T) {
	d := setup(t)
	ann := player(t, d, "ann", "Ann", accounts.Progress{})
	bob := player(t, d, "bob", "bob", accounts.Progress{})
	cid := player(t, d, "cid", "Cid", accounts.Progress{})
	dan := player(t, d, "dan", "", accounts.Progress{})
	// Zen adds the days up: Ann 300 + 200, Bob 500 in one day but later, Cid 500 at the same time as Bob (then by name)
	score(t, d, ann, "zen", "2026-12-01", 300, "2026-12-01T10:00:00.000Z")
	score(t, d, ann, "zen", "2026-12-02", 200, "2026-12-02T10:00:00.000Z")
	score(t, d, bob, "zen", "2026-12-03", 500, "2026-12-03T10:00:00.000Z")
	score(t, d, cid, "zen", "2026-12-03", 500, "2026-12-03T10:00:00.000Z")
	score(t, d, dan, "zen", "2026-12-03", 9000, "2026-12-03T10:00:00.000Z") // no username: never listed
	// Rush keeps the best day
	score(t, d, ann, "rush", "2026-12-01", 60_000, "2026-12-01T10:00:00.000Z")
	score(t, d, ann, "rush", "2026-12-02", 90_000, "2026-12-02T10:00:00.000Z")
	score(t, d, bob, "rush", "2026-12-02", 80_000, "2026-12-02T10:00:00.000Z")

	boards, err := Compute(ctx, d, bob)
	if err != nil {
		t.Fatal(err)
	}
	type row struct {
		rank  int
		name  string
		value int
		me    bool
	}
	rows := func(b Board) []row {
		out := []row{}
		for _, e := range b.Entries {
			out = append(out, row{e.Rank, e.Username, e.Score, e.Me})
		}
		return out
	}
	zen, rush := boards[8], boards[9]
	if got, want := rows(zen), []row{{1, "Ann", 500, false}, {1, "bob", 500, true}, {1, "Cid", 500, false}}; fmt.Sprint(got) != fmt.Sprint(want) {
		t.Errorf("zen: %v, want %v", got, want)
	}
	if got, want := rows(rush), []row{{1, "Ann", 90_000, false}, {2, "bob", 80_000, true}}; fmt.Sprint(got) != fmt.Sprint(want) {
		t.Errorf("rush: %v, want %v", got, want)
	}
	if zen.Me == nil || zen.Me.Username != "bob" || rush.Me == nil || rush.Me.Rank != 2 {
		t.Errorf("own entries: %+v %+v", zen.Me, rush.Me)
	}
	// the modes stay out of the overall board
	if len(boards[0].Entries) != 0 {
		t.Errorf("overall: %+v", boards[0].Entries)
	}
	// a range of days, for boards of a week or a month
	z, _ := scores.Find("bubbles", "zen")
	week, err := ModeBoard(ctx, d, z, "2026-12-02", "2026-12-02", 0)
	if err != nil {
		t.Fatal(err)
	}
	if got, want := rows(week), []row{{1, "Ann", 200, false}}; fmt.Sprint(got) != fmt.Sprint(want) {
		t.Errorf("one day: %v, want %v", got, want)
	}
}

func TestTheNextPlayerAhead(t *testing.T) {
	// n players, each a point below the one before, the asking one at the place me; then the scores in ties
	list := func(n, me int) []Entry {
		all := make([]Entry, n)
		for i := range all {
			all[i] = Entry{Username: fmt.Sprintf("P%d", i+1), Stats: Stats{Score: 1000 - i}, Me: i+1 == me}
		}
		return all
	}
	scored := func(me int, scores ...int) []Entry {
		all := list(len(scores), me)
		for i := range all {
			all[i].Score = scores[i]
		}
		return all
	}
	for name, c := range map[string]struct {
		all  []Entry
		want *Next
	}{
		"right behind":                    {list(5, 3), &Next{2, "P2", 1}},
		"below the end of the list":       {list(Top+20, Top+10), &Next{Top + 9, "P109", 1}},
		"the first":                       {list(5, 1), nil},
		"alone":                           {list(1, 1), nil},
		"the same score as the first":     {scored(2, 50, 50, 10), nil},
		"among equals: a better score":    {scored(4, 90, 50, 50, 50), &Next{1, "P1", 40}},
		"behind equals: the last of them": {scored(4, 90, 50, 50, 20), &Next{2, "P3", 30}},
	} {
		b := Board{}
		entries := place(c.all, &b)
		if b.Me == nil {
			t.Fatalf("%s: no own entry", name)
		}
		if got := b.Me.Next; (got == nil) != (c.want == nil) || got != nil && *got != *c.want {
			t.Errorf("%s: next %+v, want %+v", name, got, c.want)
		}
		if len(entries) > Top {
			t.Errorf("%s: %d entries", name, len(entries))
		}
		for _, e := range entries {
			if e.Next != nil {
				t.Errorf("%s: %s in the list has a next one", name, e.Username)
			}
		}
	}
	// not on the board: nothing at all
	b := Board{}
	if place(list(3, 0), &b); b.Me != nil {
		t.Errorf("own entry %+v", b.Me)
	}
}

func TestTheNextPlayerAheadOnEveryKindOfBoard(t *testing.T) {
	d := setup(t)
	ann := player(t, d, "ann", "Ann", accounts.Progress{Best: map[string]int{easy: 10, hard: 20}})
	bob := player(t, d, "bob", "Bob", accounts.Progress{Best: map[string]int{easy: 10}})
	dan := player(t, d, "dan", "", accounts.Progress{Best: map[string]int{easy: 11}})
	// Rush: who survives longer is ahead
	score(t, d, ann, "rush", "2026-12-01", 90_000, "2026-12-01T10:00:00.000Z")
	score(t, d, bob, "rush", "2026-12-01", 60_500, "2026-12-01T10:00:00.000Z")
	score(t, d, dan, "rush", "2026-12-01", 70_000, "2026-12-01T10:00:00.000Z") // no username: nobody is behind them

	boards, err := Compute(ctx, d, bob)
	if err != nil {
		t.Fatal(err)
	}
	for _, i := range []int{0, 1} { // overall and Crates
		me := boards[i].Me
		if me == nil || me.Next == nil || me.Next.Username != "Ann" || me.Next.Rank != 1 || me.Next.Behind != boards[i].Entries[0].Score-me.Score {
			t.Errorf("%s: %+v", boards[i].Game, me)
		}
	}
	rush := boards[9]
	if rush.Me == nil || rush.Me.Next == nil || *rush.Me.Next != (Next{1, "Ann", 29_500}) {
		t.Errorf("rush: %+v", rush.Me)
	}
	raw, _ := json.Marshal(rush)
	if !strings.Contains(string(raw), `"next":{"rank":1,"username":"Ann","behind":29500}`) {
		t.Errorf("sent: %s", raw)
	}
}

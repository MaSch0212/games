package scores

import (
	"context"
	"database/sql"
	"errors"
	"path/filepath"
	"testing"
	"time"

	"github.com/MaSch0212/games/server/internal/db"
)

var ctx = context.Background()

func setup(t *testing.T) *sql.DB {
	t.Helper()
	d, err := db.Open(filepath.Join(t.TempDir(), "games.db"))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { d.Close() })
	clock := now
	now = func() time.Time { return time.Date(2026, 12, 17, 12, 0, 0, 0, time.UTC) }
	t.Cleanup(func() { now = clock })
	return d
}

func user(t *testing.T, d *sql.DB, name string) int64 {
	t.Helper()
	res, err := d.Exec(`INSERT INTO users (created_at, username, username_key) VALUES ('2026-01-01T00:00:00Z', ?, lower(?))`, name, name)
	if err != nil {
		t.Fatal(err)
	}
	id, _ := res.LastInsertId()
	return id
}

func values(t *testing.T, d *sql.DB, game, mode string) map[int64]int64 {
	t.Helper()
	m, _ := Find(game, mode)
	rows, err := Board(ctx, d, m, "", "")
	if err != nil {
		t.Fatal(err)
	}
	got := map[int64]int64{}
	for _, r := range rows {
		got[r.User] = r.Value
	}
	return got
}

func TestSubmitChecksTheInput(t *testing.T) {
	d := setup(t)
	u := user(t, d, "Ann")
	for _, c := range []struct {
		game, mode, day string
		value           int64
	}{
		{"crates", "zen", "2026-12-17", 1},               // no such game
		{"bubbles", "endless", "2026-12-17", 1},          // no such mode
		{"bubbles", "zen", "2026-12-17", -1},             // negative
		{"bubbles", "zen", "2026-12-17", 10_000_000_001}, // too much
		{"bubbles", "rush", "2026-12-17", 86_400_001},    // longer than a day
		{"bubbles", "zen", "2026-12-19", 1},              // too far ahead
		{"bubbles", "zen", "2026-12-09", 1},              // too old
		{"bubbles", "zen", "2026-02-30", 1},              // no such date
		{"bubbles", "zen", "17.12.2026", 1},
		{"bubbles", "zen", "", 1},
	} {
		if err := Submit(ctx, d, u, c.game, c.mode, c.day, c.value); !errors.Is(err, ErrInvalid) {
			t.Errorf("%+v: %v", c, err)
		}
	}
	for _, day := range []string{"2026-12-18", "2026-12-10", "2026-12-17"} {
		if err := Submit(ctx, d, u, "bubbles", "rush", day, 86_400_000); err != nil {
			t.Errorf("%s: %v", day, err)
		}
	}
}

func TestSubmitKeepsTheLargerValueAndBoardsCombineTheDays(t *testing.T) {
	d := setup(t)
	ann, bob := user(t, d, "Ann"), user(t, d, "Bob")
	for _, s := range []struct {
		user  int64
		mode  string
		day   string
		value int64
	}{
		{ann, "zen", "2026-12-16", 100}, {ann, "zen", "2026-12-16", 40}, // a smaller resend changes nothing
		{ann, "zen", "2026-12-17", 50}, {ann, "zen", "2026-12-17", 70},
		{ann, "rush", "2026-12-16", 30_000}, {ann, "rush", "2026-12-17", 20_000},
		{bob, "zen", "2026-12-17", 10},
	} {
		if err := Submit(ctx, d, s.user, "bubbles", s.mode, s.day, s.value); err != nil {
			t.Fatal(err)
		}
	}
	if mine, err := Mine(ctx, d, ann); err != nil || len(mine) != 4 || mine[2] != (Day{"bubbles", "zen", "2026-12-16", 100}) {
		t.Errorf("Ann's own: %+v, %v", mine, err)
	}
	if got := values(t, d, "bubbles", "zen"); got[ann] != 170 || got[bob] != 10 {
		t.Errorf("zen: %v", got)
	}
	if got := values(t, d, "bubbles", "rush"); got[ann] != 30_000 || len(got) != 1 {
		t.Errorf("rush: %v", got)
	}
	m, _ := Find("bubbles", "zen")
	if rows, _ := Board(ctx, d, m, "2026-12-17", ""); len(rows) != 2 || rows[0].Value+rows[1].Value != 80 {
		t.Errorf("from a day: %+v", rows)
	}

	// players without a username are left out
	if _, err := d.Exec(`UPDATE users SET username = NULL, username_key = NULL WHERE id = ?`, bob); err != nil {
		t.Fatal(err)
	}
	if got := values(t, d, "bubbles", "zen"); len(got) != 1 {
		t.Errorf("without a username: %v", got)
	}

	// two accounts become one: per day the larger value; deleting an account takes its scores along
	if err := Submit(ctx, d, bob, "bubbles", "zen", "2026-12-16", 500); err != nil {
		t.Fatal(err)
	}
	tx, _ := d.Begin()
	if err := MergeUsers(ctx, tx, bob, ann); err != nil {
		t.Fatal(err)
	}
	if err := tx.Commit(); err != nil {
		t.Fatal(err)
	}
	if got := values(t, d, "bubbles", "zen"); got[ann] != 570 {
		t.Errorf("merged: %v", got)
	}
	if _, err := d.Exec(`DELETE FROM users WHERE id = ?`, ann); err != nil {
		t.Fatal(err)
	}
	var left int
	d.QueryRow(`SELECT COUNT(*) FROM scores`).Scan(&left)
	if left != 0 {
		t.Errorf("%d scores left after deleting the account", left)
	}
}

// Jewels: Zen adds every day up, the other modes keep the best run.
func TestJewelsModes(t *testing.T) {
	d := setup(t)
	u := user(t, d, "Ann")
	for mode, want := range map[string]int64{"classic": 300, "zen": 500, "rush": 300, "whirl": 300, "lanterns": 300, "dig": 300} {
		for day, value := range map[string]int64{"2026-12-16": 300, "2026-12-17": 200} {
			if err := Submit(ctx, d, u, "jewels", mode, day, value); err != nil {
				t.Fatalf("%s: %v", mode, err)
			}
		}
		if got := values(t, d, "jewels", mode); got[u] != want {
			t.Errorf("%s: %v, want %d", mode, got, want)
		}
		if m, _ := Find("jewels", mode); m.Unit != "points" {
			t.Errorf("%s in %s", mode, m.Unit)
		}
	}
	if err := Submit(ctx, d, u, "jewels", "endless", "2026-12-17", 1); !errors.Is(err, ErrInvalid) {
		t.Errorf("a mode there is not: %v", err)
	}
}

package stats

import (
	"context"
	"database/sql"
	"path/filepath"
	"slices"
	"testing"
	"time"

	"github.com/MaSch0212/games/server/internal/db"
	"github.com/MaSch0212/games/server/internal/games"
)

func open(t *testing.T) *sql.DB {
	t.Helper()
	d, err := db.Open(filepath.Join(t.TempDir(), "games.db"))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { d.Close() })
	return d
}

var now = time.Date(2026, 12, 21, 15, 0, 0, 0, time.UTC)

func seconds(t *testing.T, d *sql.DB, device, game, day string) (int, sql.NullInt64) {
	t.Helper()
	var s int
	var user sql.NullInt64
	if err := d.QueryRow(`SELECT seconds, user_id FROM play_time WHERE device = ? AND game = ? AND day = ?`, device, game, day).Scan(&s, &user); err != nil {
		t.Fatal(err)
	}
	return s, user
}

func TestRecordKeepsTheLargerTotalAndLinksTheAccount(t *testing.T) {
	d := open(t)
	ctx := context.Background()
	dev := "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
	if err := Record(ctx, d, dev, 0, []Entry{{"2026-12-21", "crates", 300}, {"2026-12-20", "other", 30}}, now); err != nil {
		t.Fatal(err)
	}
	if err := Record(ctx, d, dev, 0, []Entry{{"2026-12-21", "crates", 200}}, now); err != nil {
		t.Fatal(err)
	}
	if s, user := seconds(t, d, dev, "crates", "2026-12-21"); s != 300 || user.Valid {
		t.Fatalf("a smaller total replaced the larger: %d %v", s, user)
	}
	// left out: unknown game, too old, too far ahead, impossible
	if err := Record(ctx, d, dev, 0, []Entry{{"2026-12-21", "chess", 5}, {"2026-01-01", "crates", 5}, {"2026-12-23", "crates", 5}, {"2026-12-19", "hive", 90000}, {"2026-13-01", "hive", 5}}, now); err != nil {
		t.Fatal(err)
	}
	var n int
	d.QueryRow(`SELECT COUNT(*) FROM play_time`).Scan(&n)
	if n != 2 {
		t.Fatalf("rows: %d", n)
	}
	if err := Record(ctx, d, "x", 0, nil, now); err != ErrInvalid {
		t.Fatalf("bad device: %v", err)
	}
	// signed in: the device's time, the earlier too, is the account's
	d.Exec(`INSERT INTO users (id, created_at) VALUES (7, '2026-12-01T00:00:00Z')`)
	if err := Record(ctx, d, dev, 7, []Entry{{"2026-12-21", "crates", 400}}, now); err != nil {
		t.Fatal(err)
	}
	if s, user := seconds(t, d, dev, "crates", "2026-12-21"); s != 400 || user.Int64 != 7 {
		t.Fatalf("signed in: %d %v", s, user)
	}
	if _, user := seconds(t, d, dev, "other", "2026-12-20"); user.Int64 != 7 {
		t.Fatalf("earlier time not linked: %v", user)
	}
	// another account on the same device: what is an account's stays with it, only new time is the other's
	d.Exec(`INSERT INTO users (id, created_at) VALUES (8, '2026-12-01T00:00:00Z')`)
	if err := Record(ctx, d, dev, 8, []Entry{{"2026-12-21", "crates", 400}, {"2026-12-21", "hive", 50}}, now); err != nil {
		t.Fatal(err)
	}
	if _, user := seconds(t, d, dev, "crates", "2026-12-21"); user.Int64 != 7 {
		t.Fatalf("taken over: %v", user)
	}
	if _, user := seconds(t, d, dev, "hive", "2026-12-21"); user.Int64 != 8 {
		t.Fatalf("the second account's: %v", user)
	}
	// the account goes, the time stays
	if _, err := d.Exec(`DELETE FROM users WHERE id = 7`); err != nil {
		t.Fatal(err)
	}
	if s, user := seconds(t, d, dev, "crates", "2026-12-21"); s != 400 || user.Valid {
		t.Fatalf("after deleting the account: %d %v", s, user)
	}
	// and is nobody's from then on, whoever signs in on the device next
	if err := Record(ctx, d, dev, 8, []Entry{{"2026-12-21", "crates", 450}, {"2026-12-21", "bubbles", 5}}, now); err != nil {
		t.Fatal(err)
	}
	if s, user := seconds(t, d, dev, "crates", "2026-12-21"); s != 450 || user.Valid {
		t.Fatalf("a deleted account's time taken over: %d %v", s, user)
	}
	if _, user := seconds(t, d, dev, "other", "2026-12-20"); user.Valid {
		t.Fatalf("a deleted account's earlier time taken over: %v", user)
	}
	if _, user := seconds(t, d, dev, "bubbles", "2026-12-21"); user.Int64 != 8 {
		t.Fatalf("new time: %v", user)
	}
}

func TestReport(t *testing.T) {
	d := open(t)
	ctx := context.Background()
	add := func(device, game, day string, s int) {
		t.Helper()
		if _, err := d.Exec(`INSERT INTO play_time (device, game, day, seconds, updated_at) VALUES (?, ?, ?, ?, '')`, device, game, day, s); err != nil {
			t.Fatal(err)
		}
	}
	// a: first played 30 days ago, came back the next day, after a week and today
	add("device-a", "crates", "2026-11-21", 600)
	add("device-a", "crates", "2026-11-22", 600)
	add("device-a", "bubbles", "2026-11-28", 1200)
	add("device-a", "crates", "2026-12-21", 3600)
	// b: played once, 10 days ago; c: started today
	add("device-b", "hive", "2026-12-11", 120)
	add("device-c", "crates", "2026-12-21", 60)
	add("device-c", "other", "2026-12-21", 30)
	r, err := Make(ctx, d, now)
	if err != nil {
		t.Fatal(err)
	}
	o := r.Overview
	if o.Devices != 3 || o.Active1 != 2 || o.Active7 != 2 || o.Active30 != 3 || o.DevicesNew7 != 1 || o.Seconds != 6210 || o.Seconds7 != 3690 {
		t.Fatalf("overview: %+v", o)
	}
	ret := o.Retention
	if ret.D1 != (Rate{2, 1}) || ret.D7 != (Rate{2, 1}) || ret.D30 != (Rate{1, 1}) || ret.Back != (Rate{2, 1}) {
		t.Fatalf("retention: %+v", ret)
	}
	if len(r.Days) != dayCount || r.Days[dayCount-1].Day != "2026-12-21" || r.Days[dayCount-1].Active != 2 || r.Days[dayCount-1].Seconds["crates"] != 3660 || r.Days[dayCount-1].New != 1 {
		t.Fatalf("today: %+v", r.Days[dayCount-1])
	}
	var crates Game
	for _, g := range r.Games {
		if g.ID == "crates" {
			crates = g
		}
	}
	if crates.Seconds != 4860 || crates.Devices != 2 || crates.DeviceDays != 4 || crates.Retention.D1 != (Rate{1, 1}) {
		t.Fatalf("crates: %+v", crates)
	}
	if len(r.Months) != 2 || r.Months[0].Month != "2026-11" || r.Months[0].Seconds["bubbles"] != 1200 || r.Months[1].Devices != 3 {
		t.Fatalf("months: %+v", r.Months)
	}
	// the week of 2026-11-16 (Monday): device a, active again in its 2nd and 6th week
	var c Cohort
	for _, v := range r.Cohorts {
		if v.Week == "2026-11-16" {
			c = v
		}
	}
	if len(c.Weeks) != 6 || c.Weeks[0] != 1 || c.Weeks[1] != 1 || c.Weeks[2] != 0 || c.Weeks[5] != 1 {
		t.Fatalf("cohort: %+v (%+v)", c, r.Cohorts)
	}
	// the week of 2026-12-07: device b never came back, a 0 for each week since
	for _, v := range r.Cohorts {
		if v.Week == "2026-12-07" && !slices.Equal(v.Weeks, []int{1, 0, 0}) {
			t.Fatalf("a cohort nobody came back from: %+v", v)
		}
	}
	// the last 30 days per device and day: b's 2 min and c's 90 s, a's 10 min, 20 min and hour
	if want := []int{2, 1, 1, 0, 1, 0}; len(r.Sessions) != len(want) || r.Sessions[0].Count != 2 || r.Sessions[1].Count != 1 || r.Sessions[2].Count != 1 || r.Sessions[4].Count != 1 {
		t.Fatalf("sessions: %+v", r.Sessions)
	}
}

func TestKindOf(t *testing.T) {
	for collection, want := range map[string]string{"hive-campaign": "campaign", "hive-daily": "daily", "hive-holiday": "holiday",
		"hive-legacy": "legacy", "hive-legacy-daily": "legacy", "hive-legacy-holiday": "legacy", "hive-community": "community"} {
		if got := kindOf(games.Hive, collection); got != want {
			t.Errorf("%s: %s, want %s", collection, got, want)
		}
	}
}

func TestMyStats(t *testing.T) {
	d := open(t)
	d.Exec(`INSERT INTO users (id, created_at) VALUES (1, '2026-12-01T00:00:00Z')`)
	for _, day := range []string{"2026-12-10", "2026-12-11", "2026-12-12", "2026-12-15", "2026-12-20", "2026-12-21"} {
		if _, err := d.Exec(`INSERT INTO play_time (device, game, day, seconds, user_id, updated_at) VALUES ('dev-1', 'crates', ?, 600, 1, '')`, day); err != nil {
			t.Fatal(err)
		}
	}
	d.Exec(`INSERT INTO play_time (device, game, day, seconds, user_id, updated_at) VALUES ('dev-2', 'hive', '2026-12-21', 60, 1, '')`)
	d.Exec(`INSERT INTO play_time (device, game, day, seconds, updated_at) VALUES ('dev-3', 'hive', '2026-12-21', 60, '')`) // someone else
	m, err := MyStats(context.Background(), d, 1, "2026-12-21")
	if err != nil {
		t.Fatal(err)
	}
	if m.Seconds != 3660 || m.Days != 6 || m.First != "2026-12-10" || m.Streak != 2 || m.BestStreak != 3 || len(m.Recent) != 14 || m.Recent[13].Seconds != 660 {
		t.Fatalf("mine: %+v", m)
	}
	if m.Games[0].ID != "crates" || m.Games[0].Seconds != 3600 || m.Games[0].Days != 6 || m.Games[2].Seconds != 60 {
		t.Fatalf("games: %+v", m.Games)
	}
	// each game has its own days in a row and last 14 days
	for i, want := range []struct {
		id           string
		streak, best int
		today        int64
	}{{"crates", 2, 3, 600}, {"bubbles", 0, 0, 0}, {"hive", 1, 1, 60}} {
		g := m.Games[i]
		if g.ID != want.id || g.Streak != want.streak || g.BestStreak != want.best || len(g.Recent) != 14 || g.Recent[13].Day != "2026-12-21" || g.Recent[13].Seconds != want.today {
			t.Fatalf("%s: %+v", want.id, g)
		}
	}
	if slices.ContainsFunc(m.Games[1].Recent, func(d DaySeconds) bool { return d.Seconds != 0 }) {
		t.Fatalf("a game never played has days: %+v", m.Games[1].Recent)
	}
	if cur, _ := streaks([]string{"2026-12-19"}, "2026-12-21"); cur != 0 {
		t.Fatalf("an old streak counts: %d", cur)
	}
}

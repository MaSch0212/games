package db

import (
	"database/sql"
	"fmt"
	"io/fs"
	"path/filepath"
	"sort"
	"strings"
	"testing"
	"time"
)

func TestOpenRunsMigrationsOnce(t *testing.T) {
	path := filepath.Join(t.TempDir(), "sub", "games.db")
	first, err := Open(path)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := first.Exec(`INSERT INTO meta(key, value) VALUES ('a', 'b')`); err != nil {
		t.Fatal(err)
	}
	first.Close()

	second, err := Open(path)
	if err != nil {
		t.Fatal(err)
	}
	defer second.Close()
	var value string
	var version, foreignKeys int
	if err := second.QueryRow(`SELECT value FROM meta WHERE key = 'a'`).Scan(&value); err != nil || value != "b" {
		t.Fatalf("value %q, err %v", value, err)
	}
	second.QueryRow(`PRAGMA user_version`).Scan(&version)
	second.QueryRow(`PRAGMA foreign_keys`).Scan(&foreignKeys)
	if version < 1 || foreignKeys != 1 {
		t.Fatalf("user_version %d, foreign_keys %d", version, foreignKeys)
	}
}

func TestOptimalIsGivenToFlawlessResultsAtTheBestPossible(t *testing.T) {
	path := filepath.Join(t.TempDir(), "games.db")
	d, err := Open(path)
	if err != nil {
		t.Fatal(err)
	}
	// the database as 1.0.0 left it: the optimal column there, but empty
	for _, q := range []string{
		`INSERT INTO users (id, created_at) VALUES (1, 't')`,
		`INSERT INTO levels (id, collection, rows, data, layout_hash) VALUES
			('a', 'campaign', '', '{"par": 10}', 'a'), ('b', 'campaign', '', '{"par": 10}', 'b'), ('c', 'campaign', '', '{"par": 10}', 'c'),
			('d', 'campaign', '', '{"par": 10}', 'd'), ('e', 'campaign', '', '{}', 'e')`,
		`INSERT INTO progress (user_id, level_id, best, flawless, assisted, updated_at) VALUES
			(1, 'a', 10, 1, NULL, 't'), -- Flawless and at par: Optimal
			(1, 'b', 9, 1, NULL, 't'),  -- below par (the solver missed a way): Optimal
			(1, 'c', 10, 0, NULL, 't'), -- at par, but with undo: no badge
			(1, 'd', 11, 1, NULL, 't'), -- Flawless, one move over: no badge
			(1, 'e', 3, 1, NULL, 't')   -- no par known: no badge`,
		`DROP TABLE achievements`, // not there yet in 1.0.0
		`DROP TABLE achievement_counters`,
		`ALTER TABLE progress DROP COLUMN on_time`, // added in 0011
		`DROP TABLE scores`,                        // added in 0012
		`ALTER TABLE progress DROP COLUMN score`,   // added in 0013
		`DROP INDEX user_levels_user_game`,         // added in 0014
		`ALTER TABLE user_levels DROP COLUMN game`, // added in 0014
		`ALTER TABLE user_levels DROP COLUMN extra`,
		`ALTER TABLE progress DROP COLUMN seconds`, // added in 0016
		`DROP TABLE app_versions`,                  // added in 0015
		`DROP TABLE play_time`,                     // added in 0018
		`ALTER TABLE users DROP COLUMN admin`,
		`DROP TABLE my_games`, // added in 0020
		`DROP TABLE feedback`, // added in 0021
		`PRAGMA user_version = 8`,
	} {
		if _, err := d.Exec(q); err != nil {
			t.Fatal(err)
		}
	}
	d.Close()
	d, err = Open(path)
	if err != nil {
		t.Fatal(err)
	}
	defer d.Close()
	rows, err := d.Query(`SELECT level_id FROM progress WHERE optimal = 1 ORDER BY level_id`)
	if err != nil {
		t.Fatal(err)
	}
	defer rows.Close()
	var got []string
	for rows.Next() {
		var id string
		rows.Scan(&id)
		got = append(got, id)
	}
	if strings.Join(got, ",") != "a,b" {
		t.Fatalf("optimal for %v, want a,b", got)
	}
}

// openAt opens the database brought only up to schema n, as an older server left it.
func openAt(t *testing.T, path string, n int) {
	t.Helper()
	d, err := Open(path)
	if err != nil {
		t.Fatal(err)
	}
	defer d.Close()
	// a fresh database at schema n: rebuilt from the first n migrations
	if _, err := d.Exec(`PRAGMA writable_schema = 1; DELETE FROM sqlite_master; PRAGMA writable_schema = 0; VACUUM;`); err != nil {
		t.Fatal(err)
	}
	names, _ := fs.Glob(migrations, "migrations/*.sql")
	sort.Strings(names)
	for i := range n {
		script, _ := migrations.ReadFile(names[i])
		if _, err := d.Exec(string(script)); err != nil {
			t.Fatalf("%s: %v", names[i], err)
		}
	}
	if _, err := d.Exec(fmt.Sprintf(`PRAGMA user_version = %d`, n)); err != nil {
		t.Fatal(err)
	}
}

func TestTheFirstGameMovesToItsNewName(t *testing.T) {
	path := filepath.Join(t.TempDir(), "games.db")
	openAt(t, path, 16)
	d, err := sql.Open("sqlite", "file:"+path)
	if err != nil {
		t.Fatal(err)
	}
	for _, q := range []string{
		`INSERT INTO users (id, created_at) VALUES (1, 't')`,
		`INSERT INTO user_levels (id, user_id, rows, updated_at, published_at) VALUES ('a', 1, '#', 5, 'p')`, // the default game
		`INSERT INTO user_levels (id, user_id, rows, updated_at, game, extra) VALUES ('b', 1, '#', 6, 'bubbles', '{"seed":1}')`,
		`INSERT INTO achievements (user_id, achievement, tier, earned_at) VALUES (1, 'sokoban.undo', 1, 7), (1, 'bubbles.undo', 1, 8)`,
		`INSERT INTO achievement_counters (user_id, device, name, value) VALUES (1, 'd', 'sokoban.undo', 3), (1, 'd', 'global.x', 4)`,
	} {
		if _, err := d.Exec(q); err != nil {
			t.Fatal(err)
		}
	}
	d.Close()

	d, err = Open(path)
	if err != nil {
		t.Fatal(err)
	}
	defer d.Close()
	got := func(q string) string {
		t.Helper()
		rows, err := d.Query(q)
		if err != nil {
			t.Fatal(err)
		}
		defer rows.Close()
		var out []string
		for rows.Next() {
			var a, b string
			if err := rows.Scan(&a, &b); err != nil {
				t.Fatal(err)
			}
			out = append(out, a+"="+b)
		}
		return strings.Join(out, " ")
	}
	if s := got(`SELECT id, game || ' ' || extra || ' ' || COALESCE(published_at, '-') FROM user_levels ORDER BY id`); s != `a=crates {} p b=bubbles {"seed":1} -` {
		t.Fatalf("user_levels: %s", s)
	}
	if s := got(`SELECT achievement, earned_at FROM achievements ORDER BY achievement`); s != "bubbles.undo=8 crates.undo=7" {
		t.Fatalf("achievements: %s", s)
	}
	if s := got(`SELECT name, value FROM achievement_counters ORDER BY name`); s != "crates.undo=3 global.x=4" {
		t.Fatalf("counters: %s", s)
	}
	if _, err := d.Exec(`INSERT INTO user_levels (id, user_id, rows, updated_at) VALUES ('c', 1, '#', 9)`); err != nil {
		t.Fatal(err)
	}
	if s := got(`SELECT id, game FROM user_levels WHERE id = 'c'`); s != "c=crates" {
		t.Fatalf("the default game: %s", s)
	}
}

func TestADatabaseIsBackedUpBeforeItIsMigrated(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, "games.db")
	defer func(n func() time.Time) { now = n }(now)
	now = func() time.Time { return time.Date(2026, 12, 20, 22, 30, 0, 0, time.UTC) }

	d, err := Open(path) // a new database: nothing to keep
	if err != nil {
		t.Fatal(err)
	}
	d.Close()
	if backups, _ := filepath.Glob(path + ".*.bak"); len(backups) != 0 {
		t.Fatalf("a new database was backed up: %v", backups)
	}

	openAt(t, path, 16)
	d, _ = sql.Open("sqlite", "file:"+path)
	if _, err := d.Exec(`INSERT INTO meta (key, value) VALUES ('kept', 'yes')`); err != nil {
		t.Fatal(err)
	}
	d.Close()
	d, err = Open(path)
	if err != nil {
		t.Fatal(err)
	}
	d.Close()
	backup := path + ".v16-20261220T223000Z.bak"
	b, err := sql.Open("sqlite", "file:"+backup)
	if err != nil {
		t.Fatal(err)
	}
	defer b.Close()
	var version int
	var kept string
	b.QueryRow(`PRAGMA user_version`).Scan(&version)
	if err := b.QueryRow(`SELECT value FROM meta WHERE key = 'kept'`).Scan(&kept); err != nil || kept != "yes" || version != 16 {
		t.Fatalf("backup: schema %d, kept %q, %v", version, kept, err)
	}

	d, err = Open(path) // up to date: no new backup
	if err != nil {
		t.Fatal(err)
	}
	d.Close()
	if backups, _ := filepath.Glob(path + ".*.bak"); len(backups) != 1 {
		t.Fatalf("backups: %v", backups)
	}
}

func TestMarblesLevelsWithADoublerAreMadeAnewUnlessSomebodyHasAResult(t *testing.T) {
	path := filepath.Join(t.TempDir(), "games.db")
	d, err := Open(path)
	if err != nil {
		t.Fatal(err)
	}
	for _, q := range []string{
		`INSERT INTO users (id, created_at) VALUES (1, 't')`,
		`INSERT INTO levels (id, collection, rows, data, layout_hash) VALUES
			('daily', 'marbles-daily', '12' || char(10) || '==', '{}', 'a'), ('holiday', 'marbles-holiday', '1.' || char(10) || '==', '{}', 'b'),
			('played', 'marbles-holiday', '12' || char(10) || '==', '{}', 'c'), ('plain', 'marbles-daily', '12', '{}', 'd'),
			('campaign', 'marbles-campaign', '==', '{}', 'e'), ('other', 'daily', '==', '{}', 'f')`,
		`INSERT INTO progress (user_id, level_id, best, flawless, updated_at) VALUES (1, 'played', 6, 0, 't')`,
		`PRAGMA user_version = 21`,
	} {
		if _, err := d.Exec(q); err != nil {
			t.Fatalf("%s: %v", q, err)
		}
	}
	d.Close()
	if d, err = Open(path); err != nil {
		t.Fatal(err)
	}
	defer d.Close()
	var left string
	if err := d.QueryRow(`SELECT group_concat(id, ' ') FROM (SELECT id FROM levels ORDER BY id)`).Scan(&left); err != nil || left != "campaign other plain played" {
		t.Fatalf("left: %s %v", left, err)
	}
}

package db

import (
	"path/filepath"
	"strings"
	"testing"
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

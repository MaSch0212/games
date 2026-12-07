package db

import (
	"path/filepath"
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

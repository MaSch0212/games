// Package db opens the SQLite database and brings its schema up to date.
package db

import (
	"database/sql"
	"embed"
	"fmt"
	"io/fs"
	"log"
	"os"
	"path/filepath"
	"sort"
	"time"

	_ "modernc.org/sqlite"
)

// Numbered files, applied in order and once each: the number is kept in PRAGMA user_version. Never edit a released
// migration; add the next number.
//
//go:embed migrations/*.sql
var migrations embed.FS

// Open creates the database file (and its folder) if needed and applies the pending migrations.
func Open(path string) (*sql.DB, error) {
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		return nil, err
	}
	dsn := "file:" + filepath.ToSlash(path) +
		"?_pragma=foreign_keys(1)&_pragma=busy_timeout(5000)&_pragma=journal_mode(WAL)&_pragma=synchronous(NORMAL)"
	d, err := sql.Open("sqlite", dsn)
	if err != nil {
		return nil, err
	}
	// SQLite allows one writer at a time; a single connection avoids "database is locked" under load.
	d.SetMaxOpenConns(1)
	if err := migrate(d, path); err != nil {
		d.Close()
		return nil, err
	}
	return d, nil
}

// now is the clock the backups are named by (tests replace it).
var now = time.Now

// Backup copies the database, consistent and compacted, to a new file next to it: <file>.v<schema>-<UTC time>.bak. A
// backup is restored by stopping the server and putting it in place of the database file (removing its -wal and -shm
// files). It returns the backup's path.
func Backup(d *sql.DB, path string, schema int) (string, error) {
	to := fmt.Sprintf("%s.v%d-%s.bak", path, schema, now().UTC().Format("20060102T150405Z"))
	if _, err := os.Stat(to); err == nil {
		return "", fmt.Errorf("backup %s exists already", to)
	}
	if _, err := d.Exec(`VACUUM INTO ?`, to); err != nil {
		return "", fmt.Errorf("backup before migrating: %w", err)
	}
	return to, nil
}

func migrate(d *sql.DB, path string) error {
	names, err := fs.Glob(migrations, "migrations/*.sql")
	if err != nil {
		return err
	}
	sort.Strings(names)
	var applied int
	if err := d.QueryRow(`PRAGMA user_version`).Scan(&applied); err != nil {
		return err
	}
	if applied > len(names) {
		return fmt.Errorf("database schema %d is newer than this server (%d): do not downgrade the image", applied, len(names))
	}
	// Before changing a database that has data, a copy of it as it was: a migration that goes wrong (or a release
	// that must be undone, as an older server refuses the newer schema) can be undone by putting it back. A new
	// database (schema 0) has nothing to keep. If the copy fails, nothing is migrated.
	if applied > 0 && applied < len(names) {
		to, err := Backup(d, path, applied)
		if err != nil {
			return err
		}
		log.Printf("database backed up to %s before migrating from schema %d to %d", to, applied, len(names))
	}
	for i := applied; i < len(names); i++ {
		script, err := migrations.ReadFile(names[i])
		if err != nil {
			return err
		}
		tx, err := d.Begin()
		if err != nil {
			return err
		}
		if _, err := tx.Exec(string(script) + fmt.Sprintf(";\nPRAGMA user_version = %d;", i+1)); err != nil {
			tx.Rollback()
			return fmt.Errorf("migration %s: %w", names[i], err)
		}
		if err := tx.Commit(); err != nil {
			return err
		}
	}
	return nil
}

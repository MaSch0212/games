// Package versions keeps the app's versions this server has run and when each first started: the release date of a
// version on this server. The app's What's new dates an announcement by the first version after the one it was
// written for (web/src/shared/news.ts).
package versions

import (
	"context"
	"database/sql"
	"time"
)

// Current is the version this server runs ("" when it was built without one); main sets it at the start. The home page
// shows it on the release notes button, so players see which version their host runs.
var Current string

// Version is one version and the moment it first started, in UTC.
type Version struct {
	Version      string `json:"version"`
	FirstStarted string `json:"firstStarted"`
}

// Record notes that version starts now, unless it has started before (the first start stays). An empty version (a
// build without one, as in tests) is not recorded.
func Record(ctx context.Context, d *sql.DB, version string, now time.Time) error {
	if version == "" {
		return nil
	}
	_, err := d.ExecContext(ctx, `INSERT OR IGNORE INTO app_versions (version, first_started) VALUES (?, ?)`,
		version, now.UTC().Format(time.RFC3339))
	return err
}

// List gives every recorded version, the earliest first.
func List(ctx context.Context, d *sql.DB) ([]Version, error) {
	rows, err := d.QueryContext(ctx, `SELECT version, first_started FROM app_versions ORDER BY first_started, version`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	list := []Version{}
	for rows.Next() {
		var v Version
		if err := rows.Scan(&v.Version, &v.FirstStarted); err != nil {
			return nil, err
		}
		list = append(list, v)
	}
	return list, rows.Err()
}

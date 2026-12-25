package daily

// Jewels' daily challenges (ids "jdaily-YYYY-MM-DD") and holiday levels ("jholiday-<holiday>-<year>-<n>"), see
// casual.go: made by web/src/jewels/core/server.js, bundled into jewels.js.

import (
	"context"
	"database/sql"
	"encoding/json"
	"time"

	"github.com/MaSch0212/games/server/internal/games"
)

var jewels = casual{game: games.Jewels, prefix: "j", dayFunc: "generateJewelsDaily", holiFunc: "generateJewelsHoliday",
	fits: func(l casualLevel) bool { return l.Craft >= 0 && l.Moves >= 1 && len(l.Solution) <= l.Moves }}

// ReleasedJewels lists the Jewels challenges served at the time now, newest first.
func ReleasedJewels(ctx context.Context, d *sql.DB, now time.Time) ([]json.RawMessage, error) {
	return released(ctx, d, games.Jewels.Daily, now)
}

// ReleasedJewelsHolidays lists the Jewels holiday levels served at the time now, as ReleasedHolidays.
func ReleasedJewelsHolidays(ctx context.Context, d *sql.DB, now time.Time) ([]json.RawMessage, error) {
	return releasedHolidays(ctx, d, games.Jewels.Holiday, now)
}

// RunJewels keeps Jewels' challenges and holiday levels generated ahead, until ctx ends (casual.run).
func RunJewels(ctx context.Context, d *sql.DB) { jewels.run(ctx, d) }

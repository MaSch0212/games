package daily

// Bubbles' daily challenges (ids "bdaily-YYYY-MM-DD") and holiday levels ("bholiday-<holiday>-<year>-<n>"), see
// casual.go: made by web/src/bubbles/core/server.js, bundled into bubbles.js.
//
// A level searches within a time budget (30 s for Medium up to 90 s for Master), so the week ahead takes a few minutes.

import (
	"context"
	"database/sql"
	"encoding/json"
	"time"

	"github.com/MaSch0212/games/server/internal/games"
)

var bubbles = casual{game: games.Bubbles, prefix: "b", dayFunc: "generateBubblesDaily", holiFunc: "generateBubblesHoliday",
	fits: func(l casualLevel) bool { return l.Par >= 1 && l.Shots >= l.Par }}

// ReleasedBubbles lists the Bubbles challenges served at the time now, newest first.
func ReleasedBubbles(ctx context.Context, d *sql.DB, now time.Time) ([]json.RawMessage, error) {
	return released(ctx, d, games.Bubbles.Daily, now)
}

// ReleasedBubblesHolidays lists the Bubbles holiday levels served at the time now, as ReleasedHolidays.
func ReleasedBubblesHolidays(ctx context.Context, d *sql.DB, now time.Time) ([]json.RawMessage, error) {
	return releasedHolidays(ctx, d, games.Bubbles.Holiday, now)
}

// RunBubbles keeps Bubbles' challenges and holiday levels generated ahead, until ctx ends (casual.run).
func RunBubbles(ctx context.Context, d *sql.DB) { bubbles.run(ctx, d) }

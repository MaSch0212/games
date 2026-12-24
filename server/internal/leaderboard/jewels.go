package leaderboard

import (
	"context"
	"database/sql"

	"github.com/MaSch0212/games/server/internal/games"
)

func jewels(ctx context.Context, d *sql.DB) (map[int64]Stats, int, error) {
	return casualStats(ctx, d, games.Jewels)
}

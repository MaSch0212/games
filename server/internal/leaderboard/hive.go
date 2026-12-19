package leaderboard

import (
	"context"
	"database/sql"
	"encoding/json"
	"math"

	"github.com/MaSch0212/games/server/internal/daily"
	"github.com/MaSch0212/games/server/internal/games"
)

// Hive points per level, as Sokoban's (the two games are about as hard): 12 per tier for solving it (half when only
// solved with a tip), 6 per star and 12 for each badge, Flawless (no mistake) and Swift (no mistake within the par
// time). The campaign and the holiday levels count and, at half the points, the daily challenges.
const (
	hivePerTier  = 12
	hivePerStar  = 6
	hivePerBadge = 12
)

// hiveStars is the app's rule (web/src/hive/state/save.ts starsFor): three stars up to the level's second line of
// mistakes, two up to its first, else one.
func hiveStars(mistakes int, lines []int) int {
	switch {
	case len(lines) < 2:
		if mistakes == 0 {
			return 3
		}
		return 1
	case mistakes <= lines[1]:
		return 3
	case mistakes <= lines[0]:
		return 2
	default:
		return 1
	}
}

func hive(ctx context.Context, d *sql.DB) (map[int64]Stats, int, error) {
	g := games.Hive
	today := daily.Today(now())
	var levels int
	if err := d.QueryRowContext(ctx, `SELECT COUNT(*) FROM levels l WHERE `+countedIn(g), today, today).Scan(&levels); err != nil {
		return nil, 0, err
	}
	rows, err := d.QueryContext(ctx, `
		SELECT p.user_id, p.best, p.assisted, p.flawless, p.optimal, l.data, l.collection = ?
		FROM progress p
		JOIN users u ON u.id = p.user_id AND u.username IS NOT NULL
		JOIN levels l ON l.id = p.level_id AND `+countedIn(g), g.Daily, today, today)
	if err != nil {
		return nil, 0, err
	}
	defer rows.Close()
	all := map[int64]Stats{}
	for rows.Next() {
		var user int64
		var best, assisted sql.NullInt64
		var flawless, swift, isDaily bool
		var data string
		if err := rows.Scan(&user, &best, &assisted, &flawless, &swift, &data, &isDaily); err != nil {
			return nil, 0, err
		}
		mistakes := best
		if !mistakes.Valid {
			mistakes = assisted
		}
		if !mistakes.Valid {
			continue
		}
		var l struct {
			Tier  int   `json:"tier"`
			Stars []int `json:"stars"`
		}
		if err := json.Unmarshal([]byte(data), &l); err != nil {
			continue
		}
		tier := min(max(l.Tier, 1), 5)
		s := Stats{Solved: 1, Stars: hiveStars(int(mistakes.Int64), l.Stars)}
		s.Score = tier*hivePerTier + s.Stars*hivePerStar
		if !best.Valid {
			s.Score -= tier * hivePerTier / 2
		}
		for _, badge := range []bool{flawless, swift} {
			if best.Valid && badge {
				s.Badges++
				s.Score += hivePerBadge
			}
		}
		if isDaily {
			s.Score = int(math.Round(float64(s.Score) * dailyShare))
		}
		sum := all[user]
		sum.add(s)
		all[user] = sum
	}
	return all, levels, rows.Err()
}

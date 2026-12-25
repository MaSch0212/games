package leaderboard

import (
	"context"
	"database/sql"
	"encoding/json"
	"math"

	"github.com/MaSch0212/games/server/internal/daily"
	"github.com/MaSch0212/games/server/internal/games"
)

// Bubbles' and Jewels' points per level, counted like Crates' (tier, stars, the Flawless and Optimal badges; the
// campaign, the holiday levels and at half the points the daily challenges) but lower: these are the casual games, and
// a Crates level takes far more to solve.
const (
	casualPerTier  = 4
	casualPerStar  = 2
	casualPerBadge = 4
)

// scoredStars is the rule of the scored games (starLimits in web/src/bubbles/core/engine.js, starsFor in
// web/src/jewels/core/engine.js): the level's three star lines, or a Bubbles level's older two (one
// star at half the first), else 30, 50 and 80 % of the best score known. A win has at least one star.
func scoredStars(score int, lines []float64, best float64) int {
	round := func(x float64) float64 { return math.Floor(x + 0.5) }
	var one, two, three float64
	switch {
	case len(lines) >= 3:
		one, two, three = lines[0], lines[1], lines[2]
	case len(lines) == 2:
		one, two, three = round(lines[0]*0.5), lines[0], lines[1]
	default:
		one, two, three = round(best*0.3), round(best*0.5), round(best*0.8)
	}
	s := float64(score)
	switch {
	case s >= three:
		return 3
	case s >= two:
		return 2
	case s >= one:
		return 1
	default:
		return 1 // below the line only by a change of the lines since: still a win
	}
}

// countedIn is the SQL condition for the levels that count on a game's board, on levels l: the campaign, and the daily
// challenges and holiday levels released so far (both parameters: daily.Today).
func countedIn(g games.Game) string {
	return `l.active = 1 AND (l.collection = '` + g.Campaign + `' OR (l.collection = '` + g.Daily + `' AND json_extract(l.data, '$.date') <= ?)
	OR (l.collection = '` + g.Holiday + `' AND json_extract(l.data, '$.day') <= ?))`
}

func bubbles(ctx context.Context, d *sql.DB) (map[int64]Stats, int, error) {
	return casualStats(ctx, d, games.Bubbles)
}

// casualStats adds up every ranked player's stats in a scored game, and tells how many levels it has.
func casualStats(ctx context.Context, d *sql.DB, g games.Game) (map[int64]Stats, int, error) {
	today := daily.Today(now())
	var levels int
	if err := d.QueryRowContext(ctx, `SELECT COUNT(*) FROM levels l WHERE `+countedIn(g), today, today).Scan(&levels); err != nil {
		return nil, 0, err
	}
	rows, err := d.QueryContext(ctx, `
		SELECT p.user_id, p.score, p.flawless, p.optimal, l.data, l.collection = ?
		FROM progress p
		JOIN users u ON u.id = p.user_id AND u.username IS NOT NULL
		JOIN levels l ON l.id = p.level_id AND `+countedIn(g)+`
		WHERE p.score IS NOT NULL`, g.Daily, today, today)
	if err != nil {
		return nil, 0, err
	}
	defer rows.Close()
	all := map[int64]Stats{}
	for rows.Next() {
		var user int64
		var score int
		var flawless, optimal, isDaily bool
		var data string
		if err := rows.Scan(&user, &score, &flawless, &optimal, &data, &isDaily); err != nil {
			return nil, 0, err
		}
		var l struct {
			Tier  int       `json:"tier"`
			Stars []float64 `json:"stars"`
			Best  float64   `json:"points"`
		}
		if err := json.Unmarshal([]byte(data), &l); err != nil {
			continue
		}
		tier := min(max(l.Tier, 1), 5)
		s := Stats{Solved: 1, Stars: scoredStars(score, l.Stars, l.Best)}
		s.Score = tier*casualPerTier + s.Stars*casualPerStar
		for _, badge := range []bool{flawless, optimal} {
			if badge {
				s.Badges++
				s.Score += casualPerBadge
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

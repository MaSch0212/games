// Package devseed fills a local development database (server -dev) with test players, so the leaderboards have
// something to show: players with a username, their progress in the campaigns, daily challenges and holiday levels
// of every game, in Hive's Legacy levels, and scores in the score-based modes; and with daily and holiday
// levels of Hive's first make, which the server then moves to Legacy (oldHiveLevels), and achievements. Never used
// outside -dev.
//
// It runs at every start and only adds what is missing: the players once, then results for the levels and days that
// came since (each drawn from the player and the level, so a start never changes what is there).
package devseed

import (
	"context"
	"database/sql"
	"encoding/json"
	"fmt"
	"hash/fnv"
	"math"
	"math/rand/v2"
	"strings"
	"time"

	"github.com/MaSch0212/games/server/internal/achievements"
	"github.com/MaSch0212/games/server/internal/catalog"
)

// Provider marks the test players' sign-in accounts. Nobody can sign in with it.
const Provider = "devseed"

// Players: their usernames, and how much and how well each one plays (0 to 1).
var Players = []struct {
	Name        string
	Keen, Skill float64
}{
	{"BoxBaron", 1, 0.95}, {"Pushkin", 0.95, 0.9}, {"CrateExpectations", 0.9, 0.85}, {"CrateDiem", 0.85, 0.8},
	{"Lumi", 0.8, 0.9}, {"Wanderwal", 0.75, 0.6}, {"KistenKönig", 0.7, 0.75}, {"Pebble", 0.65, 0.5},
	{"Moira", 0.6, 0.7}, {"TheMover", 0.55, 0.4}, {"Quill", 0.5, 0.85}, {"Bubblegum", 0.45, 0.55},
	{"Jo", 0.4, 0.3}, {"Fennek", 0.35, 0.65}, {"NightOwl", 0.3, 0.5}, {"Ada", 0.25, 0.95},
	{"Tobi", 0.2, 0.35}, {"PuzzlePaula", 0.15, 0.6}, {"Rook", 0.1, 0.45}, {"Newbie42", 0.04, 0.2},
	// the same score as another player, to show a shared rank
	{"Twin", 0.4, 0.3},
}

// draw is a random source fixed by the player and what is drawn for.
func draw(name, what string) *rand.Rand {
	h := fnv.New64a()
	fmt.Fprintf(h, "%s|%s", name, what)
	s := h.Sum64()
	return rand.New(rand.NewPCG(s, s^0x9e3779b97f4a7c15))
}

// oldHiveLevels gives a development database what a released one has: daily challenges and holiday levels of Hive's
// first make (ids "hdaily-…" and "hholiday-…", in 'hive-daily' and 'hive-holiday'). The server moves them to Legacy
// as it starts (daily.MoveHiveLegacy), so Challenges, Legacy has all three parts to show and the move itself is seen
// at work. They are the two weeks up to today, last Halloween's levels and, from December on, this year's Advent
// calendar, whose doors still to come are never served. Their combs are levels of the legacy campaign.
// Added once: not to a database that has such levels, or Legacy ones the server made, already.
func oldHiveLevels(ctx context.Context, d *sql.DB, now time.Time) error {
	var have int
	if err := d.QueryRowContext(ctx, `SELECT COUNT(*) FROM levels WHERE collection IN ('hive-legacy-daily', 'hive-legacy-holiday')
			OR id LIKE 'hdaily-%' OR id LIKE 'hholiday-%'`).Scan(&have); err != nil || have > 0 {
		return err
	}
	rows, err := d.QueryContext(ctx, `SELECT data FROM levels WHERE collection = 'hive-legacy' ORDER BY position`)
	if err != nil {
		return err
	}
	var combs []string
	for rows.Next() {
		var data string
		if err := rows.Scan(&data); err != nil {
			rows.Close()
			return err
		}
		combs = append(combs, data)
	}
	rows.Close()
	if err := rows.Err(); err != nil || len(combs) == 0 {
		return err
	}
	tx, err := d.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	// one level: the comb at `at` in the legacy campaign, under another id and with the fields of its kind
	put := func(id, collection, set string, position int64, at int, fields map[string]any) error {
		var l map[string]any
		if err := json.Unmarshal([]byte(combs[at%len(combs)]), &l); err != nil {
			return err
		}
		l["id"] = id
		for k, v := range fields {
			l[k] = v
		}
		raw, err := json.Marshal(l)
		if err != nil {
			return err
		}
		var comb []string
		for _, r := range l["rows"].([]any) {
			comb = append(comb, r.(string))
		}
		_, err = tx.ExecContext(ctx, `INSERT INTO levels (id, collection, set_key, position, rows, data, layout_hash, active) VALUES (?, ?, ?, ?, ?, ?, ?, 1)`,
			id, collection, set, position, strings.Join(comb, "\n"), string(raw), catalog.LayoutHash(comb, catalog.HiveHashParts("", nil)...))
		return err
	}
	day := func(t time.Time) string { return t.Format(time.DateOnly) }
	for i := 13; i >= 0; i-- {
		t := now.AddDate(0, 0, -i)
		monday := t.AddDate(0, 0, -(int(t.Weekday())+6)%7)
		if err := put("hdaily-"+day(t), "hive-daily", day(monday), t.Unix()/86400, 25+47*i, map[string]any{"date": day(t), "theme": "hexagons"}); err != nil {
			return err
		}
	}
	holiday := func(name string, year, levels int, from, to time.Time, opens func(n int) time.Time) error {
		for n := 1; n <= levels; n++ {
			id := fmt.Sprintf("hholiday-%s-%d-%d", name, year, n)
			fields := map[string]any{"holiday": name, "year": year, "n": n, "from": day(from), "to": day(to), "day": day(opens(n))}
			if err := put(id, "hive-holiday", fmt.Sprintf("%s-%d", name, year), from.Unix()/86400*100+int64(n), 60+29*n+year, fields); err != nil {
				return err
			}
		}
		return nil
	}
	date := func(year int, month time.Month, d int) time.Time {
		return time.Date(year, month, d, 0, 0, 0, 0, time.UTC)
	}
	year := now.Year()
	if now.Before(date(year, time.October, 20)) {
		year-- // this year's Halloween is still to come
	}
	if err := holiday("halloween", year, 24, date(year, time.October, 20), date(year, time.November, 2), func(int) time.Time { return date(year, time.October, 20) }); err != nil {
		return err
	}
	if now.Month() == time.December {
		y := now.Year()
		if err := holiday("christmas", y, 24, date(y, time.December, 1), date(y, time.December, 26), func(n int) time.Time { return date(y, time.December, n) }); err != nil {
			return err
		}
	}
	return tx.Commit()
}

// Seed adds what is missing and tells how many players it added.
func Seed(ctx context.Context, d *sql.DB) (int, error) {
	now := time.Now().UTC()
	stamp := now.Format(time.RFC3339)
	today := now.Format(time.DateOnly)
	if err := oldHiveLevels(ctx, d, now); err != nil {
		return 0, fmt.Errorf("dev levels of Hive's first make: %w", err)
	}
	added := 0
	users := make([]int64, len(Players))
	for i, p := range Players {
		err := d.QueryRowContext(ctx, `SELECT user_id FROM identities WHERE provider = ? AND subject = ?`, Provider, p.Name).Scan(&users[i])
		if err == sql.ErrNoRows {
			if users[i], err = addPlayer(ctx, d, p.Name, stamp); err == nil {
				added++
			}
		}
		if err != nil {
			return 0, fmt.Errorf("dev players: %w", err)
		}
	}

	type level struct {
		id, collection, day string
		par, position       int
		points              float64 // Bubbles: the best score known; Jewels: a fifth above the line for three stars
		twoStars            int     // Hive: the most mistakes for two stars
	}
	rows, err := d.QueryContext(ctx, `SELECT id, collection, COALESCE(json_extract(data, '$.par'), 0), position,
			COALESCE(json_extract(data, '$.date'), json_extract(data, '$.day'), ''), COALESCE(json_extract(data, '$.points'), json_extract(data, '$.stars[2]') * 1.2, 0),
			COALESCE(json_extract(data, '$.stars[0]'), 0)
		FROM levels WHERE active = 1 AND collection IN ('campaign', 'daily', 'holiday', 'bubbles-campaign', 'bubbles-daily', 'bubbles-holiday',
			'hive-campaign', 'hive-daily', 'hive-holiday', 'hive-legacy', 'hive-legacy-daily', 'hive-legacy-holiday',
			'jewels-campaign', 'jewels-daily', 'jewels-holiday', 'escape-campaign', 'escape-daily', 'escape-holiday',
			'marbles-campaign', 'marbles-daily', 'marbles-holiday')
		ORDER BY collection, position`)
	if err != nil {
		return 0, err
	}
	var levels []level
	campaign := map[string]int{} // levels per campaign
	for rows.Next() {
		var l level
		var stars float64
		if err := rows.Scan(&l.id, &l.collection, &l.par, &l.position, &l.day, &l.points, &stars); err != nil {
			rows.Close()
			return 0, err
		}
		l.twoStars = int(stars)
		if l.collection == "campaign" || strings.HasSuffix(l.collection, "-campaign") || l.collection == "hive-legacy" {
			l.position = campaign[l.collection] // the order, counted from 0
			campaign[l.collection]++
		}
		if l.day <= today {
			levels = append(levels, l)
		}
	}
	rows.Close()
	if err := rows.Err(); err != nil {
		return 0, err
	}

	tx, err := d.BeginTx(ctx, nil)
	if err != nil {
		return 0, err
	}
	defer tx.Rollback()
	for i, p := range Players {
		name := p.Name
		if name == "Twin" {
			name = "Jo" // plays exactly like Jo
		}
		for _, l := range levels {
			r := draw(name, l.id)
			switch l.collection {
			case "campaign", "bubbles-campaign", "hive-campaign", "hive-legacy", "jewels-campaign", "escape-campaign", "marbles-campaign":
				if l.position >= int(p.Keen*p.Keen*float64(campaign[l.collection])) { // how far into the campaign
					continue
				}
			default: // daily and holiday levels: the keen ones play more of them
				if r.Float64() > p.Keen {
					continue
				}
			}
			if strings.HasPrefix(l.collection, "bubbles-") || strings.HasPrefix(l.collection, "jewels-") {
				// points: the better the player, the closer to the best known
				share := min(1, 0.45+0.5*p.Skill+0.15*r.Float64())
				score := max(1, int(share*max(l.points, 1000)))
				flawless := share > 0.85 && r.Float64() < 0.4+0.6*p.Skill
				onTime := strings.HasSuffix(l.collection, "-daily") && r.Float64() < 0.7
				if _, err := tx.ExecContext(ctx, `INSERT OR IGNORE INTO progress (user_id, level_id, score, flawless, optimal, on_time, updated_at)
					VALUES (?, ?, ?, ?, ?, ?, ?)`, users[i], l.id, score, flawless, flawless && r.Float64() < 0.5, onTime, stamp); err != nil {
					return 0, err
				}
				continue
			}
			if strings.HasPrefix(l.collection, "hive-") {
				// mistakes: the better the player, the fewer; a quick one within par
				mistakes := int(r.ExpFloat64() * (1.1 - p.Skill) * float64(max(l.twoStars, 1)))
				var best, assisted any = mistakes, nil
				if r.Float64() < 0.15*(1-p.Skill) {
					best, assisted = nil, mistakes // solved only with a tip
				}
				seconds := int(float64(max(l.par, 30)) * (1.6 - p.Skill + 0.4*r.Float64()))
				flawless := best != nil && mistakes == 0
				swift := flawless && seconds <= l.par
				onTime := (l.collection == "hive-daily" || l.collection == "hive-legacy-daily") && r.Float64() < 0.7
				var secs any = seconds
				if best == nil {
					secs = nil
				}
				if _, err := tx.ExecContext(ctx, `INSERT OR IGNORE INTO progress (user_id, level_id, best, assisted, flawless, optimal, on_time, seconds, updated_at)
					VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`, users[i], l.id, best, assisted, flawless, swift, onTime, secs, stamp); err != nil {
					return 0, err
				}
				continue
			}
			// moves over par: the better the player, the closer
			extra := int(r.ExpFloat64() * (1.2 - p.Skill) * float64(max(l.par, 4)) * 0.35)
			near := max(1, l.par/5) // how far above par three stars reach
			if strings.HasPrefix(l.collection, "marbles-") {
				extra, near = (extra+1)/3*3, 3 // marbles lie on the belt in threes
			}
			moves := l.par + extra
			var best, assisted any = moves, nil
			if r.Float64() < 0.15*(1-p.Skill) {
				best, assisted = nil, moves // solved only with a tip
			}
			flawless := best != nil && extra <= near && r.Float64() < 0.4+0.6*p.Skill
			optimal := flawless && extra == 0
			onTime := (l.collection == "daily" || l.collection == "escape-daily" || l.collection == "marbles-daily") && r.Float64() < 0.7
			if _, err := tx.ExecContext(ctx, `INSERT OR IGNORE INTO progress (user_id, level_id, best, assisted, flawless, optimal, on_time, updated_at)
				VALUES (?, ?, ?, ?, ?, ?, ?, ?)`, users[i], l.id, best, assisted, flawless, optimal, onTime, stamp); err != nil {
				return 0, err
			}
		}
		// Bubbles' and Jewels' modes: Zen points and the best runs, on most of the last 30 days
		for back := 0; back < 30; back++ {
			day := now.AddDate(0, 0, -back).Format(time.DateOnly)
			r := draw(name, "scores "+day)
			if r.Float64() > p.Keen {
				continue
			}
			zen := int64((0.3 + p.Skill) * (2000 + r.Float64()*18000))
			rush := int64((20 + p.Skill*200 + r.Float64()*60) * 1000)
			for _, s := range []struct {
				game, mode string
				value      int64
			}{{"bubbles", "zen", zen}, {"bubbles", "rush", rush}, {"jewels", "classic", zen * 2}, {"jewels", "zen", zen}, {"jewels", "rush", zen / 2}, {"jewels", "whirl", zen}, {"jewels", "lanterns", zen}, {"jewels", "dig", zen}} {
				if _, err := tx.ExecContext(ctx, `INSERT OR IGNORE INTO scores (user_id, game, mode, day, value, updated_at) VALUES (?, ?, ?, ?, ?, ?)`,
					users[i], s.game, s.mode, day, s.value, day+"T12:00:00.000Z"); err != nil {
					return 0, err
				}
			}
		}
		// achievements: the keen ones have more of them, the good ones the higher medals
		for id, medals := range achievements.Current {
			r := draw(name, "achievement "+id)
			if r.Float64() > 0.1+0.8*p.Keen {
				continue
			}
			tiers := 1 + int(r.Float64()*(0.4+p.Skill)*float64(len(medals)))
			for tier := 1; tier <= min(tiers, len(medals)); tier++ {
				at := now.Add(-time.Duration(r.IntN(100*24)) * time.Hour).UnixMilli()
				if _, err := tx.ExecContext(ctx, `INSERT OR IGNORE INTO achievements (user_id, achievement, tier, earned_at) VALUES (?, ?, ?, ?)`,
					users[i], id, tier, at); err != nil {
					return 0, err
				}
			}
		}
	}
	if err := seedPlayTime(ctx, tx, users, now); err != nil {
		return 0, err
	}
	return added, tx.Commit()
}

// seedPlayTime: time played over the last 120 days, by the test players (signed in) and by devices that never signed
// in, coming and going as real players do, so the statistics page has something to show.
func seedPlayTime(ctx context.Context, tx *sql.Tx, users []int64, now time.Time) error {
	const span = 120
	type device struct {
		id    string
		user  any
		start int     // days ago it first played
		keen  float64 // how likely it plays on a day, falling as it loses interest
		fade  float64
	}
	var devices []device
	for i, p := range Players {
		r := draw(p.Name, "device")
		devices = append(devices, device{id: "devseed-" + p.Name, user: users[i], start: span - 1 - int(r.Float64()*40*(1-p.Keen)), keen: 0.3 + 0.6*p.Keen, fade: 0.002})
	}
	for n := range 160 {
		r := draw(fmt.Sprint(n), "anonymous device")
		devices = append(devices, device{id: fmt.Sprintf("devseed-anon-%d", n), start: int(r.Float64() * span), keen: 0.15 + 0.6*r.Float64()*r.Float64(), fade: 0.02 + 0.1*r.Float64()})
	}
	gamesBy := []string{"crates", "bubbles", "hive", "jewels", "escape", "marbles"}
	for _, dv := range devices {
		r := draw(dv.id, "play time")
		likes := []float64{r.Float64() + 0.6, r.Float64() + 0.2, r.Float64(), r.Float64(), r.Float64(), r.Float64()} // one per game, Crates first
		for back := dv.start; back >= 0; back-- {
			day := now.AddDate(0, 0, -back).Format(time.DateOnly)
			age := float64(dv.start - back)
			if back != dv.start && r.Float64() > dv.keen*math.Exp(-dv.fade*age) {
				continue
			}
			for g, game := range gamesBy {
				if r.Float64() > likes[g]/1.6 {
					continue
				}
				seconds := 60 + int(r.ExpFloat64()*900*likes[g])
				if _, err := tx.ExecContext(ctx, `INSERT OR IGNORE INTO play_time (device, game, day, seconds, user_id, updated_at) VALUES (?, ?, ?, ?, ?, ?)`,
					dv.id, game, day, seconds, dv.user, day+"T12:00:00Z"); err != nil {
					return err
				}
			}
			if _, err := tx.ExecContext(ctx, `INSERT OR IGNORE INTO play_time (device, game, day, seconds, user_id, updated_at) VALUES (?, 'other', ?, ?, ?, ?)`,
				dv.id, day, 20+r.IntN(200), dv.user, day+"T12:00:00Z"); err != nil {
				return err
			}
		}
	}
	return nil
}

func addPlayer(ctx context.Context, d *sql.DB, name, stamp string) (int64, error) {
	tx, err := d.BeginTx(ctx, nil)
	if err != nil {
		return 0, err
	}
	defer tx.Rollback()
	res, err := tx.ExecContext(ctx, `INSERT INTO users (created_at, username, username_key) VALUES (?, ?, ?)`, stamp, name, usernameKey(name))
	if err != nil {
		return 0, err
	}
	user, err := res.LastInsertId()
	if err != nil {
		return 0, err
	}
	if _, err := tx.ExecContext(ctx, `INSERT INTO identities (provider, subject, user_id, name, created_at) VALUES (?, ?, ?, ?, ?)`,
		Provider, name, user, name, stamp); err != nil {
		return 0, err
	}
	return user, tx.Commit()
}

// usernameKey folds a name as accounts does: no two players share a name in another case.
func usernameKey(s string) string { return strings.ToLower(strings.ToUpper(s)) }

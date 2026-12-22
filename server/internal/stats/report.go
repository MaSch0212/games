package stats

import (
	"context"
	"database/sql"
	"fmt"
	"slices"
	"time"

	"github.com/MaSch0212/games/server/internal/games"
	"github.com/MaSch0212/games/server/internal/versions"
)

// The statistics page (admins only). A "device" is one browser or installed app: everyone who plays is counted by it,
// signed in or not. An "account" is a player who signed in.

// Rate is how many of those who could have come back did.
type Rate struct {
	Eligible int `json:"eligible"`
	Returned int `json:"returned"`
}

// Retention: of the devices that first played on a day, how many played again on the 1st, 7th and 30th day after it,
// and how many came back at all (on any later day).
type Retention struct {
	D1   Rate `json:"d1"`
	D7   Rate `json:"d7"`
	D30  Rate `json:"d30"`
	Back Rate `json:"back"`
}

// Overview holds the numbers at the top of the page.
type Overview struct {
	Devices      int `json:"devices"` // that ever played
	DevicesNew7  int `json:"devicesNew7"`
	DevicesNew30 int `json:"devicesNew30"`
	Active1      int `json:"active1"` // devices that played today (UTC)
	Active7      int `json:"active7"`
	Active30     int `json:"active30"`

	Accounts         int `json:"accounts"`
	AccountsNew7     int `json:"accountsNew7"`
	AccountsNew30    int `json:"accountsNew30"`
	Usernames        int `json:"usernames"`
	AccountsActive7  int `json:"accountsActive7"` // accounts that played in the last 7 days
	AccountsActive30 int `json:"accountsActive30"`

	Seconds   int64 `json:"seconds"` // all time, every game and the rest of the app
	Seconds7  int64 `json:"seconds7"`
	Seconds30 int64 `json:"seconds30"`

	Retention    Retention `json:"retention"`
	Ratings      int       `json:"ratings"`
	RatingAvg    float64   `json:"ratingAvg"`
	Built        int       `json:"built"`  // the players' own levels, every game
	Shared       int       `json:"shared"` // of them published
	Achievements int       `json:"achievements"`
}

// DailyRow is one day's daily challenge of a game: how many solved it, and how many of them on the day.
type DailyRow struct {
	Day    string `json:"day"`
	Solved int    `json:"solved"`
	OnTime int    `json:"onTime"`
}

// Game holds one game's numbers (or the rest of the app's, Other, with only the time).
type Game struct {
	ID         string    `json:"id"`
	Seconds    int64     `json:"seconds"`
	Seconds7   int64     `json:"seconds7"`
	Seconds30  int64     `json:"seconds30"`
	Devices    int       `json:"devices"`
	Devices7   int       `json:"devices7"`
	Devices30  int       `json:"devices30"`
	DeviceDays int       `json:"deviceDays"` // days a device played it: Seconds / DeviceDays is the time of a usual day
	Retention  Retention `json:"retention"`

	Players   int            `json:"players"`  // accounts with a result in it
	Results   map[string]int `json:"results"`  // per kind of level (campaign, daily, holiday, community)
	Assisted  int            `json:"assisted"` // results reached only with a tip
	Recent    int            `json:"recent"`   // results new or better in the last 7 days
	Funnel    []int          `json:"funnel"`   // accounts that solved each campaign level, in campaign order
	Daily     []DailyRow     `json:"daily"`    // the last 14 daily challenges, oldest first
	Ratings   int            `json:"ratings"`
	RatingAvg float64        `json:"ratingAvg"`
	Built     int            `json:"built"`
	Shared    int            `json:"shared"`
}

// Day is one day of the last 90.
type Day struct {
	Day      string           `json:"day"`
	Active   int              `json:"active"`   // devices
	New      int              `json:"new"`      // devices that played for the first time
	Accounts int              `json:"accounts"` // new accounts
	Seconds  map[string]int64 `json:"seconds"`  // per game
	Devices  map[string]int   `json:"devices"`  // per game
}

// Month is the time played in one month, all time.
type Month struct {
	Month   string           `json:"month"`
	Devices int              `json:"devices"`
	Seconds map[string]int64 `json:"seconds"`
}

// Cohort: the devices that first played in one week (from Monday) and how many of them played in each week since
// (Weeks[0] is the size).
type Cohort struct {
	Week  string `json:"week"`
	Weeks []int  `json:"weeks"`
}

// Bucket is a part of a distribution.
type Bucket struct {
	Label string `json:"label"`
	Count int    `json:"count"`
}

// Weekday holds the time played on a day of the week (Monday first), over the last 12 weeks.
type Weekday struct {
	Seconds map[string]int64 `json:"seconds"`
}

// Achievement is one tier and how many accounts hold it.
type Achievement struct {
	ID      string `json:"id"`
	Tier    int    `json:"tier"`
	Holders int    `json:"holders"`
}

// RatedLevel is a level with its votes.
type RatedLevel struct {
	ID         string  `json:"id"`
	Game       string  `json:"game"`
	Collection string  `json:"collection"`
	Position   int     `json:"position"` // in its collection, from 0
	Votes      int     `json:"votes"`
	Avg        float64 `json:"avg"`
}

// Mode is a score-based mode (Bubbles Zen and Rush).
type Mode struct {
	Game     string `json:"game"`
	Mode     string `json:"mode"`
	Players  int    `json:"players"`
	Players7 int    `json:"players7"`
	Days     int    `json:"days"` // days with a result, all players together
}

// Report is the statistics page.
type Report struct {
	Generated    string             `json:"generated"`
	Today        string             `json:"today"`
	Overview     Overview           `json:"overview"`
	Games        []Game             `json:"games"`
	Days         []Day              `json:"days"`
	Months       []Month            `json:"months"`
	Cohorts      []Cohort           `json:"cohorts"`
	Sessions     []Bucket           `json:"sessions"` // minutes a device played on a day, the last 30 days
	Weekdays     []Weekday          `json:"weekdays"`
	Providers    map[string]int     `json:"providers"`
	Versions     []versions.Version `json:"versions"`
	Achievements []Achievement      `json:"achievements"`
	LowRated     []RatedLevel       `json:"lowRated"`
	Modes        []Mode             `json:"modes"`
}

const (
	dayCount    = 90
	cohortWeeks = 12
)

// sessionBuckets: the upper bound of each, in minutes (the last has none).
var sessionBuckets = []struct {
	label string
	upTo  int
}{{"< 5 min", 5}, {"5–15 min", 15}, {"15–30 min", 30}, {"30–60 min", 60}, {"1–2 h", 120}, {"2 h +", 0}}

// q runs the queries of one report and keeps the first error.
type q struct {
	ctx context.Context
	d   *sql.DB
	err error
}

func (x *q) one(query string, args []any, into ...any) {
	if x.err != nil {
		return
	}
	if err := x.d.QueryRowContext(x.ctx, query, args...).Scan(into...); err != nil {
		x.err = fmt.Errorf("%.60s: %w", query, err)
	}
}

func (x *q) each(query string, args []any, row func(scan func(...any) error) error) {
	if x.err != nil {
		return
	}
	rows, err := x.d.QueryContext(x.ctx, query, args...)
	if err != nil {
		x.err = fmt.Errorf("%.60s: %w", query, err)
		return
	}
	defer rows.Close()
	for rows.Next() {
		if err := row(rows.Scan); err != nil {
			x.err = err
			return
		}
	}
	x.err = rows.Err()
}

func a(args ...any) []any { return args }

func daysBefore(day string, n int) string {
	t, _ := time.Parse(time.DateOnly, day)
	return t.AddDate(0, 0, -n).Format(time.DateOnly)
}

// monday is the Monday of a day's week, in SQL.
const monday = `date(%s, '-' || ((CAST(strftime('%%w', %s) AS INTEGER) + 6) %% 7) || ' days')`

func mondayOf(col string) string { return fmt.Sprintf(monday, col, col) }

// retention of one game's time ("" for any).
func (x *q) retention(game, today string) Retention {
	var r Retention
	back := func(n int) string {
		return fmt.Sprintf(`EXISTS (SELECT 1 FROM play_time p WHERE p.device = f.device AND p.day = date(f.first, '+%d day') AND (?1 = '' OR p.game = ?1))`, n)
	}
	x.one(`WITH f AS (SELECT device, MIN(day) AS first FROM play_time WHERE ?1 = '' OR game = ?1 GROUP BY device)
		SELECT COALESCE(SUM(first <= date(?2, '-1 day')), 0), COALESCE(SUM(first <= date(?2, '-1 day') AND `+back(1)+`), 0),
			COALESCE(SUM(first <= date(?2, '-7 day')), 0), COALESCE(SUM(first <= date(?2, '-7 day') AND `+back(7)+`), 0),
			COALESCE(SUM(first <= date(?2, '-30 day')), 0), COALESCE(SUM(first <= date(?2, '-30 day') AND `+back(30)+`), 0),
			COALESCE(SUM(first < ?2), 0), COALESCE(SUM(first < ?2 AND EXISTS (SELECT 1 FROM play_time p WHERE p.device = f.device AND p.day > f.first AND (?1 = '' OR p.game = ?1))), 0)
		FROM f`, a(game, today),
		&r.D1.Eligible, &r.D1.Returned, &r.D7.Eligible, &r.D7.Returned, &r.D30.Eligible, &r.D30.Returned, &r.Back.Eligible, &r.Back.Returned)
	return r
}

// Make builds the report as of now.
func Make(ctx context.Context, d *sql.DB, now time.Time) (Report, error) {
	now = now.UTC()
	today := now.Format(time.DateOnly)
	x := &q{ctx: ctx, d: d}
	r := Report{Generated: now.Format(time.RFC3339), Today: today, Providers: map[string]int{}, Cohorts: []Cohort{}}
	ids := []string{}
	for _, g := range games.All {
		ids = append(ids, g.ID)
	}
	ids = append(ids, Other)
	d7, d30, stamp7, stamp30 := daysBefore(today, 6), daysBefore(today, 29), now.AddDate(0, 0, -7).Format(time.RFC3339), now.AddDate(0, 0, -30).Format(time.RFC3339)

	// overview
	o := &r.Overview
	x.one(`WITH f AS (SELECT device, MIN(day) AS first FROM play_time GROUP BY device)
		SELECT COUNT(*), COALESCE(SUM(first >= ?1), 0), COALESCE(SUM(first >= ?2), 0) FROM f`, a(d7, d30), &o.Devices, &o.DevicesNew7, &o.DevicesNew30)
	x.one(`SELECT COUNT(DISTINCT CASE WHEN day >= ?1 THEN device END), COUNT(DISTINCT CASE WHEN day >= ?2 THEN device END),
			COUNT(DISTINCT device), COUNT(DISTINCT CASE WHEN day >= ?2 THEN user_id END), COUNT(DISTINCT user_id),
			COALESCE(SUM(CASE WHEN day >= ?2 THEN seconds END), 0), COALESCE(SUM(seconds), 0)
		FROM play_time WHERE day >= ?3`, a(today, d7, d30),
		&o.Active1, &o.Active7, &o.Active30, &o.AccountsActive7, &o.AccountsActive30, &o.Seconds7, &o.Seconds30)
	x.one(`SELECT COALESCE(SUM(seconds), 0) FROM play_time`, nil, &o.Seconds)
	x.one(`SELECT COUNT(*), COALESCE(SUM(created_at >= ?1), 0), COALESCE(SUM(created_at >= ?2), 0), COUNT(username) FROM users`, a(stamp7, stamp30),
		&o.Accounts, &o.AccountsNew7, &o.AccountsNew30, &o.Usernames)
	x.one(`SELECT COUNT(*), COALESCE(AVG(stars), 0) FROM ratings`, nil, &o.Ratings, &o.RatingAvg)
	x.one(`SELECT COUNT(*), COUNT(published_at) FROM user_levels WHERE deleted = 0`, nil, &o.Built, &o.Shared)
	x.one(`SELECT COUNT(*) FROM achievements`, nil, &o.Achievements)
	o.Retention = x.retention("", today)

	// per game
	for _, id := range ids {
		g := Game{ID: id, Results: map[string]int{}, Funnel: []int{}, Daily: []DailyRow{}}
		x.one(`SELECT COALESCE(SUM(seconds), 0), COALESCE(SUM(CASE WHEN day >= ?2 THEN seconds END), 0), COALESCE(SUM(CASE WHEN day >= ?3 THEN seconds END), 0),
				COUNT(DISTINCT device), COUNT(DISTINCT CASE WHEN day >= ?2 THEN device END), COUNT(DISTINCT CASE WHEN day >= ?3 THEN device END), COUNT(*)
			FROM play_time WHERE game = ?1`, a(id, d7, d30), &g.Seconds, &g.Seconds7, &g.Seconds30, &g.Devices, &g.Devices7, &g.Devices30, &g.DeviceDays)
		g.Retention = x.retention(id, today)
		if game, ok := games.ByID(id); ok {
			x.gameResults(&g, game, stamp7, today)
		}
		r.Games = append(r.Games, g)
	}

	// the last 90 days
	byDay := map[string]*Day{}
	for i := dayCount - 1; i >= 0; i-- {
		day := Day{Day: daysBefore(today, i), Seconds: map[string]int64{}, Devices: map[string]int{}}
		r.Days = append(r.Days, day)
	}
	for i := range r.Days {
		byDay[r.Days[i].Day] = &r.Days[i]
	}
	from := r.Days[0].Day
	x.each(`SELECT day, game, SUM(seconds), COUNT(DISTINCT device) FROM play_time WHERE day >= ?1 AND day <= ?2 GROUP BY day, game`, a(from, today),
		func(scan func(...any) error) error {
			var day, game string
			var s int64
			var n int
			if err := scan(&day, &game, &s, &n); err != nil {
				return err
			}
			if v := byDay[day]; v != nil {
				v.Seconds[game], v.Devices[game] = s, n
			}
			return nil
		})
	x.each(`SELECT day, COUNT(DISTINCT device) FROM play_time WHERE day >= ?1 AND day <= ?2 GROUP BY day`, a(from, today), func(scan func(...any) error) error {
		var day string
		var n int
		if err := scan(&day, &n); err != nil {
			return err
		}
		if v := byDay[day]; v != nil {
			v.Active = n
		}
		return nil
	})
	x.each(`SELECT first, COUNT(*) FROM (SELECT MIN(day) AS first FROM play_time GROUP BY device) WHERE first >= ?1 GROUP BY first`, a(from), func(scan func(...any) error) error {
		var day string
		var n int
		if err := scan(&day, &n); err != nil {
			return err
		}
		if v := byDay[day]; v != nil {
			v.New = n
		}
		return nil
	})
	x.each(`SELECT substr(created_at, 1, 10), COUNT(*) FROM users WHERE created_at >= ?1 GROUP BY 1`, a(from), func(scan func(...any) error) error {
		var day string
		var n int
		if err := scan(&day, &n); err != nil {
			return err
		}
		if v := byDay[day]; v != nil {
			v.Accounts = n
		}
		return nil
	})

	// months, all time
	r.Months = []Month{}
	x.each(`SELECT substr(day, 1, 7), game, SUM(seconds) FROM play_time GROUP BY 1, 2 ORDER BY 1`, nil, func(scan func(...any) error) error {
		var month, game string
		var s int64
		if err := scan(&month, &game, &s); err != nil {
			return err
		}
		if n := len(r.Months); n == 0 || r.Months[n-1].Month != month {
			r.Months = append(r.Months, Month{Month: month, Seconds: map[string]int64{}})
		}
		r.Months[len(r.Months)-1].Seconds[game] = s
		return nil
	})
	for i := range r.Months {
		m := &r.Months[i]
		x.one(`SELECT COUNT(DISTINCT device) FROM play_time WHERE day LIKE ?1 || '-%'`, a(m.Month), &m.Devices)
	}

	// cohorts by the week of the first day
	firstWeek := daysBefore(today, (cohortWeeks-1)*7+int((now.Weekday()+6)%7))
	cohorts := map[string]int{}
	x.each(`WITH f AS (SELECT device, `+mondayOf("MIN(day)")+` AS week FROM play_time GROUP BY device),
			w AS (SELECT DISTINCT device, `+mondayOf("day")+` AS week FROM play_time)
		SELECT f.week, CAST(ROUND((julianday(w.week) - julianday(f.week)) / 7) AS INTEGER), COUNT(*) FROM f JOIN w ON w.device = f.device
		WHERE f.week >= ?1 GROUP BY 1, 2 ORDER BY 1, 2`, a(firstWeek), func(scan func(...any) error) error {
		var week string
		var k, n int
		if err := scan(&week, &k, &n); err != nil {
			return err
		}
		i, ok := cohorts[week]
		if !ok {
			i = len(r.Cohorts)
			cohorts[week] = i
			r.Cohorts = append(r.Cohorts, Cohort{Week: week, Weeks: []int{}})
		}
		c := &r.Cohorts[i]
		for len(c.Weeks) <= k {
			c.Weeks = append(c.Weeks, 0)
		}
		if k >= 0 {
			c.Weeks[k] = n
		}
		return nil
	})
	// up to this week: one that nobody came back in is a 0, not a gap
	for i := range r.Cohorts {
		c := &r.Cohorts[i]
		for week, _ := time.Parse(time.DateOnly, c.Week); week.AddDate(0, 0, 7*len(c.Weeks)).Format(time.DateOnly) <= today; {
			c.Weeks = append(c.Weeks, 0)
		}
	}

	// how long a device plays on a day
	counts := make([]int, len(sessionBuckets))
	x.each(`SELECT SUM(seconds) FROM play_time WHERE day >= ?1 GROUP BY device, day`, a(d30), func(scan func(...any) error) error {
		var s int
		if err := scan(&s); err != nil {
			return err
		}
		for i, b := range sessionBuckets {
			if b.upTo == 0 || s < b.upTo*60 {
				counts[i]++
				break
			}
		}
		return nil
	})
	for i, b := range sessionBuckets {
		r.Sessions = append(r.Sessions, Bucket{Label: b.label, Count: counts[i]})
	}

	// days of the week (Monday first)
	for range 7 {
		r.Weekdays = append(r.Weekdays, Weekday{Seconds: map[string]int64{}})
	}
	x.each(`SELECT (CAST(strftime('%w', day) AS INTEGER) + 6) % 7, game, SUM(seconds) FROM play_time WHERE day >= ?1 GROUP BY 1, 2`,
		a(daysBefore(today, 12*7-1)), func(scan func(...any) error) error {
			var wd int
			var game string
			var s int64
			if err := scan(&wd, &game, &s); err != nil {
				return err
			}
			r.Weekdays[wd].Seconds[game] = s
			return nil
		})

	x.each(`SELECT provider, COUNT(*) FROM identities GROUP BY provider`, nil, func(scan func(...any) error) error {
		var p string
		var n int
		if err := scan(&p, &n); err != nil {
			return err
		}
		r.Providers[p] = n
		return nil
	})
	if x.err == nil {
		r.Versions, x.err = versions.List(ctx, d)
	}
	r.Achievements = []Achievement{}
	x.each(`SELECT achievement, tier, COUNT(*) FROM achievements GROUP BY 1, 2 ORDER BY 3 DESC, 1, 2 LIMIT 12`, nil, func(scan func(...any) error) error {
		var v Achievement
		if err := scan(&v.ID, &v.Tier, &v.Holders); err != nil {
			return err
		}
		r.Achievements = append(r.Achievements, v)
		return nil
	})
	r.LowRated = []RatedLevel{}
	x.each(`SELECT l.id, l.collection, l.position, COUNT(*), AVG(r.stars) FROM ratings r JOIN levels l ON l.id = r.level_id
		WHERE l.active = 1 GROUP BY l.id HAVING COUNT(*) >= 3 ORDER BY AVG(r.stars), COUNT(*) DESC LIMIT 10`, nil, func(scan func(...any) error) error {
		var v RatedLevel
		if err := scan(&v.ID, &v.Collection, &v.Position, &v.Votes, &v.Avg); err != nil {
			return err
		}
		v.Game = gameOf(v.Collection)
		r.LowRated = append(r.LowRated, v)
		return nil
	})
	r.Modes = []Mode{}
	x.each(`SELECT game, mode, COUNT(DISTINCT user_id), COUNT(DISTINCT CASE WHEN day >= ?1 THEN user_id END), COUNT(*) FROM scores GROUP BY 1, 2 ORDER BY 1, 2`,
		a(d7), func(scan func(...any) error) error {
			var v Mode
			if err := scan(&v.Game, &v.Mode, &v.Players, &v.Players7, &v.Days); err != nil {
				return err
			}
			r.Modes = append(r.Modes, v)
			return nil
		})
	return r, x.err
}

// gameOf names the game a collection of levels belongs to ("" for none).
func gameOf(collection string) string {
	for _, g := range games.All {
		for _, c := range g.Collections() {
			if c == collection {
				return g.ID
			}
		}
	}
	return ""
}

// kindOf: campaign, daily, holiday, legacy or community.
func kindOf(g games.Game, collection string) string {
	switch collection {
	case g.Campaign:
		return "campaign"
	case g.Daily:
		return "daily"
	case g.Holiday:
		return "holiday"
	}
	if slices.Contains(g.Legacy, collection) {
		return "legacy"
	}
	return "community"
}

func (x *q) gameResults(g *Game, game games.Game, stamp7, today string) {
	cols := game.Collections()
	in := "?"
	args := []any{cols[0]}
	for _, c := range cols[1:] {
		in += ", ?"
		args = append(args, c)
	}
	x.each(`SELECT l.collection, COUNT(*), COALESCE(SUM(p.best IS NULL AND p.score IS NULL AND p.assisted IS NOT NULL), 0), COALESCE(SUM(p.updated_at >= ?), 0)
		FROM progress p JOIN levels l ON l.id = p.level_id WHERE l.collection IN (`+in+`) GROUP BY l.collection`, append([]any{stamp7}, args...),
		func(scan func(...any) error) error {
			var c string
			var n, assisted, recent int
			if err := scan(&c, &n, &assisted, &recent); err != nil {
				return err
			}
			g.Results[kindOf(game, c)] += n
			g.Assisted += assisted
			g.Recent += recent
			return nil
		})
	x.one(`SELECT COUNT(DISTINCT p.user_id) FROM progress p JOIN levels l ON l.id = p.level_id WHERE l.collection IN (`+in+`)`, args, &g.Players)
	// progress has no index by level: count each level's rows once, then join
	x.each(`SELECT COALESCE(c.n, 0) FROM levels l LEFT JOIN (SELECT level_id, COUNT(*) AS n FROM progress GROUP BY level_id) c ON c.level_id = l.id
		WHERE l.collection = ? AND l.active = 1 ORDER BY l.position`, a(game.Campaign), func(scan func(...any) error) error {
		var n int
		if err := scan(&n); err != nil {
			return err
		}
		g.Funnel = append(g.Funnel, n)
		return nil
	})
	x.each(`SELECT json_extract(l.data, '$.date') AS day, COALESCE(c.n, 0), COALESCE(c.on_time, 0) FROM levels l
			LEFT JOIN (SELECT level_id, COUNT(*) AS n, SUM(on_time) AS on_time FROM progress GROUP BY level_id) c ON c.level_id = l.id
		WHERE l.collection = ? AND l.active = 1 AND json_extract(l.data, '$.date') BETWEEN ? AND ? ORDER BY day`,
		a(game.Daily, daysBefore(today, 13), today), func(scan func(...any) error) error {
			var v DailyRow
			if err := scan(&v.Day, &v.Solved, &v.OnTime); err != nil {
				return err
			}
			g.Daily = append(g.Daily, v)
			return nil
		})
	x.one(`SELECT COUNT(*), COALESCE(AVG(r.stars), 0) FROM ratings r JOIN levels l ON l.id = r.level_id WHERE l.collection IN (`+in+`)`, args, &g.Ratings, &g.RatingAvg)
	x.one(`SELECT COUNT(*), COUNT(published_at) FROM user_levels WHERE deleted = 0 AND game = ?`, a(game.ID), &g.Built, &g.Shared)
}

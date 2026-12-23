package achievements

import (
	"cmp"
	"context"
	"database/sql"
	_ "embed"
	"encoding/json"
	"slices"
	"strings"
)

// currentJSON lists the achievements the app has today with the medal of each tier. The app defines them
// (web/src/<game>/achievements.ts); its test current.test.ts fails while this list differs.
//
//go:embed current.json
var currentJSON []byte

// Current: the medals of each achievement there is, by its tiers from the first on.
var Current = func() map[string][]string {
	var m map[string][]string
	if err := json.Unmarshal(currentJSON, &m); err != nil {
		panic("achievements: current.json: " + err.Error())
	}
	return m
}()

// Top is how many players the list of collectors has at most.
const Top = 200

// Medals earned, by kind.
type Medals struct {
	Gold   int `json:"gold"`
	Silver int `json:"silver"`
	Bronze int `json:"bronze"`
}

func (m Medals) total() int { return m.Gold + m.Silver + m.Bronze }

func (m *Medals) add(kind string) {
	switch kind {
	case "gold":
		m.Gold++
	case "silver":
		m.Silver++
	default:
		m.Bronze++
	}
}

// Collector is a player and how much they earned over all games.
type Collector struct {
	Rank         int    `json:"rank"`
	Username     string `json:"username"`
	Achievements int    `json:"achievements"` // with at least one medal
	Medals       Medals `json:"medals"`
	Me           bool   `json:"me,omitempty"`

	user int64
	last int64 // when they earned the last of it (ms)
}

// Collectors is the list of players by achievements earned.
type Collectors struct {
	Count   int         `json:"count"` // all of them, also those below the end of the list
	Entries []Collector `json:"entries"`
	Me      *Collector  `json:"me"`
}

// Players lists the players with a username by their achievements: the most first, then the most medals, then who had
// them first. Achievements the app no longer has count nothing. me (0: nobody) is marked, and told below the list too.
func Players(ctx context.Context, d *sql.DB, me int64) (Collectors, error) {
	rows, err := d.QueryContext(ctx, `
		SELECT u.id, u.username, a.achievement, a.tier, a.earned_at
		FROM achievements a JOIN users u ON u.id = a.user_id AND u.username IS NOT NULL
		ORDER BY u.id, a.achievement, a.tier`)
	if err != nil {
		return Collectors{}, err
	}
	defer rows.Close()
	all := []Collector{}
	var id string // the achievement of the row before, and how many of its medals are counted
	var counted int
	for rows.Next() {
		var user, at int64
		var name, achievement string
		var tier int
		if err := rows.Scan(&user, &name, &achievement, &tier, &at); err != nil {
			return Collectors{}, err
		}
		medals := Current[achievement]
		if len(medals) == 0 || tier < 1 {
			continue
		}
		if len(all) == 0 || all[len(all)-1].user != user {
			all = append(all, Collector{Username: name, Me: me != 0 && user == me, user: user})
			id = ""
		}
		c := &all[len(all)-1]
		if achievement != id {
			id, counted = achievement, 0
			c.Achievements++
		}
		for ; counted < min(tier, len(medals)); counted++ { // a tier earns the ones below it
			c.Medals.add(medals[counted])
			c.last = max(c.last, at)
		}
	}
	if err := rows.Err(); err != nil {
		return Collectors{}, err
	}
	slices.SortFunc(all, func(a, b Collector) int {
		return cmp.Or(
			cmp.Compare(b.Achievements, a.Achievements),
			cmp.Compare(b.Medals.total(), a.Medals.total()),
			cmp.Compare(a.last, b.last),
			strings.Compare(strings.ToLower(a.Username), strings.ToLower(b.Username)),
		)
	})
	out := Collectors{Count: len(all)}
	for i := range all {
		all[i].Rank = i + 1
		if all[i].Me {
			out.Me = &all[i]
		}
	}
	out.Entries = all[:min(Top, len(all))]
	return out, nil
}

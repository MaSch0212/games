package achievements

import (
	"database/sql"
	"encoding/json"
	"fmt"
	"strings"
	"testing"
)

func name(t *testing.T, d *sql.DB, user int, username string) {
	t.Helper()
	exec(t, d, fmt.Sprintf(`UPDATE users SET username = '%s', username_key = '%s' WHERE id = %d`, username, strings.ToLower(username), user))
}

func earn(t *testing.T, d *sql.DB, user int64, earned map[string][]int64) {
	t.Helper()
	if _, err := Merge(ctx, d, user, Sync{Earned: earned}); err != nil {
		t.Fatal(err)
	}
}

func collectors(t *testing.T, d *sql.DB, me int64) Collectors {
	t.Helper()
	got, err := Players(ctx, d, me)
	if err != nil {
		t.Fatal(err)
	}
	return got
}

func order(c Collectors) string {
	var names []string
	for _, e := range c.Entries {
		names = append(names, fmt.Sprintf("%d %s", e.Rank, e.Username))
	}
	return strings.Join(names, ", ")
}

func TestPlayersByAchievementsThenMedalsThenWhoWasFirst(t *testing.T) {
	d := database(t)
	exec(t, d, `INSERT INTO users (id, created_at) VALUES (5, 't')`)
	for i, n := range []string{"Ann", "Bob", "Cid", "Dan"} {
		name(t, d, i+1, n)
	}
	earn(t, d, 1, map[string][]int64{"crates.career": {10, 20, 30}})                                     // one achievement, three medals
	earn(t, d, 2, map[string][]int64{"crates.career": {10}, "hive.run": {90}})                           // two, two medals, late
	earn(t, d, 3, map[string][]int64{"crates.career": {10}, "bubbles.chain": {40}})                      // the same, earlier
	earn(t, d, 4, map[string][]int64{"crates.career": {10}, "bubbles.chain": {40, 95}})                  // two, three medals
	earn(t, d, 5, map[string][]int64{"crates.career": {1, 2, 3}, "bubbles.chain": {1}, "hive.run": {1}}) // no username
	got := collectors(t, d, 0)
	if order(got) != "1 Dan, 2 Cid, 3 Bob, 4 Ann" || got.Count != 4 || got.Me != nil {
		t.Fatalf("%s, %+v", order(got), got)
	}
	if e := got.Entries[3]; e.Achievements != 1 || e.Medals != (Medals{Gold: 1, Silver: 1, Bronze: 1}) || e.Me {
		t.Fatalf("Ann %+v", e)
	}
	// without a username a player is nowhere, not even for themselves
	if got := collectors(t, d, 5); got.Me != nil || got.Count != 4 {
		t.Fatalf("hidden player: %+v", got.Me)
	}
	if got := collectors(t, d, 3); got.Me == nil || got.Me.Rank != 2 || !got.Entries[1].Me || got.Entries[0].Me {
		t.Fatalf("me %+v", got.Me)
	}
}

func TestPlayersCountOnlyAchievementsThereAre(t *testing.T) {
	d := database(t)
	for i, n := range []string{"Ann", "Bob", "Cid"} {
		name(t, d, i+1, n)
	}
	earn(t, d, 1, map[string][]int64{"crates.gone": {1, 2, 3}, "chess.mate": {1}}) // nothing that is left
	earn(t, d, 2, map[string][]int64{"crates.gone": {1, 2, 3}, "crates.first-push": {5}})
	// more tiers than there are now, and a gold medal that is the first tier
	earn(t, d, 3, map[string][]int64{"crates.first-push": {5, 6, 7}, "crates.impossible": {8}})
	got := collectors(t, d, 1)
	if order(got) != "1 Cid, 2 Bob" || got.Count != 2 || got.Me != nil {
		t.Fatalf("%s, %+v", order(got), got)
	}
	if e := got.Entries[0]; e.Achievements != 2 || e.Medals != (Medals{Gold: 1, Bronze: 1}) {
		t.Fatalf("Cid %+v", e)
	}
	if e := got.Entries[1]; e.Achievements != 1 || e.Medals != (Medals{Bronze: 1}) {
		t.Fatalf("Bob %+v", e)
	}
}

// Only the highest tier is there: it brings the medals below it too, as in the app.
func TestPlayersATierEarnsTheOnesBelow(t *testing.T) {
	d := database(t)
	name(t, d, 1, "Ann")
	exec(t, d, `INSERT INTO achievements (user_id, achievement, tier, earned_at) VALUES (1, 'crates.career', 3, 9)`)
	if e := collectors(t, d, 0).Entries[0]; e.Achievements != 1 || e.Medals != (Medals{Gold: 1, Silver: 1, Bronze: 1}) {
		t.Fatalf("%+v", e)
	}
}

func TestPlayersTellMeWhereIAmBelowTheList(t *testing.T) {
	d := database(t)
	for i := range Top {
		id := 100 + i
		exec(t, d, fmt.Sprintf(`INSERT INTO users (id, created_at, username, username_key) VALUES (%d, 't', 'P%d', 'p%d')`, id, id, id))
		earn(t, d, int64(id), map[string][]int64{"crates.career": {1, 2}})
	}
	name(t, d, 1, "Mia")
	earn(t, d, 1, map[string][]int64{"crates.career": {1}})
	got := collectors(t, d, 1)
	if len(got.Entries) != Top || got.Count != Top+1 || got.Me == nil || got.Me.Rank != Top+1 || got.Me.Username != "Mia" {
		t.Fatalf("%d entries of %d, me %+v", len(got.Entries), got.Count, got.Me)
	}
}

func TestNoPlayersIsAnEmptyList(t *testing.T) {
	raw, err := json.Marshal(collectors(t, database(t), 0))
	if err != nil || string(raw) != `{"count":0,"entries":[],"me":null}` {
		t.Fatalf("%s, %v", raw, err)
	}
}

func TestCurrentAchievements(t *testing.T) {
	if len(Current) == 0 {
		t.Fatal("none")
	}
	for id, medals := range Current {
		if !idPattern.MatchString(id) || len(medals) < 1 || len(medals) > MaxTier {
			t.Errorf("%s: %v", id, medals)
		}
		for _, m := range medals {
			if m != "bronze" && m != "silver" && m != "gold" {
				t.Errorf("%s: %q is no medal", id, m)
			}
		}
	}
}

package devseed

import (
	"context"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/MaSch0212/games/server/internal/achievements"
	"github.com/MaSch0212/games/server/internal/catalog"
	"github.com/MaSch0212/games/server/internal/daily"
	"github.com/MaSch0212/games/server/internal/db"
	"github.com/MaSch0212/games/server/internal/leaderboard"
)

func TestSeedFillsTheBoardsOnce(t *testing.T) {
	ctx := context.Background()
	d, err := db.Open(filepath.Join(t.TempDir(), "games.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer d.Close()
	if err := catalog.Import(ctx, d, catalog.Embedded); err != nil {
		t.Fatal(err)
	}
	if n, err := Seed(ctx, d); err != nil || n != len(Players) {
		t.Fatalf("first seed: %d players, %v", n, err)
	}
	count := func() (n int) {
		d.QueryRow(`SELECT (SELECT COUNT(*) FROM progress) + (SELECT COUNT(*) FROM scores) + (SELECT COUNT(*) FROM achievements)`).Scan(&n)
		return n
	}
	// Hive's levels of its first make: two weeks of challenges and a holiday or two, for the server to move to Legacy
	old := func() (daily, holiday int) {
		d.QueryRow(`SELECT COUNT(*) FROM levels WHERE collection = 'hive-daily' AND id LIKE 'hdaily-%' AND json_extract(data, '$.date') IS NOT NULL`).Scan(&daily)
		d.QueryRow(`SELECT COUNT(*) FROM levels WHERE collection = 'hive-holiday' AND id LIKE 'hholiday-%' AND json_extract(data, '$.day') IS NOT NULL`).Scan(&holiday)
		return
	}
	if daily, holiday := old(); daily != 14 || holiday < 24 {
		t.Fatalf("%d old challenges, %d old holiday levels", daily, holiday)
	}
	var results int
	d.QueryRow(`SELECT COUNT(*) FROM progress WHERE level_id LIKE 'hdaily-%'`).Scan(&results)
	if results == 0 {
		t.Fatal("no player has a result on an old challenge")
	}
	// points on Jewels' levels about the lines for two and three stars, not the least a win can have
	var stars int
	d.QueryRow(`SELECT COUNT(DISTINCT CASE WHEN p.score >= json_extract(l.data, '$.stars[2]') THEN 3 WHEN p.score >= json_extract(l.data, '$.stars[1]') THEN 2 ELSE 1 END)
		FROM progress p JOIN levels l ON l.id = p.level_id WHERE l.collection = 'jewels-campaign'`).Scan(&stars)
	if stars != 3 {
		t.Fatalf("the results on Jewels' campaign have %d kinds of stars", stars)
	}
	wasDaily, wasHoliday := old()
	before := count()
	if n, err := Seed(ctx, d); err != nil || n != 0 || count() != before {
		t.Fatalf("second seed: %d players, %v, %d rows (was %d)", n, err, count(), before)
	}
	if daily, holiday := old(); daily != wasDaily || holiday != wasHoliday {
		t.Fatalf("a second seed added old levels: %d and %d", daily, holiday)
	}
	if c, err := achievements.Players(ctx, d, 0); err != nil || c.Count < len(Players)/2 {
		t.Errorf("%d collectors, %v", c.Count, err)
	}
	boards, err := leaderboard.Compute(ctx, d, 0)
	if err != nil {
		t.Fatal(err)
	}
	for _, b := range boards {
		if len(b.Entries) < len(Players)/2 {
			t.Errorf("%s %s: %d entries", b.Game, b.Mode, len(b.Entries))
		}
	}
	jo, twin := -1, -2
	for _, e := range boards[0].Entries {
		switch e.Username {
		case "Jo":
			jo = e.Rank
		case "Twin":
			twin = e.Rank
		}
	}
	if jo != twin {
		t.Errorf("Jo ranks %d, Twin %d: they should share a rank", jo, twin)
	}
}

// The old levels the seed adds are what the server moves to Legacy when it starts: afterwards the Legacy lists have
// the two weeks of challenges and the holiday levels served so far, rated, with the players' results still on them.
func TestSeededOldHiveLevelsBecomeLegacy(t *testing.T) {
	if testing.Short() {
		t.Skip("runs the rating")
	}
	ctx := context.Background()
	d, err := db.Open(filepath.Join(t.TempDir(), "games.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer d.Close()
	if err := catalog.Import(ctx, d, catalog.Embedded); err != nil {
		t.Fatal(err)
	}
	if _, err := Seed(ctx, d); err != nil {
		t.Fatal(err)
	}
	now := time.Now().UTC()
	if err := daily.MoveHiveLegacy(ctx, d, func() time.Time { return now }); err != nil {
		t.Fatal(err)
	}
	legacy, err := daily.ReleasedHiveLegacy(ctx, d, now)
	if err != nil {
		t.Fatal(err)
	}
	if len(legacy.Daily) != 14 || len(legacy.Holidays) < 24 {
		t.Fatalf("%d legacy challenges, %d legacy holiday levels", len(legacy.Daily), len(legacy.Holidays))
	}
	marked := 0
	for _, l := range append(legacy.Daily, legacy.Holidays...) {
		if strings.Contains(string(l), `"unfair":true`) || strings.Contains(string(l), `"extreme":true`) {
			marked++
		}
	}
	t.Logf("%d challenges, %d holiday levels, %d of them marked unfair or extreme", len(legacy.Daily), len(legacy.Holidays), marked)
	var results, left int
	d.QueryRow(`SELECT COUNT(*) FROM progress p JOIN levels l ON l.id = p.level_id WHERE l.collection IN ('hive-legacy-daily', 'hive-legacy-holiday')`).Scan(&results)
	d.QueryRow(`SELECT COUNT(*) FROM levels WHERE collection IN ('hive-daily', 'hive-holiday')`).Scan(&left)
	if results == 0 || left != 0 {
		t.Fatalf("%d results on the moved levels, %d levels left behind", results, left)
	}
}

package daily

import (
	"context"
	"encoding/json"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/MaSch0212/games/server/internal/db"
	"github.com/MaSch0212/games/server/internal/games"
)

func TestJewelsLevelsCheck(t *testing.T) {
	const good = `{"id":"j","rows":["a.a.a."],"craft":2,"moves":3,"tier":1,"solution":[1,2,3]}`
	for raw, want := range map[string]bool{
		good: true,
		strings.Replace(good, `["a.a.a."]`, `[]`, 1):        false,
		strings.Replace(good, `"craft":2`, `"craft":0`, 1):  true,
		strings.Replace(good, `"craft":2`, `"craft":-1`, 1): false,
		strings.Replace(good, `"moves":3`, `"moves":0`, 1):  false,
		strings.Replace(good, `"tier":1`, `"tier":6`, 1):    false,
		strings.Replace(good, `[1,2,3]`, `[]`, 1):           false,
		strings.Replace(good, `[1,2,3]`, `[1,2,3,4]`, 1):    false,
	} {
		var l casualLevel
		if err := json.Unmarshal([]byte(raw), &l); err != nil {
			t.Fatal(err)
		}
		if got := jewels.valid(l); got != want {
			t.Errorf("%s: %v", raw, got)
		}
	}
}

// The server fills the week and the next with challenges and the holidays that are on, by Jewels' generator
// (jewels.js); stored, a level is served from its day on.
func TestJewelsLevelsAreGeneratedStoredAndServed(t *testing.T) {
	if testing.Short() {
		t.Skip("runs the generator")
	}
	d, err := db.Open(filepath.Join(t.TempDir(), "games.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer d.Close()
	now, _ := time.Parse(time.RFC3339, "2027-02-10T09:00:00Z") // a Wednesday
	clock := func() time.Time { return now }
	if err := jewels.fillDaily(ctx, d, clock); err != nil {
		t.Fatal(err)
	}
	served, err := ReleasedJewels(ctx, d, now)
	if err != nil || len(served) != 3 {
		t.Fatalf("%d served, %v", len(served), err)
	}
	var l struct {
		casualLevel
		Theme string
		Stars []int
	}
	if err := json.Unmarshal(served[0], &l); err != nil || l.ID != "jdaily-2027-02-10" || l.Date != "2027-02-10" || l.Tier != 2 || l.Theme == "" || len(l.Stars) != 3 {
		t.Fatalf("today: %s %v", served[0], err)
	}
	if made := count(t, d, games.Jewels.Daily); made != 14 {
		t.Fatalf("%d challenges made", made)
	}
	if err := jewels.fillDaily(ctx, d, clock); err != nil || count(t, d, games.Jewels.Daily) != 14 {
		t.Fatalf("a second run: %v", err)
	}

	refs, err := holidaysWanted(ctx, d, games.Jewels.Holiday, jewels.holidayID, now)
	if err != nil || len(refs) == 0 {
		t.Fatalf("no holiday levels wanted: %v", err)
	}
	if err := jewels.fillHolidays(ctx, d, clock); err != nil {
		t.Fatal(err)
	}
	if made := count(t, d, games.Jewels.Holiday); made != len(refs) {
		t.Fatalf("%d of %d holiday levels made", made, len(refs))
	}
	var early int
	d.QueryRow(`SELECT COUNT(*) FROM levels WHERE collection = 'jewels-holiday' AND json_extract(data, '$.day') <= ?`, Today(now)).Scan(&early)
	if holidays, err := ReleasedJewelsHolidays(ctx, d, now); err != nil || len(holidays) != early {
		t.Fatalf("%d holiday levels served, %d begun, %v", len(holidays), early, err)
	}
	if holidays, _ := ReleasedJewelsHolidays(ctx, d, now.AddDate(0, 3, 0)); len(holidays) != len(refs) {
		t.Fatalf("%d of %d holiday levels served in the end", len(holidays), len(refs))
	}
	if s, _ := ReleasedBubbles(ctx, d, now); len(s) != 0 {
		t.Fatalf("a Jewels level among Bubbles': %s", s)
	}
}

func TestFillingJewelsStopsWithTheContext(t *testing.T) {
	d, err := db.Open(filepath.Join(t.TempDir(), "games.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer d.Close()
	c, cancel := context.WithTimeout(ctx, 50*time.Millisecond)
	defer cancel()
	start := time.Now()
	if err := jewels.fillDaily(c, d, time.Now); err == nil || time.Since(start) > 5*time.Second {
		t.Fatalf("got %v after %s, want a quick stop", err, time.Since(start))
	}
}

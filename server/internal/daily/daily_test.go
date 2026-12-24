package daily

import (
	"context"
	"database/sql"
	"path/filepath"
	"reflect"
	"strings"
	"testing"
	"time"

	"github.com/MaSch0212/games/server/internal/db"
)

var ctx = context.Background()

func TestTodayIsTheNewestDateThatHasBegun(t *testing.T) {
	for _, c := range []struct{ now, want string }{
		{"2026-12-15T09:59:59Z", "2026-12-15"},
		{"2026-12-15T10:00:00Z", "2026-12-16"}, // midnight at UTC+14
		{"2026-12-31T23:00:00-11:00", "2027-01-02"},
	} {
		now, _ := time.Parse(time.RFC3339, c.now)
		if got := Today(now); got != c.want {
			t.Errorf("Today(%s) = %s, want %s", c.now, got, c.want)
		}
	}
	if monday("2026-12-20") != "2026-12-14" || monday("2026-12-14") != "2026-12-14" {
		t.Fatal("monday")
	}
}

// The same level as the app's generator gives in Node (node -e "import('./web/src/crates/core/daily.js')
// .then(m => console.log(JSON.stringify(m.generateDaily('2027-01-25'))))"). When this fails after a change to the
// generator, the levels of future days change too: that is fine, update the level here.
func TestGeneratesTheSameLevelAsTheApp(t *testing.T) {
	if testing.Short() {
		t.Skip("runs the generator")
	}
	got, err := Generate(ctx, "2027-02-08", false) // a Monday with two special tiles
	if err != nil {
		t.Fatal(err)
	}
	want := Level{
		ID: "daily-2027-02-08", Date: "2027-02-08", Theme: "color+alldoor",
		Rows: []string{"##########", "#  E   ###", "### A  ###", "## a#  ###", "## bB    #", "## a#  ###", "# A x  ###", "#x @ #####", "##########"},
		Par:  36, Score: 35, Tier: 3, Label: "Hard", Mech: []string{"color", "alldoor"},
	}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("got %+v\nwant %+v", got, want)
	}
}

func TestGeneratingStopsWithTheContext(t *testing.T) {
	c, cancel := context.WithTimeout(ctx, 50*time.Millisecond)
	defer cancel()
	start := time.Now()
	_, err := Generate(c, "2027-04-18", false) // a large room: takes many seconds
	if err == nil || time.Since(start) > 5*time.Second {
		t.Fatalf("got %v after %s, want a quick stop", err, time.Since(start))
	}
}

func level(date string) Level {
	return Level{ID: ID(date), Date: date, Theme: "ice", Rows: []string{"#####", "#@$.#", "#####"}, Par: 1, Score: 40, Tier: 3, Label: "Hard", Mech: []string{}}
}

func TestOnlyBegunDaysAreServedAndTheNextOnesAreWanted(t *testing.T) {
	d, err := db.Open(filepath.Join(t.TempDir(), "games.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer d.Close()
	now, _ := time.Parse(time.RFC3339, "2026-12-16T08:00:00Z") // Wednesday; Thursday has begun at UTC+14 at 10:00
	wanted, err := Wanted(ctx, d, now)
	if err != nil {
		t.Fatal(err)
	}
	// today first, then this week (from Monday) and the next
	if len(wanted) != 14 || wanted[0] != "2026-12-16" || wanted[1] != "2026-12-14" || wanted[13] != "2026-12-27" {
		t.Fatalf("wanted %v", wanted)
	}
	for _, date := range wanted {
		if err := Store(ctx, d, level(date)); err != nil {
			t.Fatal(err)
		}
	}
	// a level already stored is kept
	changed := level("2026-12-16")
	changed.Theme = "hole"
	if err := Store(ctx, d, changed); err != nil {
		t.Fatal(err)
	}
	if w, _ := Wanted(ctx, d, now); len(w) != 0 {
		t.Fatalf("still wanted: %v", w)
	}
	served, err := Released(ctx, d, now)
	if err != nil {
		t.Fatal(err)
	}
	var dates []string
	for _, raw := range served {
		dates = append(dates, string(raw)[strings.Index(string(raw), `"date":"`)+8:][:10])
	}
	if strings.Join(dates, ",") != "2026-12-16,2026-12-15,2026-12-14" || !strings.Contains(string(served[0]), `"theme":"ice"`) {
		t.Fatalf("served %v: %s", dates, served[0])
	}
	if ok, _ := IsReleased(ctx, d, ID("2026-12-17"), now); ok {
		t.Fatal("tomorrow is served")
	}
	// a week later, after a server that was off: the missed days come after today
	later := now.AddDate(0, 0, 14)
	w, _ := Wanted(ctx, d, later)
	if len(w) != 14 || w[0] != "2026-12-30" || w[1] != "2026-12-28" {
		t.Fatalf("wanted %v", w)
	}
}

func count(t *testing.T, d *sql.DB, collection string) (n int) {
	t.Helper()
	if err := d.QueryRow(`SELECT COUNT(*) FROM levels WHERE collection = ?`, collection).Scan(&n); err != nil {
		t.Fatal(err)
	}
	return n
}

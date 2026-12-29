package community

import (
	"encoding/json"
	"errors"
	"io/fs"
	"slices"
	"strings"
	"testing"

	"github.com/MaSch0212/games/server/internal/catalog"
)

// Marbles' own levels

var marblesOK = MarblesCheck{Status: "ok", Par: 6, Tier: 2, Label: "Medium", Features: []string{"hidden", "plate", "hidden", "nope"}}

func marblesDraft(id string) MarblesLevel {
	return MarblesLevel{ID: id, Name: " Belt ", Rows: []string{"#A.", "12."}, Parts: []string{"A1?"}, Covers: []string{"p0121:3"},
		Lanes: []string{"111?1", "11222"}, Room: 6, Check: marblesOK, UpdatedAt: 100}
}

func TestMarblesLayouts(t *testing.T) {
	if !marblesDraft(levelA).valid() || !marblesDraft(levelA).playable() {
		t.Fatal("refused a level")
	}
	if !validMarbles([]string{"."}, nil, nil, nil, 2) {
		t.Fatal("refused a draft without boxes and trays")
	}
	if !validMarbles([]string{"ABCDEf-"}, []string{"A1?^k1~*=B", "B2=A", "C3ks", "DF+123", "EF!9", "fFv1"},
		[]string{"c0022:3", "g0011:012", "l0031:1", "b0031:>", "b0013:^", "s0022:1234/4321", "d0011:x", "k0012:39"}, []string{"!1?2a3", "4a", ""}, 14) {
		t.Fatal("refused parts, covers and lanes in their form")
	}
	big := MarblesLevel{Rows: []string{"1-A", "23|"}, Parts: []string{"A4>"}, Covers: []string{"d0021:x", "k0111:32"}, Lanes: []string{"111111222", "333444444"}}
	if !validMarbles(big.Rows, big.Parts, big.Covers, big.Lanes, 9) || !big.playable() {
		t.Fatal("refused two big boxes, a gate and a parcel")
	}
	more := MarblesLevel{Rows: []string{"AB1", "C==", "D.."}, Parts: []string{"A1+23?", "B2o", "C3oka", "D4k1"}, Covers: []string{"r0012:^", "l2011:1"},
		Lanes: []string{"A1*2/3?1a", "2222/33", "4441a1111"}}
	if !validMarbles(more.Rows, more.Parts, more.Covers, more.Lanes, 9) || !more.playable() {
		t.Fatal("refused a mixed box, moons, wool, a roller, ice and a tray for two")
	}
	cat := func(rows []string, parts []string, covers ...string) bool {
		l := MarblesLevel{Rows: rows, Parts: parts, Covers: covers, Lanes: []string{"111222"}}
		return validMarbles(l.Rows, l.Parts, l.Covers, l.Lanes, 9) && l.playable()
	}
	if !cat([]string{"12.", "..."}, nil, "n0011:>>v<") || !cat([]string{"F1"}, []string{"FF^2"}, "p0011:1") {
		t.Fatal("refused a cat")
	}
	if cat([]string{"12"}, nil, "n0011:<") || cat([]string{"12"}, nil, "n0011:><") || cat([]string{"12#"}, nil, "n0011:>>") || cat([]string{"12."}, nil, "n0011:>", "n2011:<") ||
		cat([]string{"AB."}, []string{"A1=B", "B2=A"}, "n2011:<") || cat([]string{"F1."}, []string{"FF^2"}, "n1011:<") || cat([]string{"12"}, nil, "n0011:>", "p1011:3") {
		t.Fatal("took a cat that has no way")
	}
	for name, change := range map[string]func(l *MarblesLevel){
		"a cat at rest":        func(l *MarblesLevel) { l.Covers = []string{"n0011:"} },
		"a cat too far":        func(l *MarblesLevel) { l.Covers = []string{"n0011:>>>>>>>>"} },
		"no rows":              func(l *MarblesLevel) { l.Rows = nil },
		"empty rows":           func(l *MarblesLevel) { l.Rows = []string{"", ""} },
		"an unknown cell":      func(l *MarblesLevel) { l.Rows[1] = "10." },
		"rows of two sizes":    func(l *MarblesLevel) { l.Rows[1] = "12" },
		"too many rows":        func(l *MarblesLevel) { l.Rows, l.Parts = slices.Repeat([]string{"1"}, 9), nil },
		"too long rows":        func(l *MarblesLevel) { l.Rows, l.Parts = []string{"111111111"}, nil },
		"a letter unexplained": func(l *MarblesLevel) { l.Parts = nil },
		"a letter twice":       func(l *MarblesLevel) { l.Parts = []string{"A1", "A2"} },
		"a part it can't read": func(l *MarblesLevel) { l.Parts = []string{"A1*?"} },
		"a chest with ten":     func(l *MarblesLevel) { l.Parts = []string{"AF!1234512345"} },
		"an unknown cover":     func(l *MarblesLevel) { l.Covers = []string{"x0011:1"} },
		"a plate until none":   func(l *MarblesLevel) { l.Covers = []string{"p0011:0"} },
		"a third key":          func(l *MarblesLevel) { l.Covers = []string{"l0011:3"} },
		"a gate ajar":          func(l *MarblesLevel) { l.Covers = []string{"d0011:1"} },
		"a parcel of none":     func(l *MarblesLevel) { l.Covers = []string{"k0011:30"} },
		"a bolt sideways":      func(l *MarblesLevel) { l.Covers = []string{"b0021:^"} },
		"a floor too small":    func(l *MarblesLevel) { l.Covers = []string{"s0021:12/1"} },
		"five floors":          func(l *MarblesLevel) { l.Covers = []string{"s0011:1/1/1/1/1"} },
		"a roller askew":       func(l *MarblesLevel) { l.Covers = []string{"r0022:^"} },
		"two colours in all":   func(l *MarblesLevel) { l.Parts = []string{"A1+2"} },
		"a fourth wool":        func(l *MarblesLevel) { l.Lanes[0] = "D1" },
		"half a colour":        func(l *MarblesLevel) { l.Lanes[0] = "1/" },
		"a tray it can't":      func(l *MarblesLevel) { l.Lanes[0] = "1?" },
		"six lanes":            func(l *MarblesLevel) { l.Lanes = slices.Repeat([]string{"1"}, 6) },
		"too many trays":       func(l *MarblesLevel) { l.Lanes[0] = strings.Repeat("1", 721) },
		"no room":              func(l *MarblesLevel) { l.Room = 1 },
		"too much room":        func(l *MarblesLevel) { l.Room = 15 },
	} {
		l := marblesDraft(levelA)
		if change(&l); l.valid() {
			t.Errorf("took %s", name)
		}
	}
}

// The server's idea of a level is the app's: every level of the campaign could be shared.
func TestMarblesTakesTheCampaign(t *testing.T) {
	raw, err := fs.ReadFile(catalog.Embedded, "marbles.json")
	if err != nil {
		t.Fatal(err)
	}
	var levels []MarblesLevel
	if err := json.Unmarshal(raw, &levels); err != nil || len(levels) == 0 {
		t.Fatalf("%d levels, %v", len(levels), err)
	}
	for _, l := range levels {
		if !validMarbles(l.Rows, l.Parts, l.Covers, l.Lanes, l.Room) || !l.playable() {
			t.Errorf("refused %s", l.ID)
		}
	}
	// and it knows every extra
	var extras []struct{ Features []string }
	json.Unmarshal(raw, &extras)
	used := map[string]bool{}
	for _, l := range extras {
		for _, f := range l.Features {
			used[f] = true
			if !slices.Contains(marblesFeatures, f) {
				t.Fatalf("does not know %q", f)
			}
		}
	}
	if len(used) != len(marblesFeatures) {
		t.Errorf("%d of %d extras in the campaign", len(used), len(marblesFeatures))
	}
}

func TestMarblesDraftsSyncAndPublish(t *testing.T) {
	d := database(t)
	u := user(t, d, "1")
	bad := marblesDraft(levelB)
	bad.Room = 0
	first := marblesDraft(levelA)
	got, err := SyncMarbles(ctx, d, u, []MarblesLevel{first, bad})
	if err != nil {
		t.Fatal(err)
	}
	if len(got) != 1 || got[0].Name != "Belt" || !slices.Equal(got[0].Parts, first.Parts) || !slices.Equal(got[0].Covers, first.Covers) ||
		!slices.Equal(got[0].Lanes, first.Lanes) || got[0].Room != 6 || got[0].Check.Par != 6 || !slices.Equal(got[0].Check.Features, []string{"hidden", "plate"}) {
		t.Fatalf("synced %+v", got)
	}
	// another game's sync neither sees nor changes it
	if escape, _ := MineEscape(ctx, d, u); len(escape) != 0 {
		t.Fatalf("a Marbles level among Escape's: %+v", escape)
	}

	unchecked := marblesDraft(levelA)
	unchecked.Check = MarblesCheck{Status: "unsolvable"}
	if _, err := PublishMarbles(ctx, d, u, unchecked); !errors.Is(err, ErrUnchecked) {
		t.Fatalf("published without a solution: %v", err)
	}
	l := marblesDraft(levelA)
	l.Author = "Ann"
	p, err := PublishMarbles(ctx, d, u, l)
	if err != nil || p.Published == "" {
		t.Fatalf("publish: %+v %v", p, err)
	}
	if _, err := PublishMarbles(ctx, d, u, l); err != nil {
		t.Fatalf("the same level again: %v", err)
	}
	// the same board with another belt is another level
	changed := marblesDraft(levelA)
	changed.Room = 7
	if _, err := PublishMarbles(ctx, d, u, changed); !errors.Is(err, ErrPublished) {
		t.Fatalf("a published level changed: %v", err)
	}
	if _, err := PublishMarbles(ctx, d, user(t, d, "2"), l); !errors.Is(err, ErrNotYours) {
		t.Fatalf("someone else's level: %v", err)
	}

	all, err := ListMarbles(ctx, d)
	if err != nil || len(all) != 1 || all[0].Author != "Ann" || all[0].Par != 6 || all[0].Room != 6 || !slices.Equal(all[0].Lanes, l.Lanes) {
		t.Fatalf("shared %+v %v", all, err)
	}
	raw, _ := json.Marshal(all[0])
	if !strings.Contains(string(raw), `"covers":["p0121:3"]`) || !strings.Contains(string(raw), `"features":["hidden","plate"]`) {
		t.Fatalf("shared as %s", raw)
	}
	var collection, hash string
	d.QueryRow(`SELECT collection, layout_hash FROM levels WHERE id = ?`, levelA).Scan(&collection, &hash)
	if collection != "marbles-community" || hash != catalog.LayoutHash(l.Rows, catalog.MarblesHashParts(l.Parts, l.Covers, l.Lanes, l.Room)...) {
		t.Fatalf("stored in %q as %q", collection, hash)
	}
}

func TestMarblesSharesOnlyWhatCanBePlayed(t *testing.T) {
	d := database(t)
	u := user(t, d, "1")
	for name, change := range map[string]func(l *MarblesLevel){
		"no boxes":            func(l *MarblesLevel) { l.Rows, l.Parts, l.Covers, l.Lanes = []string{"..."}, nil, nil, nil },
		"no trays":            func(l *MarblesLevel) { l.Lanes = nil },
		"a tray too many":     func(l *MarblesLevel) { l.Lanes[0] += "1" },
		"trays of others":     func(l *MarblesLevel) { l.Lanes[1] = "11333" },
		"a part nowhere":      func(l *MarblesLevel) { l.Parts = append(l.Parts, "B1") },
		"a part twice":        func(l *MarblesLevel) { l.Rows[0] = "#AA" },
		"a cover off the end": func(l *MarblesLevel) { l.Covers = []string{"p1131:3"} },
		"a cover over a wall": func(l *MarblesLevel) { l.Covers = []string{"p0021:3"} },
		"half a box of none":  func(l *MarblesLevel) { l.Rows[1] = "-21" },
		"covers on covers":    func(l *MarblesLevel) { l.Covers = []string{"p0121:3", "g1111:2"} },
	} {
		l := marblesDraft(levelA)
		change(&l)
		if _, err := SyncMarbles(ctx, d, u, []MarblesLevel{l}); err != nil {
			t.Fatal(err)
		}
		if !l.valid() {
			t.Errorf("%s is no draft", name)
		}
		if _, err := PublishMarbles(ctx, d, u, l); !errors.Is(err, ErrInvalid) {
			t.Errorf("published %s: %v", name, err)
		}
	}
}

// Trays are counted as in core/board.js: a doubler counts for every box above it, however high, and no big box is above one.
func TestMarblesCountsBoxesAboveADoublerTwice(t *testing.T) {
	for _, c := range []struct {
		rows  []string
		lanes string
		ok    bool
	}{
		{[]string{"1#", "2#", "=="}, "111111222222", true},
		{[]string{"1#", "2#", "=="}, "111222222", false}, // the rule until 1.14.0
		{[]string{"12", "#.", "=="}, "111111222222", true},
		{[]string{"1#", "==", "=="}, "111111111111", true},
		{[]string{"123", "#=#"}, "111222222333", true}, // as wide as one likes
		{[]string{"123", "==="}, "111111222222333333", true},
		{[]string{"1-", "22", "=="}, "111111222222222222", false},
	} {
		if got := (MarblesLevel{Rows: c.rows, Lanes: []string{c.lanes}}).playable(); got != c.ok {
			t.Errorf("%v with %s: %v", c.rows, c.lanes, got)
		}
	}
}

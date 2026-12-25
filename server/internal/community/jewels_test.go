package community

import (
	"encoding/json"
	"errors"
	"strings"
	"testing"

	"github.com/MaSch0212/games/server/internal/accounts"
	"github.com/MaSch0212/games/server/internal/games"
)

func at(n int) *int { return &n }

func swap(a, b int) JewelsMove { return JewelsMove{Kind: "swap", A: at(a), B: at(b)} }
func turn(n int) JewelsMove    { return JewelsMove{Kind: "turn", At: at(n)} }

// jewelsLevelOK is a board of 4 × 3 with a solution, ready to publish.
func jewelsLevelOK(id string) JewelsLevel {
	return JewelsLevel{ID: id, Name: "Shine", Author: "Ann", Rows: []string{"a.*xK.##", "beP.S2__", "cAdt*.*."}, Frost: []string{"0120", "0000", "1000"},
		Colors: 5, Seed: 4294967295, Goals: JewelsGoals{Collect: map[string]int{"a": 12}, Frost: true, Keys: true}, UpdatedAt: 10,
		Check: JewelsCheck{Status: "ok", Moves: 9, Craft: 4, Stars: []int{1, 600, 800}, Tier: 2, Label: "Medium", Features: []string{"frost"},
			Solution: []JewelsMove{swap(0, 1), swap(1, 5)}}}
}

func TestJewelsBoards(t *testing.T) {
	for name, change := range map[string]func(*JewelsLevel){
		"as it is":           func(*JewelsLevel) {},
		"no frost":           func(l *JewelsLevel) { l.Frost = nil },
		"the smallest board": func(l *JewelsLevel) { l.Rows, l.Frost = []string{"a.a.a.", "######", "______"}, nil },
		"the largest board": func(l *JewelsLevel) {
			l.Rows, l.Frost = strings.Split(strings.TrimSpace(strings.Repeat(strings.Repeat("*Z", 9)+"\n", 9)), "\n"), nil
		},
		"no goal yet": func(l *JewelsLevel) { l.Goals = JewelsGoals{} },
		"lanterns":    func(l *JewelsLevel) { l.Rows[1], l.Goals = "bl*lS2__", JewelsGoals{Lanterns: 9} },
		"stones":      func(l *JewelsLevel) { l.Rows[1], l.Goals = "beP.S2__", JewelsGoals{Stones: true} },
		"treasure":    func(l *JewelsLevel) { l.Rows[1], l.Goals = "beP.T2__", JewelsGoals{Treasure: true} },
	} {
		l := jewelsLevelOK(levelA)
		if change(&l); !l.valid() {
			t.Errorf("%s: refused %+v", name, l)
		}
	}
	for name, change := range map[string]func(*JewelsLevel){
		"no rows":  func(l *JewelsLevel) { l.Rows, l.Frost = nil, nil },
		"two rows": func(l *JewelsLevel) { l.Rows, l.Frost = l.Rows[:2], nil },
		"ten rows": func(l *JewelsLevel) {
			l.Rows, l.Frost = strings.Split(strings.Repeat("a.a.a.\n", 9)+"a.a.a.", "\n"), nil
		},
		"two cells a row":          func(l *JewelsLevel) { l.Rows, l.Frost = []string{"a.a.", "a.a.", "a.a."}, nil },
		"ten cells a row":          func(l *JewelsLevel) { r := strings.Repeat("a.", 10); l.Rows, l.Frost = []string{r, r, r}, nil },
		"half a cell":              func(l *JewelsLevel) { l.Rows[1] = "beP.S2_" },
		"rows of other lengths":    func(l *JewelsLevel) { l.Rows[1] = "beP.S2" },
		"an unknown jewel":         func(l *JewelsLevel) { l.Rows[1] = "h.P.S2__" },
		"an unknown mark":          func(l *JewelsLevel) { l.Rows[1] = "bzP.S2__" },
		"a stone of four hits":     func(l *JewelsLevel) { l.Rows[1] = "beP.S4__" },
		"a chained key":            func(l *JewelsLevel) { l.Rows[1] = "beKxS2__" },
		"half a gap":               func(l *JewelsLevel) { l.Rows[1] = "beP.S2#." },
		"a line break in a row":    func(l *JewelsLevel) { l.Rows[1] = "beP.S2_\n" },
		"beyond ASCII":             func(l *JewelsLevel) { l.Rows[1] = "beP.S2é" },
		"no jewel":                 func(l *JewelsLevel) { l.Rows, l.Frost = []string{"####__", "S1K.__", "______"}, nil },
		"frost of fewer rows":      func(l *JewelsLevel) { l.Frost = l.Frost[:2] },
		"frost of other width":     func(l *JewelsLevel) { l.Frost[1] = "000" },
		"frost of three layers":    func(l *JewelsLevel) { l.Frost[1] = "0030" },
		"two colours":              func(l *JewelsLevel) { l.Colors = 2 },
		"eight colours":            func(l *JewelsLevel) { l.Colors = 8 },
		"a negative seed":          func(l *JewelsLevel) { l.Seed = -1 },
		"a seed past 32 bits":      func(l *JewelsLevel) { l.Seed = 1 << 32 },
		"negative points":          func(l *JewelsLevel) { l.Goals.Points = -1 },
		"too many points":          func(l *JewelsLevel) { l.Goals.Points = maxPoints + 1 },
		"collecting no colour":     func(l *JewelsLevel) { l.Goals.Collect = map[string]int{"h": 5} },
		"collecting two at once":   func(l *JewelsLevel) { l.Goals.Collect = map[string]int{"ab": 5} },
		"collecting nothing":       func(l *JewelsLevel) { l.Goals.Collect = map[string]int{"a": 0} },
		"collecting without end":   func(l *JewelsLevel) { l.Goals.Collect = map[string]int{"a": maxCollect + 1} },
		"lanterns without end":     func(l *JewelsLevel) { l.Goals.Lanterns = maxCollect + 1 },
		"fewer than no lanterns":   func(l *JewelsLevel) { l.Goals.Lanterns = -1 },
		"an id that is no uuid":    func(l *JewelsLevel) { l.ID = "shine" },
		"no time of the last edit": func(l *JewelsLevel) { l.UpdatedAt = 0 },
	} {
		l := jewelsLevelOK(levelA)
		if change(&l); l.valid() {
			t.Errorf("%s: took %+v", name, l)
		}
	}
}

func TestJewelsDraftsSync(t *testing.T) {
	d := database(t)
	u := user(t, d, "1")
	level := jewelsLevelOK(levelA)
	level.Name, level.Author, level.UpdatedAt = " Shine ", "", 100
	bad := jewelsLevelOK(levelB)
	bad.Colors = 9
	got := must1(SyncJewels(ctx, d, u, []JewelsLevel{level, bad}))
	level.Name = "Shine"
	sent, _ := json.Marshal([]JewelsLevel{level})
	if raw, _ := json.Marshal(got); string(raw) != string(sent) {
		t.Fatalf("got  %s\nsent %s", raw, sent)
	}
	// a newer edit wins with all that belongs to it; a broken check becomes unknown
	newer := level
	newer.Frost, newer.Turn, newer.Seed, newer.Goals, newer.UpdatedAt = nil, true, 7, JewelsGoals{Clear: true}, 200
	got = must1(SyncJewels(ctx, d, u, []JewelsLevel{newer}))
	if raw, want := must1(json.Marshal(got[0])), `{"id":"`+levelA+`","name":"Shine","rows":["a.*xK.##","beP.S2__","cAdt*.*."],"colors":5,"seed":7,"turn":true,`+
		`"goals":{"clear":true},"check":{"status":"unknown"},"updatedAt":200}`; string(raw) != want {
		t.Fatalf("got  %s\nwant %s", raw, want)
	}
	level.UpdatedAt = 150
	if got = must1(SyncJewels(ctx, d, u, []JewelsLevel{level})); got[0].Seed != 7 {
		t.Fatalf("older edit won: %+v", got[0])
	}
	if mine := must1(MineJewels(ctx, d, u)); len(mine) != 1 || mine[0].Seed != 7 {
		t.Fatalf("mine: %+v", mine)
	}
	if other := must1(MineBubbles(ctx, d, u)); len(other) != 0 {
		t.Fatalf("a Jewels level among the Bubbles ones: %+v", other)
	}
	if _, err := SyncJewels(ctx, d, u, make([]JewelsLevel, MaxLevels+1)); !errors.Is(err, ErrTooMany) {
		t.Fatalf("too many: %v", err)
	}
}

func TestJewelsPublish(t *testing.T) {
	d := database(t)
	u := user(t, d, "1")
	for name, change := range map[string]func(*JewelsLevel){
		"unsolvable":                 func(l *JewelsLevel) { l.Check = JewelsCheck{Status: "unsolvable"} },
		"fewer than no jewels":       func(l *JewelsLevel) { l.Check.Craft = -1 },
		"jewels without end":         func(l *JewelsLevel) { l.Check.Craft = maxJewelCraft + 1 },
		"no moves":                   func(l *JewelsLevel) { l.Check.Moves = 0 },
		"too many moves":             func(l *JewelsLevel) { l.Check.Moves = maxJewelMoves + 1 },
		"two stars":                  func(l *JewelsLevel) { l.Check.Stars = []int{1, 600} },
		"stars that fall":            func(l *JewelsLevel) { l.Check.Stars = []int{1, 600, 500} },
		"a star for nothing":         func(l *JewelsLevel) { l.Check.Stars = []int{0, 600, 800} },
		"stars without end":          func(l *JewelsLevel) { l.Check.Stars = []int{1, 600, maxPoints + 1} },
		"no such tier":               func(l *JewelsLevel) { l.Check.Tier = 6 },
		"no such label":              func(l *JewelsLevel) { l.Check.Label = "Odd" },
		"no solution":                func(l *JewelsLevel) { l.Check.Solution = nil },
		"a solution past the moves":  func(l *JewelsLevel) { l.Check.Solution = make([]JewelsMove, 10) },
		"a swap over a row's end":    func(l *JewelsLevel) { l.Check.Solution = []JewelsMove{swap(3, 4)} },
		"a swap of far cells":        func(l *JewelsLevel) { l.Check.Solution = []JewelsMove{swap(0, 2)} },
		"a swap off the board":       func(l *JewelsLevel) { l.Check.Solution = []JewelsMove{swap(8, 12)} },
		"a swap before the board":    func(l *JewelsLevel) { l.Check.Solution = []JewelsMove{swap(-1, 0)} },
		"half a swap":                func(l *JewelsLevel) { l.Check.Solution = []JewelsMove{{Kind: "swap", A: at(0)}} },
		"a swap with a turn's cell":  func(l *JewelsLevel) { l.Check.Solution = []JewelsMove{{Kind: "swap", A: at(0), B: at(1), At: at(0)}} },
		"an unknown move":            func(l *JewelsLevel) { l.Check.Solution = []JewelsMove{{Kind: "hop", A: at(0), B: at(1)}} },
		"a turn in a level of swaps": func(l *JewelsLevel) { l.Check.Solution = []JewelsMove{turn(0)} },
		"a swap in a level of turns": func(l *JewelsLevel) { l.Turn = true },
		"a turn over a row's end":    func(l *JewelsLevel) { l.Turn, l.Check.Solution = true, []JewelsMove{turn(3)} },
		"a turn below the board":     func(l *JewelsLevel) { l.Turn, l.Check.Solution = true, []JewelsMove{turn(8)} },
	} {
		l := jewelsLevelOK(levelA)
		change(&l)
		if _, err := PublishJewels(ctx, d, u, l); !errors.Is(err, ErrUnchecked) {
			t.Errorf("%s: %v", name, err)
		}
	}
	for name, change := range map[string]func(*JewelsLevel){
		"invalid rows":               func(l *JewelsLevel) { l.Rows = []string{"a."} },
		"no goal":                    func(l *JewelsLevel) { l.Goals = JewelsGoals{} },
		"keys to drop but none":      func(l *JewelsLevel) { l.Rows[0] = "a.*xa.##" },
		"lanterns to catch but none": func(l *JewelsLevel) { l.Goals.Lanterns = 5 },
		"stones to break but none":   func(l *JewelsLevel) { l.Rows[1], l.Goals = "beP.a.__", JewelsGoals{Stones: true} },
		"chains to open but none":    func(l *JewelsLevel) { l.Rows[0], l.Goals = "a.*.K.##", JewelsGoals{Chains: true} },
		"treasure to find but none":  func(l *JewelsLevel) { l.Goals.Treasure = true },
		"frost to clear but none":    func(l *JewelsLevel) { l.Frost = nil },
		"frost only where no cell":   func(l *JewelsLevel) { l.Frost = []string{"0001", "0000", "0000"} },
	} {
		l := jewelsLevelOK(levelA)
		change(&l)
		if _, err := PublishJewels(ctx, d, u, l); !errors.Is(err, ErrInvalid) {
			t.Errorf("%s: %v", name, err)
		}
	}
	turned := jewelsLevelOK(levelB)
	turned.Turn, turned.Check.Solution = true, []JewelsMove{turn(0), turn(6)}
	if p, err := PublishJewels(ctx, d, u, turned); err != nil || !p.Turn || *p.Check.Solution[1].At != 6 {
		t.Fatalf("a level of turns: %+v %v", p, err)
	}

	level := jewelsLevelOK(levelA)
	p, err := PublishJewels(ctx, d, u, level)
	if err != nil || p.Published == "" || p.Author != "Ann" {
		t.Fatalf("publish: %+v %v", p, err)
	}
	again := jewelsLevelOK(levelA)
	again.Name = "Other"
	if p, err := PublishJewels(ctx, d, u, again); err != nil || p.Name != "Shine" {
		t.Fatalf("publishing again should change nothing: %+v %v", p, err)
	}
	again.Goals.Collect = map[string]int{"a": 1}
	if _, err := PublishJewels(ctx, d, u, again); !errors.Is(err, ErrPublished) {
		t.Fatalf("changed the goals of a published level: %v", err)
	}
	if _, err := PublishJewels(ctx, d, user(t, d, "2"), level); !errors.Is(err, ErrNotYours) {
		t.Fatalf("another player published it: %v", err)
	}
	if _, err := PublishJewels(ctx, d, u, jewelsLevelOK(campaign)); !errors.Is(err, ErrNotYours) {
		t.Fatalf("a campaign level was taken over: %v", err)
	}

	list := must1(ListJewels(ctx, d))
	if len(list) != 2 {
		t.Fatalf("list: %+v", list)
	}
	raw, _ := json.Marshal(list[0])
	want := `{"id":"` + levelA + `","name":"Shine","author":"Ann","rows":["a.*xK.##","beP.S2__","cAdt*.*."],"frost":["0120","0000","1000"],` +
		`"colors":5,"seed":4294967295,"goals":{"collect":{"a":12},"frost":true,"keys":true},"moves":9,"craft":4,"stars":[1,600,800],"tier":2,"label":"Medium",` +
		`"features":["frost"],"solution":[{"kind":"swap","a":0,"b":1},{"kind":"swap","a":1,"b":5}],"publishedAt":"` + p.Published + `"}`
	if string(raw) != want {
		t.Fatalf("listed %s\nwant   %s", raw, want)
	}
	var data string
	d.QueryRow(`SELECT data FROM levels WHERE id = ? AND collection = 'jewels-community' AND active = 1`, levelA).Scan(&data)
	if data != want {
		t.Fatalf("levels.data %s", data)
	}
	if other := must1(ListBubbles(ctx, d)); len(other) != 0 {
		t.Fatalf("a Jewels level shared as Bubbles: %+v", other)
	}
	progress, err := accounts.MergeGame(ctx, d, u, games.Jewels, accounts.Progress{Best: map[string]int{levelA: 700}})
	if err != nil || progress.Best[levelA] != 700 {
		t.Fatalf("progress: %+v %v", progress, err)
	}

	// deleting the account takes them off the list
	if err := accounts.Delete(ctx, d, u); err != nil {
		t.Fatal(err)
	}
	var active int
	d.QueryRow(`SELECT COUNT(*) FROM levels WHERE collection = 'jewels-community' AND active = 1`).Scan(&active)
	if list := must1(ListJewels(ctx, d)); len(list) != 0 || active != 0 {
		t.Fatalf("still shared: %+v, %d active", list, active)
	}
}

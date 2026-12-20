package community

import (
	"encoding/json"
	"errors"
	"strings"
	"testing"

	"github.com/MaSch0212/games/server/internal/accounts"
	"github.com/MaSch0212/games/server/internal/catalog"
	"github.com/MaSch0212/games/server/internal/games"
)

// Hive's own levels

var (
	comb      = []string{".eh.", "eHhe", ".ee."}
	combMarks = []string{".n..", "c.r.", ".qa."}
	combLines = []HiveLine{{X: 1, Y: 0, Dir: "s", Mod: ""}, {X: 0, Y: 1, Dir: "se", Mod: "c"}}
	hiveOK    = HiveCheck{Status: "ok", Tier: 3, Label: "Hard", Stars: []int{2, 1}, Par: 120, Features: []string{"count", "lineRun", "nope"}}
)

func TestHiveCombs(t *testing.T) {
	if !validHive("", comb, combMarks, nil, combLines) {
		t.Fatal("refused a comb")
	}
	for name, c := range map[string]struct {
		rows, marks []string
		lines       []HiveLine
	}{
		"no rows":           {nil, nil, nil},
		"only gaps":         {[]string{"..."}, []string{"..."}, nil},
		"an unknown cell":   {[]string{"eX"}, []string{"n."}, nil},
		"an unknown mark":   {[]string{"eh"}, []string{"z."}, nil},
		"marks too short":   {[]string{"eh", "he"}, []string{"n."}, nil},
		"rows of two sizes": {[]string{"eh", "h"}, []string{"n.", "."}, nil},
		"too wide":          {[]string{strings.Repeat("e", 34)}, []string{strings.Repeat("n", 34)}, nil},
		"a line on a gap":   {comb, combMarks, []HiveLine{{X: 0, Y: 0, Dir: "s"}}},
		"a line outside":    {comb, combMarks, []HiveLine{{X: 9, Y: 0, Dir: "s"}}},
		"a bad direction":   {comb, combMarks, []HiveLine{{X: 1, Y: 0, Dir: "n"}}},
		"a bad kind":        {comb, combMarks, []HiveLine{{X: 1, Y: 0, Dir: "s", Mod: "q"}}},
	} {
		if validHive("", c.rows, c.marks, nil, c.lines) {
			t.Errorf("took %s", name)
		}
	}
}

func TestHiveDraftsSyncAndPublish(t *testing.T) {
	d := database(t)
	u := user(t, d, "1")
	var lines []HiveLine
	if err := json.Unmarshal([]byte(`[[1,0,"s",""],[0,1,"se","c"]]`), &lines); err != nil || len(lines) != 2 || lines[1] != combLines[1] {
		t.Fatalf("lines from JSON: %+v %v", lines, err)
	}
	got, err := SyncHive(ctx, d, u, []HiveLevel{
		{ID: levelA, Name: " Comb ", Rows: comb, Marks: combMarks, Lines: lines, Check: hiveOK, UpdatedAt: 100},
		{ID: levelB, Rows: comb, Marks: combMarks[:2], UpdatedAt: 100}, // marks missing
	})
	if err != nil {
		t.Fatal(err)
	}
	if len(got) != 1 || got[0].Name != "Comb" || got[0].W != 4 || got[0].H != 3 || len(got[0].Lines) != 2 || got[0].Check.Stars[0] != 2 ||
		len(got[0].Check.Features) != 2 {
		t.Fatalf("first sync: %+v", got)
	}
	raw, _ := json.Marshal(got[0])
	want := `{"id":"` + levelA + `","name":"Comb","w":4,"h":3,"rows":[".eh.","eHhe",".ee."],"marks":[".n..","c.r.",".qa."],"lines":[[1,0,"s",""],[0,1,"se","c"]],` +
		`"check":{"status":"ok","tier":3,"label":"Hard","stars":[2,1],"par":120,"features":["count","lineRun"]},"updatedAt":100}`
	if string(raw) != want {
		t.Fatalf("got  %s\nwant %s", raw, want)
	}
	if mine, _ := MineBubbles(ctx, d, u); len(mine) != 0 {
		t.Fatalf("a Hive level among the Bubbles ones: %+v", mine)
	}

	level := HiveLevel{ID: levelA, Name: "Comb", Author: "Ann", Rows: comb, Marks: combMarks, Lines: combLines, Check: hiveOK, UpdatedAt: 110}
	for _, c := range []HiveCheck{
		{Status: "unsolvable"},
		{Status: "ok", Tier: 3, Label: "Hard", Stars: []int{2}, Par: 120},      // one star line
		{Status: "ok", Tier: 3, Label: "Hard", Stars: []int{1, 2}, Par: 120},   // three stars for more mistakes than two
		{Status: "ok", Tier: 3, Label: "Hard", Stars: []int{2, 1}, Par: 0},     // no par
		{Status: "ok", Tier: 0, Label: "Hard", Stars: []int{2, 1}, Par: 120},   // no tier
		{Status: "ok", Tier: 3, Label: "Tricky", Stars: []int{2, 1}, Par: 120}, // no such label
	} {
		l := level
		l.Check = c
		if _, err := PublishHive(ctx, d, u, l); !errors.Is(err, ErrUnchecked) {
			t.Fatalf("published with %+v: %v", c, err)
		}
	}
	p, err := PublishHive(ctx, d, u, level)
	if err != nil || p.Published == "" || p.Author != "Ann" {
		t.Fatalf("publish: %+v %v", p, err)
	}
	other := level
	other.Lines = combLines[:1]
	if _, err := PublishHive(ctx, d, u, other); !errors.Is(err, ErrPublished) {
		t.Fatalf("changed the lines of a published level: %v", err)
	}
	if _, err := PublishBubbles(ctx, d, u, BubblesLevel{ID: levelA, Rows: board, Check: bubbleOK, UpdatedAt: 999}); !errors.Is(err, ErrNotYours) {
		t.Fatalf("a Hive id published for Bubbles: %v", err)
	}
	list, err := ListHive(ctx, d)
	if err != nil || len(list) != 1 || list[0].W != 4 || len(list[0].Lines) != 2 || list[0].Label != "Hard" || list[0].Par != 120 {
		t.Fatalf("list: %+v %v", list, err)
	}
	var data string
	d.QueryRow(`SELECT data FROM levels WHERE id = ? AND collection = 'hive-community' AND active = 1`, levelA).Scan(&data)
	if raw, _ := json.Marshal(list[0]); data != string(raw) {
		t.Fatalf("levels.data %s, listed %s", data, raw)
	}
	// progress on it is Hive progress (a win without a mistake too)
	progress, err := accounts.MergeGame(ctx, d, user(t, d, "2"), games.Hive, accounts.Progress{Best: map[string]int{levelA: 0}})
	if b, ok := progress.Best[levelA]; err != nil || !ok || b != 0 {
		t.Fatalf("progress: %+v %v", progress, err)
	}
	// deleting the account takes it off the list
	if err := accounts.Delete(ctx, d, u); err != nil {
		t.Fatal(err)
	}
	if list, _ := ListHive(ctx, d); len(list) != 0 {
		t.Fatalf("still shared: %+v", list)
	}
}

func TestHivePatches(t *testing.T) {
	for name, p := range map[string][]string{
		"none":     nil,
		"one":      {"..a.", "..a.", "...."},
		"touching": {".ab.", ".ab.", "...."},
	} {
		if !validHivePatches("", comb, nil, p) {
			t.Errorf("refused %s", name)
		}
	}
	for name, p := range map[string][]string{
		"split":        {".a..", "...a", "...."},
		"one cell":     {".a..", "....", "...."},
		"on a gap":     {"a...", "a...", "...."},
		"short row":    {"..a", "..a", "..."},
		"too few rows": {"..a.", "..a."},
		"a digit":      {"..1.", "..1.", "...."},
	} {
		if validHivePatches("", comb, nil, p) {
			t.Errorf("took %s", name)
		}
	}
}

func TestHivePatchesKept(t *testing.T) {
	l := HiveLevel{ID: "00000000-0000-4000-8000-000000000001", Name: "p", Rows: comb, Marks: combMarks, Lines: combLines,
		Patches: []string{"..a.", "..a.", "...."}, Check: hiveOK, UpdatedAt: 1}
	if !l.valid() {
		t.Fatal("refused a level with a patch")
	}
	back := hiveLevel(l.record())
	if strings.Join(back.Patches, "/") != "..a./..a./...." || strings.Join(hiveShared(back).Patches, "/") != "..a./..a./...." {
		t.Fatalf("patches lost: %v", back.Patches)
	}
	l.Patches = []string{".a..", "....", "...."}
	if l.valid() {
		t.Fatal("took a one-cell patch")
	}
	plain := hiveLevel(HiveLevel{ID: l.ID, Rows: comb, Marks: combMarks, UpdatedAt: 1}.record())
	if raw, _ := json.Marshal(plain); strings.Contains(string(raw), "patches") {
		t.Fatalf("a level without patches says patches: %s", raw)
	}
}

func TestHiveCheckKeepsPatchFeature(t *testing.T) {
	c := HiveCheck{Status: "ok", Tier: 2, Label: "Medium", Stars: []int{1, 0}, Par: 60, Features: []string{"count", "patch", "nope"}}.clean()
	if strings.Join(c.Features, ",") != "count,patch" {
		t.Fatalf("features %v", c.Features)
	}
}

// all cells empty with a count: n on cells, '.' on gaps
func countMarks(rows []string) []string {
	out := make([]string, len(rows))
	for i, r := range rows {
		out[i] = strings.Map(func(c rune) rune {
			if c == '.' {
				return '.'
			}
			return 'n'
		}, r)
	}
	return out
}

func TestHiveOctagons(t *testing.T) {
	oct := []string{"e.e", ".e.", "e.E"}
	ok := func(rows []string, lines ...HiveLine) bool {
		return validHive("oct", rows, countMarks(rows), nil, lines)
	}
	if !ok(oct) {
		t.Fatal("refused octagons")
	}
	if ok([]string{"ee.", ".e.", "e.e"}) {
		t.Error("took a cell at mixed parity")
	}
	wide := strings.Repeat("e.", 15)[:29]
	if !ok([]string{wide}) || ok([]string{wide + ".e"}) {
		t.Error("29 wide is the most")
	}
	for _, l := range []HiveLine{{X: 0, Y: 0, Dir: "e"}, {X: 0, Y: 0, Dir: "s"}, {X: 1, Y: 1, Dir: "se"}, {X: 1, Y: 1, Dir: "sw", Mod: "c"}} {
		if !ok(oct, l) {
			t.Errorf("refused the line %v", l)
		}
	}
	for _, l := range []HiveLine{{X: 1, Y: 1, Dir: "s"}, {X: 1, Y: 1, Dir: "e"}, {X: 0, Y: 0, Dir: "x"}, {X: 1, Y: 0, Dir: "s"}} {
		if ok(oct, l) {
			t.Errorf("took the line %v", l)
		}
	}
	if validHive("hex", comb, combMarks, nil, nil) || validHive("tri", comb, combMarks, nil, nil) {
		t.Error("took an unknown tiling")
	}
}

func TestHiveBlocks(t *testing.T) {
	ok := func(rows, marks, blocks []string, lines ...HiveLine) bool {
		return validHive("blocks", rows, marks, blocks, lines)
	}
	e3 := []string{"eee", "eee"}
	if !ok(e3, []string{"n.n", "..n"}, []string{"aa.", "aa."}) {
		t.Fatal("refused a 2×2 block")
	}
	for name, c := range map[string]struct{ rows, marks, blocks []string }{
		"a clue on a unit not its anchor": {e3, []string{"nnn", "..n"}, []string{"aa.", "aa."}},
		"an L":                            {e3, []string{"n.n", ".nn"}, []string{"aa.", "a.."}},
		"4 × 1":                           {[]string{"eeee"}, []string{"n..."}, []string{"aaaa"}},
		"a letter on one unit":            {[]string{"eee"}, []string{"nnn"}, []string{"a.."}},
		"a block over a gap":              {[]string{"e.e"}, []string{"n.n"}, []string{"aa."}},
		"two states in a block":           {[]string{"eh"}, []string{"n."}, []string{"aa"}},
		"blocks of the wrong height":      {e3, []string{"n.n", "..n"}, []string{"aa."}},
		"no blocks":                       {e3, []string{"n.n", "..n"}, nil},
	} {
		if ok(c.rows, c.marks, c.blocks) {
			t.Errorf("took %s", name)
		}
	}
	if !ok(e3, []string{"n..", "..."}, []string{"aaa", "aaa"}) {
		t.Error("refused a 3×2 block")
	}
	if !ok([]string{"eeeee"}, []string{"n.n.."}, []string{"aa.aa"}[:1]) || !ok([]string{"eeeee"}, []string{"n.nn."}, []string{"aa.bb"}) {
		t.Error("refused blocks apart, or touching ones with letters of their own")
	}
	if ok([]string{"eeee"}, []string{"n.n."}, []string{"aaaa"}) {
		t.Error("took two blocks of one letter that touch")
	}
	if !ok(e3, []string{"n.n", "..n"}, []string{"aa.", "aa."}, HiveLine{X: 0, Y: 0, Dir: "e"}, HiveLine{X: 2, Y: 0, Dir: "s"}) {
		t.Error("refused lines along a row and a column")
	}
	if ok(e3, []string{"n.n", "..n"}, []string{"aa.", "aa."}, HiveLine{X: 0, Y: 0, Dir: "se"}) {
		t.Error("took a diagonal line on blocks")
	}
}

func TestHiveTilingPatches(t *testing.T) {
	oct := []string{"e.e", ".e.", "e.e"}
	for _, p := range [][]string{{"a.a", ".a.", "..."}, {"a.a", "...", "..."}, {"a..", "...", "a.."}} {
		if !validHivePatches("oct", oct, nil, p) {
			t.Errorf("refused the octagon patch %v", p)
		}
	}
	if validHivePatches("oct", oct, nil, []string{"a..", "...", "..a"}) {
		t.Error("took two octagons that do not touch as one patch")
	}
	rows, blocks := []string{"eee", "eee", "eee"}, []string{"aa.", "aa.", "..."}
	// as web/src/hive/core: a block's patch letter sits on its top-left unit only
	if validHivePatches("blocks", rows, blocks, []string{"p..", "...", "..."}) {
		t.Error("took a patch of one block")
	}
	if !validHivePatches("blocks", rows, blocks, []string{"p..", "...", "..p"}) {
		t.Error("refused a block and the cell at its corner")
	}
	if !validHivePatches("blocks", rows, blocks, []string{"p.p", "...", "..."}) {
		t.Error("refused a block and the cell beside its other unit")
	}
	if validHivePatches("blocks", rows, blocks, []string{"pp.", "pp.", "..p"}) {
		t.Error("took a patch letter on a unit that is not the block's top-left one")
	}
}

func TestHiveTilingKept(t *testing.T) {
	d := database(t)
	u := user(t, d, "1")
	oct := []string{"e.e", ".h.", "e.E"}
	octLevel := HiveLevel{ID: levelA, Name: "Octagons", Tiling: "oct", Rows: oct, Marks: countMarks(oct),
		Lines: []HiveLine{{X: 0, Y: 0, Dir: "e"}}, Check: hiveOK, UpdatedAt: 100}
	rows := []string{"eee", "eee"}
	blockLevel := HiveLevel{ID: levelB, Name: "Blocks", Tiling: "blocks", Rows: rows, Marks: []string{"n.n", "..n"},
		Blocks: []string{"aa.", "aa."}, Patches: []string{"p..", "..p"}, Check: hiveOK, UpdatedAt: 100}
	got, err := SyncHive(ctx, d, u, []HiveLevel{octLevel, blockLevel})
	if err != nil || len(got) != 2 {
		t.Fatalf("sync: %+v %v", got, err)
	}
	mine, _ := MineHive(ctx, d, u)
	byID := map[string]HiveLevel{}
	for _, l := range mine {
		byID[l.ID] = l
	}
	if l := byID[levelA]; l.Tiling != "oct" || l.Blocks != nil || l.Lines[0].Dir != "e" {
		t.Fatalf("octagons came back as %+v", l)
	}
	if l := byID[levelB]; l.Tiling != "blocks" || strings.Join(l.Blocks, "/") != "aa./aa." || strings.Join(l.Patches, "/") != "p../..p" {
		t.Fatalf("blocks came back as %+v", l)
	}
	blockLevel.Author = "Ann"
	if _, err := PublishHive(ctx, d, u, blockLevel); err != nil {
		t.Fatal(err)
	}
	list, _ := ListHive(ctx, d)
	if len(list) != 1 || list[0].Tiling != "blocks" || strings.Join(list[0].Blocks, "/") != "aa./aa." {
		t.Fatalf("listed %+v", list)
	}
	// the blocks are part of the level: another grid is another level
	moved := blockLevel
	moved.Blocks = []string{".aa", ".aa"}
	moved.Marks, moved.Patches = []string{"nn.", "n.."}, nil
	if !moved.valid() {
		t.Fatal("the moved blocks make no level")
	}
	if _, err := PublishHive(ctx, d, u, moved); !errors.Is(err, ErrPublished) {
		t.Fatalf("changed the blocks of a published level: %v", err)
	}
	// a hexagon level keeps as before: no tiling in what is stored
	hex := HiveLevel{ID: levelA, Rows: comb, Marks: combMarks, Lines: combLines, UpdatedAt: 1}
	if r := hex.record(); strings.Contains(r.extra, "tiling") || strings.Contains(r.extra, "blocks") {
		t.Fatalf("a hexagon level stores %s", r.extra)
	}
}

func TestHiveTilingHash(t *testing.T) {
	d := database(t)
	u := user(t, d, "1")
	rows := []string{"e.e", ".h.", "e.E"}
	base := HiveLevel{Name: "Same rows", Author: "Ann", Rows: rows, Marks: countMarks(rows), Check: hiveOK, UpdatedAt: 100}
	hex, oct := base, base
	hex.ID, oct.ID, oct.Tiling = levelA, levelB, "oct"
	for _, l := range []HiveLevel{hex, oct} {
		if _, err := PublishHive(ctx, d, u, l); err != nil {
			t.Fatal(err)
		}
	}
	hash := func(id string) (h string) {
		d.QueryRow(`SELECT layout_hash FROM levels WHERE id = ?`, id).Scan(&h)
		return
	}
	if hash(levelA) != catalog.LayoutHash(rows) || hash(levelB) == hash(levelA) {
		t.Fatalf("hashes: hexagons %s, octagons %s", hash(levelA), hash(levelB))
	}
}

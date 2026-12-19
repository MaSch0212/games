package community

import (
	"encoding/json"
	"errors"
	"strings"
	"testing"

	"github.com/MaSch0212/games/server/internal/accounts"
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
	if !validHive(comb, combMarks, combLines) {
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
		if validHive(c.rows, c.marks, c.lines) {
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
		if !validHivePatches(comb, p) {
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
		if validHivePatches(comb, p) {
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

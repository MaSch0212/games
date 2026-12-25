package community

import (
	"encoding/json"
	"errors"
	"slices"
	"strings"
	"testing"

	"github.com/MaSch0212/games/server/internal/catalog"
)

// Escape's own levels

var (
	field       = []string{"######", "#....A", "#.bb.A", "#11###"}
	fieldBlocks = []string{"......", ".AAB..", "...B..", "......"}
	fieldKinds  = []string{"A1i1", "B23h"}
	fieldExits  = []string{"A2c"}
	escapeOK    = EscapeCheck{Status: "ok", Par: 6, Tier: 2, Label: "Medium", Features: []string{"ice", "shutter", "ice", "nope"}}
)

func escapeDraft(id string) EscapeLevel {
	return EscapeLevel{ID: id, Name: " Way out ", Rows: field, Blocks: fieldBlocks, Kinds: fieldKinds, Exits: fieldExits, Check: escapeOK, UpdatedAt: 100}
}

func TestEscapeFields(t *testing.T) {
	if !validEscape(field, fieldBlocks, fieldKinds, fieldExits) {
		t.Fatal("refused a field")
	}
	if !validEscape([]string{"###", "#.#", "###"}, []string{"...", "...", "..."}, nil, nil) {
		t.Fatal("refused a draft without blocks and exits")
	}
	if !validEscape([]string{"#####", "A...B", "#####"}, []string{".....", ".CDE.", "....."}, []string{"C1k", "D0c1", "E2"}, []string{"A1i1", "B2l"}) {
		t.Fatal("refused a crate, a frozen and a locked exit")
	}
	with := func(change func(l *EscapeLevel)) EscapeLevel {
		l := escapeDraft(levelA)
		l.Rows, l.Blocks = slices.Clone(l.Rows), slices.Clone(l.Blocks)
		change(&l)
		return l
	}
	for name, l := range map[string]EscapeLevel{
		"no rows":              with(func(l *EscapeLevel) { l.Rows, l.Blocks = nil, nil }),
		"an unknown cell":      with(func(l *EscapeLevel) { l.Rows[1] = "#..!.A" }),
		"an exit unexplained":  with(func(l *EscapeLevel) { l.Exits = nil }),
		"a block unexplained":  with(func(l *EscapeLevel) { l.Kinds = l.Kinds[:1] }),
		"a letter twice":       with(func(l *EscapeLevel) { l.Kinds = []string{"A1", "B2", "A3"} }),
		"a kind it can't read": with(func(l *EscapeLevel) { l.Kinds = []string{"A9", "B2"} }),
		"an exit it can't":     with(func(l *EscapeLevel) { l.Exits = []string{"A2"} }),
		"no blocks grid":       with(func(l *EscapeLevel) { l.Blocks = nil }),
		"rows of two sizes":    with(func(l *EscapeLevel) { l.Rows[2] = "#.." }),
		"too large": with(func(l *EscapeLevel) {
			l.Rows, l.Blocks = slices.Repeat([]string{"###"}, 17), slices.Repeat([]string{"..."}, 17)
		}),
	} {
		if l.valid() {
			t.Errorf("took %s", name)
		}
	}
}

func TestEscapeDraftsSyncAndPublish(t *testing.T) {
	d := database(t)
	u := user(t, d, "1")
	bad := escapeDraft(levelB)
	bad.Blocks = bad.Blocks[:2]
	got, err := SyncEscape(ctx, d, u, []EscapeLevel{escapeDraft(levelA), bad})
	if err != nil {
		t.Fatal(err)
	}
	if len(got) != 1 || got[0].Name != "Way out" || !slices.Equal(got[0].Blocks, fieldBlocks) || !slices.Equal(got[0].Kinds, fieldKinds) ||
		!slices.Equal(got[0].Exits, fieldExits) || got[0].Check.Par != 6 || !slices.Equal(got[0].Check.Features, []string{"ice", "shutter"}) {
		t.Fatalf("synced %+v", got)
	}
	// another game's sync neither sees nor changes it
	if hive, _ := MineHive(ctx, d, u); len(hive) != 0 {
		t.Fatalf("an Escape level among Hive's: %+v", hive)
	}

	unchecked := escapeDraft(levelA)
	unchecked.Check = EscapeCheck{Status: "unsolvable"}
	if _, err := PublishEscape(ctx, d, u, unchecked); !errors.Is(err, ErrUnchecked) {
		t.Fatalf("published without a solution: %v", err)
	}
	l := escapeDraft(levelA)
	l.Author = "Ann"
	p, err := PublishEscape(ctx, d, u, l)
	if err != nil || p.Published == "" {
		t.Fatalf("publish: %+v %v", p, err)
	}
	if _, err := PublishEscape(ctx, d, u, l); err != nil {
		t.Fatalf("the same level again: %v", err)
	}
	// the same rows with other blocks are another level
	changed := escapeDraft(levelA)
	changed.Kinds = []string{"A1", "B2"}
	if _, err := PublishEscape(ctx, d, u, changed); !errors.Is(err, ErrPublished) {
		t.Fatalf("a published level changed: %v", err)
	}
	if _, err := PublishEscape(ctx, d, user(t, d, "2"), l); !errors.Is(err, ErrNotYours) {
		t.Fatalf("someone else's level: %v", err)
	}

	all, err := ListEscape(ctx, d)
	if err != nil || len(all) != 1 || all[0].Author != "Ann" || all[0].Par != 6 || !slices.Equal(all[0].Blocks, fieldBlocks) {
		t.Fatalf("shared %+v %v", all, err)
	}
	raw, _ := json.Marshal(all[0])
	if !strings.Contains(string(raw), `"exits":["A2c"]`) || !strings.Contains(string(raw), `"features":["ice","shutter"]`) {
		t.Fatalf("shared as %s", raw)
	}
	var collection, hash string
	d.QueryRow(`SELECT collection, layout_hash FROM levels WHERE id = ?`, levelA).Scan(&collection, &hash)
	if collection != "escape-community" || hash != catalog.LayoutHash(field, catalog.EscapeHashParts(fieldBlocks, fieldKinds, fieldExits)...) {
		t.Fatalf("stored in %q as %q", collection, hash)
	}
}

func TestEscapeSharesOnlyWhatCanBePlayed(t *testing.T) {
	d := database(t)
	u := user(t, d, "1")
	with := func(rows, blocks, kinds []string) EscapeLevel {
		l := escapeDraft(levelA)
		l.Rows, l.Blocks, l.Kinds, l.Exits = rows, blocks, kinds, nil
		return l
	}
	rows := []string{"#####", "#...1", "#...#", "#####"}
	for name, l := range map[string]EscapeLevel{
		"no blocks":         with(rows, []string{".....", ".....", ".....", "....."}, nil),
		"stones only":       with(rows, []string{".....", ".A...", ".....", "....."}, []string{"A0"}),
		"a kind without":    with(rows, []string{".....", ".A...", ".....", "....."}, []string{"A1", "B1"}),
		"a block in a wall": with(rows, []string{"A....", ".A...", ".....", "....."}, []string{"A1"}),
		"a split block":     with(rows, []string{".....", ".A...", "..A..", "....."}, []string{"A1"}),
		"floor at the edge": with([]string{"##.##", "#...1", "#...#", "#####"}, []string{".....", ".A...", ".....", "....."}, []string{"A1"}),
		"a block too large": with([]string{"#######", "#.....1", "#.....#", "#######"}, []string{".......", ".AAAAA.", ".AAAAA.", "......."}, []string{"A1"}),
	} {
		if _, err := SyncEscape(ctx, d, u, []EscapeLevel{l}); err != nil {
			t.Fatal(err)
		}
		if _, err := PublishEscape(ctx, d, u, l); !errors.Is(err, ErrInvalid) {
			t.Errorf("published %s: %v", name, err)
		}
	}
}

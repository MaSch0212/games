package community

import (
	"context"
	"database/sql"
	"encoding/json"
	"slices"
	"strings"

	"github.com/MaSch0212/games/server/internal/catalog"
)

// Hive's own levels: a comb of w × h positions (rows: its cells, marks: their clues) and the line clues on its edges,
// in the format of web/src/hive/core/rules.js.

const (
	maxHiveW     = 33
	maxHiveH     = 17
	maxHiveLines = 300
	maxHivePar   = 100_000 // seconds
)

var (
	hiveFeatures = []string{"count", "together", "apart", "hidden", "radius", "line", "lineRun", "hole", "patch"}
	hiveMods     = []string{"", "c", "a"}
	// the tilings ("" hexagons): the largest board and the directions a line clue may take (web/src/hive/core/tilings)
	hiveTilings = map[string]struct {
		w, h int
		dirs []string
	}{
		"":       {maxHiveW, maxHiveH, []string{"s", "se", "sw"}},
		"oct":    {29, 17, []string{"s", "e", "se", "sw"}},
		"blocks": {maxHiveW, maxHiveH, []string{"s", "e"}},
	}
	// the sizes a block may have (w × h), bigger than one unit
	hiveBlockSizes = [][2]int{{1, 2}, {2, 1}, {1, 3}, {3, 1}, {2, 2}, {2, 3}, {3, 2}, {3, 3}}
	// neighbours by tiling: octagons (even x, even y) and squares (odd x, odd y), the units of blocks
	octSteps  = [][2]int{{0, -2}, {1, -1}, {2, 0}, {1, 1}, {0, 2}, {-1, 1}, {-2, 0}, {-1, -1}}
	sqSteps   = [][2]int{{1, -1}, {1, 1}, {-1, 1}, {-1, -1}}
	kingSteps = [][2]int{{-1, -1}, {0, -1}, {1, -1}, {1, 0}, {1, 1}, {0, 1}, {-1, 1}, {-1, 0}}
)

// HiveLine is a line clue: on the cell at (X, Y), along Dir ("s", "se", "sw"; octagons also "e", blocks "s" and "e"), Mod "" plain, "c" together, "a"
// apart. In JSON it is [x, y, dir, mod], as the app has it.
type HiveLine struct {
	X, Y     int
	Dir, Mod string
}

func (l HiveLine) MarshalJSON() ([]byte, error) { return json.Marshal([]any{l.X, l.Y, l.Dir, l.Mod}) }

func (l *HiveLine) UnmarshalJSON(raw []byte) error {
	var a []json.RawMessage
	if err := json.Unmarshal(raw, &a); err != nil {
		return err
	}
	if len(a) != 4 {
		*l = HiveLine{X: -1}
		return nil
	}
	for i, into := range []any{&l.X, &l.Y, &l.Dir, &l.Mod} {
		if err := json.Unmarshal(a[i], into); err != nil {
			*l = HiveLine{X: -1}
			return nil
		}
	}
	return nil
}

// HiveCheck is what the app's solver found for a comb. Status as in Check; when "ok": the difficulty, the most
// mistakes for two and for three stars, the par time (seconds) and the features the level uses.
type HiveCheck struct {
	Status   string   `json:"status"`
	Tier     int      `json:"tier,omitempty"`
	Label    string   `json:"label,omitempty"`
	Stars    []int    `json:"stars,omitempty"`
	Par      int      `json:"par,omitempty"`
	Features []string `json:"features,omitempty"`
}

func (c HiveCheck) solvable() bool {
	return c.Status == "ok" && c.Tier >= 1 && c.Tier <= 5 && labels[c.Label] && len(c.Stars) == 2 && c.Stars[1] >= 0 &&
		c.Stars[0] >= c.Stars[1] && c.Stars[0] <= 10_000 && c.Par >= 1 && c.Par <= maxHivePar
}

// clean keeps what makes sense, so a broken entry never stops a device from syncing.
func (c HiveCheck) clean() HiveCheck {
	switch c.Status {
	case "ok":
		if !c.solvable() {
			return HiveCheck{Status: "unknown"}
		}
	case "unsolvable", "unknown", "invalid":
		return HiveCheck{Status: c.Status}
	default:
		return HiveCheck{Status: "unknown"}
	}
	f := []string{}
	for _, x := range c.Features {
		if slices.Contains(hiveFeatures, x) && !slices.Contains(f, x) {
			f = append(f, x)
		}
	}
	c.Features = f
	return c
}

// HiveLevel is a player's own Hive level, in the shape the app keeps it.
type HiveLevel struct {
	ID      string     `json:"id"`
	Name    string     `json:"name"`
	W       int        `json:"w"`
	H       int        `json:"h"`
	Rows    []string   `json:"rows"`
	Marks   []string   `json:"marks"`
	Lines   []HiveLine `json:"lines"`
	Patches []string   `json:"patches,omitempty"`
	// Tiling: "oct" or "blocks"; none for hexagons. Blocks: on blocks, the block of each unit ('.' or a letter).
	Tiling    string    `json:"tiling,omitempty"`
	Blocks    []string  `json:"blocks,omitempty"`
	Check     HiveCheck `json:"check"`
	UpdatedAt int64     `json:"updatedAt"`
	Deleted   bool      `json:"deleted,omitempty"`
	Author    string    `json:"author,omitempty"`
	Published string    `json:"publishedAt,omitempty"`
	// Copied: made from another level, as for Sokoban. Never cleared once set.
	Copied bool `json:"copied,omitempty"`
}

// HiveShared is a published Hive level, as everyone sees it.
type HiveShared struct {
	ID        string     `json:"id"`
	Name      string     `json:"name"`
	Author    string     `json:"author"`
	W         int        `json:"w"`
	H         int        `json:"h"`
	Rows      []string   `json:"rows"`
	Marks     []string   `json:"marks"`
	Lines     []HiveLine `json:"lines"`
	Patches   []string   `json:"patches,omitempty"`
	Tiling    string     `json:"tiling,omitempty"`
	Blocks    []string   `json:"blocks,omitempty"`
	Tier      int        `json:"tier"`
	Label     string     `json:"label"`
	Stars     []int      `json:"stars"`
	Par       int        `json:"par"`
	Features  []string   `json:"features"`
	Published string     `json:"publishedAt"`
}

// hiveExtra is what user_levels keeps of a Hive level in its extra column (the rows go into rows).
type hiveExtra struct {
	Marks   []string   `json:"marks"`
	Lines   []HiveLine `json:"lines"`
	Patches []string   `json:"patches,omitempty"`
	// none for hexagons, so their stored levels stay as they were
	Tiling string   `json:"tiling,omitempty"`
	Blocks []string `json:"blocks,omitempty"`
}

// validHive tells whether rows, marks and lines make a comb of the tiling ("" hexagons, "oct", "blocks"): 1 to the
// tiling's largest board of known cells and marks, at least one cell, and line clues on cells with a direction of the
// tiling and a known kind. Octagons sit at even x and y, squares at odd x and y, nothing between; a line on a square
// runs diagonally. On blocks, blocks gives each unit's block (hiveBlocks), its clue on its top-left unit.
func validHive(tiling string, rows, marks, blocks []string, lines []HiveLine) bool {
	t, known := hiveTilings[tiling]
	h := len(rows)
	if !known || h < 1 || h > t.h || len(marks) != h || len(lines) > maxHiveLines {
		return false
	}
	w := len(rows[0])
	if w < 1 || w > t.w {
		return false
	}
	cells := false
	for y := range rows {
		if len(rows[y]) != w || len(marks[y]) != w {
			return false
		}
		for x := range w {
			if !strings.ContainsRune(".eEhH", rune(rows[y][x])) || !strings.ContainsRune(".ncaqr", rune(marks[y][x])) {
				return false
			}
			if tiling == "oct" && x%2 != y%2 && (rows[y][x] != '.' || marks[y][x] != '.') {
				return false
			}
			cells = cells || rows[y][x] != '.'
		}
	}
	for _, l := range lines {
		if l.X < 0 || l.Y < 0 || l.X >= w || l.Y >= h || rows[l.Y][l.X] == '.' || !slices.Contains(t.dirs, l.Dir) || !slices.Contains(hiveMods, l.Mod) {
			return false
		}
		if tiling == "oct" && l.X%2 == 1 && l.Dir != "se" && l.Dir != "sw" {
			return false
		}
	}
	if tiling != "blocks" {
		return cells && blocks == nil
	}
	found, ok := hiveBlocks(rows, blocks)
	if !ok {
		return false
	}
	for _, b := range found {
		for _, u := range b[1:] {
			if marks[u[1]][u[0]] != '.' {
				return false
			}
		}
	}
	return cells
}

// hiveBlocks reads the blocks of a level of blocks: one row of '.' or letters per row of the comb. Units of one letter
// that touch by an edge make a block: a full rectangle of a size in hiveBlockSizes, all on cells of one state. The
// blocks come as their units, the top-left one first; false when the grid breaks a rule.
func hiveBlocks(rows, blocks []string) ([][][2]int, bool) {
	h, w := len(rows), len(rows[0])
	if len(blocks) != h {
		return nil, false
	}
	for y := range blocks {
		if len(blocks[y]) != w {
			return nil, false
		}
		for x := range w {
			ch := blocks[y][x]
			if ch != '.' && (!(ch >= 'a' && ch <= 'z' || ch >= 'A' && ch <= 'Z') || rows[y][x] == '.') {
				return nil, false
			}
		}
	}
	seen := map[[2]int]bool{}
	var out [][][2]int
	for y := range h {
		for x := range w {
			ch := blocks[y][x]
			if ch == '.' || seen[[2]int{x, y}] {
				continue
			}
			// scanning row by row, the first unit met is the top-left one
			units := [][2]int{{x, y}}
			seen[units[0]] = true
			x1, y1 := x, y
			for i := 0; i < len(units); i++ {
				u := units[i]
				for _, d := range [][2]int{{0, -1}, {1, 0}, {0, 1}, {-1, 0}} {
					n := [2]int{u[0] + d[0], u[1] + d[1]}
					if n[0] < 0 || n[1] < 0 || n[0] >= w || n[1] >= h || seen[n] || blocks[n[1]][n[0]] != ch {
						continue
					}
					seen[n] = true
					units = append(units, n)
					x1, y1 = max(x1, n[0]), max(y1, n[1])
				}
			}
			bw, bh := x1-x+1, y1-y+1
			if len(units) != bw*bh || !slices.Contains(hiveBlockSizes, [2]int{bw, bh}) {
				return nil, false
			}
			for _, u := range units {
				if u[0] < x || u[1] < y || rows[u[1]][u[0]] != rows[y][x] {
					return nil, false
				}
			}
			out = append(out, units)
		}
	}
	return out, true
}

// validHivePatches tells whether patches (none, or one row per row of the comb) mark groups of cells: '.' or a letter
// per position, letters only on cells, each letter one connected group of at least two cells, connected as the
// tiling's cells touch (hexagons odd-q, as web/src/hive/core; octagons and squares by their sides; blocks by their
// units' sides and corners). On blocks, as in web/src/hive/core, a block's letter sits on its top-left unit only.
func validHivePatches(tiling string, rows, blocks, patches []string) bool {
	if patches == nil {
		return true
	}
	h := len(rows)
	if len(patches) != h {
		return false
	}
	w := len(rows[0])
	for y := range patches {
		if len(patches[y]) != w {
			return false
		}
	}
	// on blocks: the units of each block, by its top-left unit, and the top-left unit of each unit
	units, anchor := map[[2]int][][2]int{}, map[[2]int][2]int{}
	if tiling == "blocks" {
		found, ok := hiveBlocks(rows, blocks)
		if !ok {
			return false
		}
		for _, b := range found {
			units[b[0]] = b
			for _, u := range b {
				anchor[u] = b[0]
				if u != b[0] && patches[u[1]][u[0]] != '.' {
					return false
				}
			}
		}
	}
	groups := map[byte][][2]int{}
	for y := range patches {
		for x := range w {
			ch := patches[y][x]
			if ch == '.' {
				continue
			}
			if !(ch >= 'a' && ch <= 'z' || ch >= 'A' && ch <= 'Z') || rows[y][x] == '.' {
				return false
			}
			groups[ch] = append(groups[ch], [2]int{x, y})
		}
	}
	// the cells around a cell, each by its top-left unit
	around := func(c [2]int) [][2]int {
		x, y := c[0], c[1]
		var out [][2]int
		switch tiling {
		case "oct":
			steps := sqSteps
			if x%2 == 0 {
				steps = octSteps
			}
			for _, d := range steps {
				out = append(out, [2]int{x + d[0], y + d[1]})
			}
		case "blocks":
			own := units[c]
			if own == nil {
				own = [][2]int{c}
			}
			for _, u := range own {
				for _, d := range kingSteps {
					n := [2]int{u[0] + d[0], u[1] + d[1]}
					if a, in := anchor[n]; in {
						n = a
					}
					if n != c {
						out = append(out, n)
					}
				}
			}
		default:
			// odd-q: odd columns sit half a cell lower
			dy := -1
			if x%2 == 1 {
				dy = 0
			}
			for _, d := range [][2]int{{0, -1}, {0, 1}, {-1, dy}, {-1, dy + 1}, {1, dy}, {1, dy + 1}} {
				out = append(out, [2]int{x + d[0], y + d[1]})
			}
		}
		return out
	}
	for ch, cells := range groups {
		if len(cells) < 2 {
			return false
		}
		seen := map[[2]int]bool{cells[0]: true}
		todo := [][2]int{cells[0]}
		for len(todo) > 0 {
			c := todo[len(todo)-1]
			todo = todo[:len(todo)-1]
			for _, n := range around(c) {
				if n[0] < 0 || n[1] < 0 || n[0] >= w || n[1] >= h || seen[n] || patches[n[1]][n[0]] != ch {
					continue
				}
				seen[n] = true
				todo = append(todo, n)
			}
		}
		if len(seen) != len(cells) {
			return false
		}
	}
	return true
}

func (l HiveLevel) valid() bool {
	return uuid.MatchString(l.ID) && validHive(l.Tiling, l.Rows, l.Marks, l.Blocks, l.Lines) && validHivePatches(l.Tiling, l.Rows, l.Blocks, l.Patches) && l.UpdatedAt > 0
}

func (l HiveLevel) record() record {
	checked, _ := json.Marshal(l.Check.clean())
	lines := l.Lines
	if lines == nil {
		lines = []HiveLine{}
	}
	extra, _ := json.Marshal(hiveExtra{Marks: l.Marks, Lines: lines, Patches: l.Patches, Tiling: l.Tiling, Blocks: l.Blocks})
	return record{id: l.ID, name: cleanText(l.Name), rows: l.Rows, checked: string(checked), extra: string(extra),
		updatedAt: l.UpdatedAt, deleted: l.Deleted, author: l.Author, published: l.Published, copied: l.Copied,
		hashed: catalog.HiveHashParts(l.Tiling, l.Blocks)}
}

func hiveLevel(r record) HiveLevel {
	l := HiveLevel{ID: r.id, Name: r.name, Rows: r.rows, UpdatedAt: r.updatedAt, Deleted: r.deleted,
		Author: r.author, Published: r.published, Copied: r.copied, Lines: []HiveLine{}}
	json.Unmarshal([]byte(r.checked), &l.Check)
	var x hiveExtra
	json.Unmarshal([]byte(r.extra), &x)
	l.Marks = x.Marks
	l.Patches = x.Patches
	l.Tiling, l.Blocks = x.Tiling, x.Blocks
	if x.Lines != nil {
		l.Lines = x.Lines
	}
	l.H = len(l.Rows)
	if l.H > 0 {
		l.W = len(l.Rows[0])
	}
	return l
}

func hiveLevels(rs []record) []HiveLevel {
	out := make([]HiveLevel, len(rs))
	for i, r := range rs {
		out[i] = hiveLevel(r)
	}
	return out
}

func hiveShared(l HiveLevel) HiveShared {
	f, stars := l.Check.Features, l.Check.Stars
	if f == nil {
		f = []string{}
	}
	if stars == nil {
		stars = []int{}
	}
	return HiveShared{ID: l.ID, Name: l.Name, Author: l.Author, W: l.W, H: l.H, Rows: l.Rows, Marks: l.Marks, Lines: l.Lines, Patches: l.Patches,
		Tiling: l.Tiling, Blocks: l.Blocks, Tier: l.Check.Tier, Label: l.Check.Label, Stars: stars, Par: l.Check.Par, Features: f, Published: l.Published}
}

// SyncHive is Sync for Hive: it takes in a device's own Hive levels and returns all of the player's.
func SyncHive(ctx context.Context, d *sql.DB, user int64, levels []HiveLevel) ([]HiveLevel, error) {
	if len(levels) > MaxLevels {
		return nil, ErrTooMany
	}
	in := make([]record, 0, len(levels))
	for _, l := range levels {
		if l.valid() {
			in = append(in, l.record())
		}
	}
	out, err := syncKind(ctx, d, user, hive, in)
	if err != nil {
		return nil, err
	}
	return hiveLevels(out), nil
}

// MineHive returns the player's own Hive levels, deleted ones included.
func MineHive(ctx context.Context, d *sql.DB, user int64) ([]HiveLevel, error) {
	out, err := mineKind(ctx, d, user, hive)
	if err != nil {
		return nil, err
	}
	return hiveLevels(out), nil
}

// PublishHive is Publish for Hive: the level must be solvable without a guess (the app's solver decides) and is
// published only once; publishing the same comb (rows, marks and lines) again changes nothing.
func PublishHive(ctx context.Context, d *sql.DB, user int64, l HiveLevel) (HiveLevel, error) {
	if !l.valid() {
		return HiveLevel{}, ErrInvalid
	}
	if !l.Check.solvable() {
		return HiveLevel{}, ErrUnchecked
	}
	r, err := publishKind(ctx, d, user, hive, l.record(), func(r record) any { return hiveShared(hiveLevel(r)) })
	if err != nil {
		return HiveLevel{}, err
	}
	return hiveLevel(r), nil
}

// ListHive returns the published Hive levels, newest first.
func ListHive(ctx context.Context, d *sql.DB) ([]HiveShared, error) {
	rs, err := listKind(ctx, d, hive)
	if err != nil {
		return nil, err
	}
	out := make([]HiveShared, len(rs))
	for i, r := range rs {
		out[i] = hiveShared(hiveLevel(r))
	}
	return out, nil
}

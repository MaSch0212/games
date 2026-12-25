package community

import (
	"context"
	"database/sql"
	"encoding/json"
	"regexp"
	"slices"
	"strings"

	"github.com/MaSch0212/games/server/internal/catalog"
)

// Escape's own levels: a field (rows), the blocks on it (a letter per cell), what each letter is (kinds) and the special
// exits, in the format of web/src/escape/core/board.js.

const (
	escapeSide       = 16 // the largest field, its walls included
	escapeBlocks     = 40
	escapeBlockCells = 9
	escapeCells      = ".#1234567abcdefgtuvwxyz" // of a field, besides A to Z
	maxEscapePar     = 1000
)

var (
	escapeKind     = regexp.MustCompile(`^[A-Za-z][0-7][1-7]?(i\d{1,2})?(f\d{1,2})?(c\d{1,2})?[hv]?[kl]?$`)
	escapeExit     = regexp.MustCompile(`^[A-Z][1-7]([1-7]|[oc]|x\d|i\d{1,2}|l)$`)
	escapeFeatures = []string{"stone", "arrow", "ice", "layer", "crate", "lock", "shutter", "frost", "mat", "latch", "change", "paint", "count", "fuse"}
)

// EscapeCheck is what the app's solver found for a level. Status as in Check; when "ok": the fewest moves, the
// difficulty and the extras the level uses.
type EscapeCheck struct {
	Status   string   `json:"status"`
	Par      int      `json:"par,omitempty"`
	Tier     int      `json:"tier,omitempty"`
	Label    string   `json:"label,omitempty"`
	Features []string `json:"features,omitempty"`
}

func (c EscapeCheck) solvable() bool {
	return c.Status == "ok" && c.Par >= 1 && c.Par <= maxEscapePar && c.Tier >= 1 && c.Tier <= 5 && labels[c.Label]
}

// clean keeps what makes sense, so a broken entry never stops a device from syncing.
func (c EscapeCheck) clean() EscapeCheck {
	switch c.Status {
	case "ok":
		if !c.solvable() {
			return EscapeCheck{Status: "unknown"}
		}
	case "unsolvable", "unknown", "invalid":
		return EscapeCheck{Status: c.Status}
	default:
		return EscapeCheck{Status: "unknown"}
	}
	f := []string{}
	for _, x := range c.Features {
		if slices.Contains(escapeFeatures, x) && !slices.Contains(f, x) {
			f = append(f, x)
		}
	}
	c.Features = f
	return c
}

// EscapeLevel is a player's own Escape level, in the shape the app keeps it.
type EscapeLevel struct {
	ID        string      `json:"id"`
	Name      string      `json:"name"`
	Rows      []string    `json:"rows"`
	Blocks    []string    `json:"blocks"`
	Kinds     []string    `json:"kinds"`
	Exits     []string    `json:"exits"`
	Check     EscapeCheck `json:"check"`
	UpdatedAt int64       `json:"updatedAt"`
	Deleted   bool        `json:"deleted,omitempty"`
	Author    string      `json:"author,omitempty"`
	Published string      `json:"publishedAt,omitempty"`
	// Copied: made from another level, as for Crates. Never cleared once set.
	Copied bool `json:"copied,omitempty"`
}

// EscapeShared is a published Escape level, as everyone sees it.
type EscapeShared struct {
	ID        string   `json:"id"`
	Name      string   `json:"name"`
	Author    string   `json:"author"`
	Rows      []string `json:"rows"`
	Blocks    []string `json:"blocks"`
	Kinds     []string `json:"kinds"`
	Exits     []string `json:"exits"`
	Par       int      `json:"par"`
	Tier      int      `json:"tier"`
	Label     string   `json:"label"`
	Features  []string `json:"features"`
	Published string   `json:"publishedAt"`
}

// escapeExtra is what user_levels keeps of an Escape level in its extra column (the rows go into rows).
type escapeExtra struct {
	Blocks []string `json:"blocks"`
	Kinds  []string `json:"kinds"`
	Exits  []string `json:"exits"`
}

// validEscape tells whether a level is written as one: a field of at most 16 by 16 known cells, a grid of blocks of the
// same size, and an entry for every letter on them. A draft may lack blocks or exits; whether it can be won is the
// app's check.
func validEscape(rows, blocks, kinds, exits []string) bool {
	h := len(rows)
	if h < 3 || h > escapeSide || len(blocks) != h || len(kinds) > escapeBlocks || len(exits) > 26 {
		return false
	}
	w := len(rows[0])
	if w < 3 || w > escapeSide {
		return false
	}
	named := func(entries []string, form *regexp.Regexp) (map[rune]bool, bool) {
		letters := map[rune]bool{}
		for _, e := range entries {
			if !form.MatchString(e) || letters[rune(e[0])] {
				return nil, false
			}
			letters[rune(e[0])] = true
		}
		return letters, true
	}
	block, ok := named(kinds, escapeKind)
	if !ok {
		return false
	}
	exit, ok := named(exits, escapeExit)
	if !ok {
		return false
	}
	for y := range rows {
		if len(rows[y]) != w || len(blocks[y]) != w {
			return false
		}
		for _, c := range rows[y] {
			if !strings.ContainsRune(escapeCells, c) && !exit[c] {
				return false
			}
		}
		for _, c := range blocks[y] {
			if c != '.' && !block[c] {
				return false
			}
		}
	}
	return true
}

// playable tells what a draft may still lack: a coloured block, and every block in one piece of at most 9 cells on the
// floor, inside the walls. l is valid.
func (l EscapeLevel) playable() bool {
	w := len(l.Rows[0])
	cells := map[byte][]int{}
	for y, row := range l.Rows {
		for x := range w {
			floor := row[x] == '.' || (row[x] >= 'a' && row[x] <= 'z')
			if floor && (x == 0 || y == 0 || x == w-1 || y == len(l.Rows)-1) {
				return false
			}
			if b := l.Blocks[y][x]; b != '.' {
				if !floor {
					return false
				}
				cells[b] = append(cells[b], y*w+x)
			}
		}
	}
	coloured := false
	for _, k := range l.Kinds {
		if own := cells[k[0]]; len(own) == 0 || len(own) > escapeBlockCells || !connected(own, w) {
			return false
		}
		coloured = coloured || k[1] != '0'
	}
	return coloured
}

// connected: whether the cells, none of them at the edge of the w wide grid, are one piece.
func connected(cells []int, w int) bool {
	seen := []int{cells[0]}
	for i := 0; i < len(seen); i++ {
		for _, d := range []int{-w, -1, 1, w} {
			if c := seen[i] + d; slices.Contains(cells, c) && !slices.Contains(seen, c) {
				seen = append(seen, c)
			}
		}
	}
	return len(seen) == len(cells)
}

func (l EscapeLevel) valid() bool {
	return uuid.MatchString(l.ID) && validEscape(l.Rows, l.Blocks, l.Kinds, l.Exits) && l.UpdatedAt > 0
}

func (l EscapeLevel) record() record {
	checked, _ := json.Marshal(l.Check.clean())
	extra, _ := json.Marshal(escapeExtra{Blocks: l.Blocks, Kinds: orNone(l.Kinds), Exits: orNone(l.Exits)})
	return record{id: l.ID, name: cleanText(l.Name), rows: l.Rows, checked: string(checked), extra: string(extra),
		updatedAt: l.UpdatedAt, deleted: l.Deleted, author: l.Author, published: l.Published, copied: l.Copied,
		hashed: catalog.EscapeHashParts(l.Blocks, l.Kinds, l.Exits)}
}

// orNone: an empty list is sent as [], never as null.
func orNone(list []string) []string {
	if list == nil {
		return []string{}
	}
	return list
}

func escapeLevel(r record) EscapeLevel {
	l := EscapeLevel{ID: r.id, Name: r.name, Rows: r.rows, UpdatedAt: r.updatedAt, Deleted: r.deleted,
		Author: r.author, Published: r.published, Copied: r.copied}
	json.Unmarshal([]byte(r.checked), &l.Check)
	var x escapeExtra
	json.Unmarshal([]byte(r.extra), &x)
	l.Blocks, l.Kinds, l.Exits = x.Blocks, orNone(x.Kinds), orNone(x.Exits)
	return l
}

func escapeShared(l EscapeLevel) EscapeShared {
	return EscapeShared{ID: l.ID, Name: l.Name, Author: l.Author, Rows: l.Rows, Blocks: l.Blocks, Kinds: l.Kinds, Exits: l.Exits,
		Par: l.Check.Par, Tier: l.Check.Tier, Label: l.Check.Label, Features: orNone(l.Check.Features), Published: l.Published}
}

func escapeLevels(rs []record) []EscapeLevel {
	out := make([]EscapeLevel, len(rs))
	for i, r := range rs {
		out[i] = escapeLevel(r)
	}
	return out
}

// SyncEscape is Sync for Escape: it takes in a device's own Escape levels and returns all of the player's.
func SyncEscape(ctx context.Context, d *sql.DB, user int64, levels []EscapeLevel) ([]EscapeLevel, error) {
	if len(levels) > MaxLevels {
		return nil, ErrTooMany
	}
	in := make([]record, 0, len(levels))
	for _, l := range levels {
		if l.valid() {
			in = append(in, l.record())
		}
	}
	out, err := syncKind(ctx, d, user, escape, in)
	if err != nil {
		return nil, err
	}
	return escapeLevels(out), nil
}

// MineEscape returns the player's own Escape levels, deleted ones included.
func MineEscape(ctx context.Context, d *sql.DB, user int64) ([]EscapeLevel, error) {
	out, err := mineKind(ctx, d, user, escape)
	if err != nil {
		return nil, err
	}
	return escapeLevels(out), nil
}

// PublishEscape is Publish for Escape: the level must have a solution and is published only once; publishing the
// same layout again changes nothing.
func PublishEscape(ctx context.Context, d *sql.DB, user int64, l EscapeLevel) (EscapeLevel, error) {
	if !l.valid() || !l.playable() {
		return EscapeLevel{}, ErrInvalid
	}
	if !l.Check.solvable() {
		return EscapeLevel{}, ErrUnchecked
	}
	r, err := publishKind(ctx, d, user, escape, l.record(), func(r record) any { return escapeShared(escapeLevel(r)) })
	if err != nil {
		return EscapeLevel{}, err
	}
	return escapeLevel(r), nil
}

// ListEscape returns the published Escape levels, newest first.
func ListEscape(ctx context.Context, d *sql.DB) ([]EscapeShared, error) {
	rs, err := listKind(ctx, d, escape)
	if err != nil {
		return nil, err
	}
	out := make([]EscapeShared, len(rs))
	for i, r := range rs {
		out[i] = escapeShared(escapeLevel(r))
	}
	return out, nil
}

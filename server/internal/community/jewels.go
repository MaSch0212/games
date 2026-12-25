package community

import (
	"context"
	"database/sql"
	"encoding/json"
	"math"
	"regexp"
	"strings"
)

// Jewels' own levels: a board of cells of two characters (web/src/jewels/core/cells.js), the frost on them, the seed
// that draws the jewels and what the level asks for.

const (
	minJewelRows   = 3
	maxJewelRows   = 9
	minJewelColors = 3
	maxJewelColors = 7
	maxJewelMoves  = 100
	maxJewelCraft  = 100
	maxCollect     = 999
)

var (
	// 3 to 9 cells: a jewel (a-g, * any) and its mark (l: in a lantern), a Prism, a key, a stone (T: with a treasure) of 1 to 3 hits, no cell, an empty one
	jewelRow = regexp.MustCompile(`^(?:[a-g*][.ebulxytA-Z]|P\.|K\.|[ST][1-3]|##|__){3,9}$`)
	frostRow = regexp.MustCompile(`^[0-2]+$`)
)

// JewelsGoals is what a level asks for, everything set of it.
type JewelsGoals struct {
	Points   int            `json:"points,omitempty"`
	Collect  map[string]int `json:"collect,omitempty"` // per jewel (a to g) how many
	Frost    bool           `json:"frost,omitempty"`
	Keys     bool           `json:"keys,omitempty"`
	Lanterns int            `json:"lanterns,omitempty"` // how many to catch
	Treasure bool           `json:"treasure,omitempty"`
	Stones   bool           `json:"stones,omitempty"` // every stone broken
	Chains   bool           `json:"chains,omitempty"` // every chain opened
	Clear    bool           `json:"clear,omitempty"` // a puzzle: the board empty, nothing refilled
}

func (g JewelsGoals) valid() bool {
	for c, n := range g.Collect {
		if len(c) != 1 || c[0] < 'a' || c[0] > 'g' || n < 1 || n > maxCollect {
			return false
		}
	}
	return g.Points >= 0 && g.Points <= maxPoints && g.Lanterns >= 0 && g.Lanterns <= maxCollect
}

// JewelsMove is a move of a solution: "swap" with the cells A and B, or "turn" with the top left cell At of the block.
// Cells are counted row by row from 0.
type JewelsMove struct {
	Kind string `json:"kind"`
	A    *int   `json:"a,omitempty"`
	B    *int   `json:"b,omitempty"`
	At   *int   `json:"at,omitempty"`
}

// JewelsCheck is what the app's solver found for a board. Status as in Check; when "ok": the moves the player has, the
// special jewels to make for the Gem Cutter badge (0: none), the points for one
// to three stars, the difficulty, the features used and a solution.
type JewelsCheck struct {
	Status   string       `json:"status"`
	Moves    int          `json:"moves,omitempty"`
	Craft    int          `json:"craft,omitempty"`
	Stars    []int        `json:"stars,omitempty"`
	Tier     int          `json:"tier,omitempty"`
	Label    string       `json:"label,omitempty"`
	Features []string     `json:"features,omitempty"`
	Solution []JewelsMove `json:"solution,omitempty"`
}

// JewelsLevel is a player's own Jewels level, in the shape the app keeps it.
type JewelsLevel struct {
	ID        string      `json:"id"`
	Name      string      `json:"name"`
	Rows      []string    `json:"rows"`
	Frost     []string    `json:"frost,omitempty"` // per cell its layers, 0 to 2
	Colors    int         `json:"colors"`
	Seed      int64       `json:"seed"`           // 0 to 2^32-1
	Turn      bool        `json:"turn,omitempty"` // played by turning blocks, not by swapping
	Goals     JewelsGoals `json:"goals"`
	Check     JewelsCheck `json:"check"`
	UpdatedAt int64       `json:"updatedAt"`
	Deleted   bool        `json:"deleted,omitempty"`
	Author    string      `json:"author,omitempty"`
	Published string      `json:"publishedAt,omitempty"`
	// Copied: made from another level, as for Crates. Never cleared once set.
	Copied bool `json:"copied,omitempty"`
}

// JewelsShared is a published Jewels level, as everyone sees it.
type JewelsShared struct {
	ID        string       `json:"id"`
	Name      string       `json:"name"`
	Author    string       `json:"author"`
	Rows      []string     `json:"rows"`
	Frost     []string     `json:"frost,omitempty"`
	Colors    int          `json:"colors"`
	Seed      int64        `json:"seed"`
	Turn      bool         `json:"turn,omitempty"`
	Goals     JewelsGoals  `json:"goals"`
	Moves     int          `json:"moves"`
	Craft     int          `json:"craft"`
	Stars     []int        `json:"stars"`
	Tier      int          `json:"tier"`
	Label     string       `json:"label"`
	Features  []string     `json:"features"`
	Solution  []JewelsMove `json:"solution"`
	Published string       `json:"publishedAt"`
}

// jewelsExtra is what user_levels keeps of a Jewels level in its extra column.
type jewelsExtra struct {
	Frost  []string    `json:"frost,omitempty"`
	Colors int         `json:"colors"`
	Seed   int64       `json:"seed"`
	Turn   bool        `json:"turn,omitempty"`
	Goals  JewelsGoals `json:"goals"`
}

// validJewelRows tells whether rows make a board: 3 to 9 rows of the same 3 to 9 known cells, at least one a jewel.
func validJewelRows(rows []string) bool {
	if len(rows) < minJewelRows || len(rows) > maxJewelRows {
		return false
	}
	for _, r := range rows {
		if len(r) != len(rows[0]) || !jewelRow.MatchString(r) {
			return false
		}
	}
	return hasJewelCell(rows, "abcdefg*P")
}

// hasJewelCell tells whether a cell's first character is one of chars.
func hasJewelCell(rows []string, chars string) bool {
	for _, r := range rows {
		for x := 0; x < len(r); x += 2 {
			if strings.IndexByte(chars, r[x]) >= 0 {
				return true
			}
		}
	}
	return false
}

// hasJewelMark tells whether a cell's second character is mark.
func hasJewelMark(rows []string, mark byte) bool {
	for _, r := range rows {
		for x := 1; x < len(r); x += 2 {
			if r[x] == mark {
				return true
			}
		}
	}
	return false
}

// validFrost tells whether frost fits the rows: none at all, or a layer count for each cell.
func validFrost(rows, frost []string) bool {
	if len(frost) == 0 {
		return true
	}
	if len(frost) != len(rows) {
		return false
	}
	for _, f := range frost {
		if len(f) != len(rows[0])/2 || !frostRow.MatchString(f) {
			return false
		}
	}
	return true
}

func (l JewelsLevel) valid() bool {
	return uuid.MatchString(l.ID) && validJewelRows(l.Rows) && validFrost(l.Rows, l.Frost) && l.UpdatedAt > 0 &&
		l.Colors >= minJewelColors && l.Colors <= maxJewelColors && l.Seed >= 0 && l.Seed <= math.MaxUint32 && l.Goals.valid()
}

// hasGoal tells whether the level (a valid one) asks for something, and has the frost, the keys, the lanterns, the treasure, the stones and the chains it asks for.
func (l JewelsLevel) hasGoal() bool {
	g := l.Goals
	if g.Keys && !hasJewelCell(l.Rows, "K") {
		return false
	}
	if g.Treasure && !hasJewelCell(l.Rows, "T") {
		return false
	}
	if g.Stones && !hasJewelCell(l.Rows, "ST") {
		return false
	}
	if g.Chains && !hasJewelMark(l.Rows, 'x') && !hasJewelMark(l.Rows, 'y') {
		return false
	}
	if g.Lanterns > 0 && !hasJewelMark(l.Rows, 'l') {
		return false
	}
	if g.Frost && !l.frosted() {
		return false
	}
	return g.Points > 0 || len(g.Collect) > 0 || g.Frost || g.Keys || g.Lanterns > 0 || g.Treasure || g.Stones || g.Chains || g.Clear
}

func (l JewelsLevel) frosted() bool {
	for y, f := range l.Frost {
		for x := range len(f) {
			if f[x] != '0' && l.Rows[y][2*x] != '#' {
				return true
			}
		}
	}
	return false
}

// onBoard tells whether a move is of the level's kind and on its board: a swap of two neighbours, or a turn of a block
// of 2 × 2.
func (l JewelsLevel) onBoard(m JewelsMove) bool {
	cols, rows := len(l.Rows[0])/2, len(l.Rows)
	if l.Turn {
		return m.Kind == "turn" && m.A == nil && m.B == nil && m.At != nil && *m.At >= 0 && *m.At%cols < cols-1 && *m.At < cols*(rows-1)
	}
	if m.Kind != "swap" || m.A == nil || m.B == nil || m.At != nil {
		return false
	}
	a, b := min(*m.A, *m.B), max(*m.A, *m.B)
	return a >= 0 && b < cols*rows && (b-a == cols || b-a == 1 && b%cols != 0)
}

// solvable tells whether the check of the level (a valid one) holds a solution and everything else to play it.
func (l JewelsLevel) solvable() bool {
	c := l.Check
	if c.Status != "ok" || c.Craft < 0 || c.Craft > maxJewelCraft || c.Moves < 1 || c.Moves > maxJewelMoves || c.Tier < 1 || c.Tier > 5 || !labels[c.Label] ||
		len(c.Stars) != 3 || c.Stars[0] < 1 || c.Stars[1] < c.Stars[0] || c.Stars[2] < c.Stars[1] || c.Stars[2] > maxPoints ||
		len(c.Solution) < 1 || len(c.Solution) > c.Moves {
		return false
	}
	for _, m := range c.Solution {
		if !l.onBoard(m) {
			return false
		}
	}
	return true
}

// cleanCheck keeps what makes sense, so a broken entry never stops a device from syncing.
func (l JewelsLevel) cleanCheck() JewelsCheck {
	switch c := l.Check; {
	case l.solvable():
		c.Features = cleanMech(c.Features)
		return c
	case c.Status == "unsolvable", c.Status == "invalid":
		return JewelsCheck{Status: c.Status}
	default:
		return JewelsCheck{Status: "unknown"}
	}
}

func (l JewelsLevel) record() record {
	checked, _ := json.Marshal(l.cleanCheck())
	extra, _ := json.Marshal(jewelsExtra{Frost: l.Frost, Colors: l.Colors, Seed: l.Seed, Turn: l.Turn, Goals: l.Goals})
	return record{id: l.ID, name: cleanText(l.Name), rows: l.Rows, checked: string(checked), extra: string(extra),
		updatedAt: l.UpdatedAt, deleted: l.Deleted, author: l.Author, published: l.Published, copied: l.Copied}
}

func jewelsLevel(r record) JewelsLevel {
	l := JewelsLevel{ID: r.id, Name: r.name, Rows: r.rows, UpdatedAt: r.updatedAt, Deleted: r.deleted,
		Author: r.author, Published: r.published, Copied: r.copied}
	json.Unmarshal([]byte(r.checked), &l.Check)
	var x jewelsExtra
	json.Unmarshal([]byte(r.extra), &x)
	l.Frost, l.Colors, l.Seed, l.Turn, l.Goals = x.Frost, x.Colors, x.Seed, x.Turn, x.Goals
	return l
}

func jewelsShared(l JewelsLevel) JewelsShared {
	return JewelsShared{ID: l.ID, Name: l.Name, Author: l.Author, Rows: l.Rows, Frost: l.Frost, Colors: l.Colors, Seed: l.Seed,
		Turn: l.Turn, Goals: l.Goals, Moves: l.Check.Moves, Craft: l.Check.Craft, Stars: list(l.Check.Stars), Tier: l.Check.Tier,
		Label: l.Check.Label, Features: list(l.Check.Features), Solution: list(l.Check.Solution), Published: l.Published}
}

// SyncJewels is Sync for Jewels: it takes in a device's own Jewels levels and returns all of the player's.
func SyncJewels(ctx context.Context, d *sql.DB, user int64, levels []JewelsLevel) ([]JewelsLevel, error) {
	return jewels.sync(ctx, d, user, levels)
}

// MineJewels returns the player's own Jewels levels, deleted ones included.
func MineJewels(ctx context.Context, d *sql.DB, user int64) ([]JewelsLevel, error) {
	return jewels.mine(ctx, d, user)
}

// PublishJewels is Publish for Jewels: the level must have a goal and a solution (which the server does not replay) and
// is published only once; publishing the same board, seed and goals again changes nothing.
func PublishJewels(ctx context.Context, d *sql.DB, user int64, l JewelsLevel) (JewelsLevel, error) {
	if !l.valid() || !l.hasGoal() {
		return JewelsLevel{}, ErrInvalid
	}
	if !l.solvable() {
		return JewelsLevel{}, ErrUnchecked
	}
	return jewels.publish(ctx, d, user, l)
}

// ListJewels returns the published Jewels levels, newest first.
func ListJewels(ctx context.Context, d *sql.DB) ([]JewelsShared, error) {
	return jewels.list(ctx, d)
}

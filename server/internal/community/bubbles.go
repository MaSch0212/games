package community

import (
	"context"
	"database/sql"
	"encoding/json"
	"math"
	"strings"
	"unicode/utf8"
)

// Bubbles' own levels: a board of bubbles (rows of 11 and 10 cells by turns), the seed that deals the shots and
// whether power-ups are on.

const (
	bubbleCols    = 11 // cells in an even row; an odd row has one less
	maxBubbleRows = 100
	maxShots      = 400
	maxPar        = 300
	maxPoints     = 10_000_000
)

// bubbleCells are the cells a row may hold besides the letters from U+00C0 to U+0145 (the app's further specials).
const bubbleCells = ".123456SBWXCGHRLabcdef"

// BubblesCheck is what the app's solver found for a board. Status as in Check; when "ok": the shots of the best
// solution found (par), the shots the player has, the points of that solution, the points for one to three stars,
// the difficulty and the mechanics used.
type BubblesCheck struct {
	Status string   `json:"status"`
	Par    int      `json:"par,omitempty"`
	Shots  int      `json:"shots,omitempty"`
	Points int      `json:"points,omitempty"`
	Stars  []int    `json:"stars,omitempty"`
	Tier   int      `json:"tier,omitempty"`
	Label  string   `json:"label,omitempty"`
	Mech   []string `json:"mech,omitempty"`
}

func (c BubblesCheck) solvable() bool {
	return c.Status == "ok" && c.Par >= 1 && c.Par <= maxPar && c.Shots >= c.Par && c.Shots <= maxShots &&
		c.Tier >= 1 && c.Tier <= 5 && labels[c.Label] && len(c.Stars) == 3 && c.Stars[0] > 0 &&
		c.Stars[0] <= c.Stars[1] && c.Stars[1] <= c.Stars[2] && c.Stars[2] <= c.Points && c.Points <= maxPoints
}

// clean keeps what makes sense, so a broken entry never stops a device from syncing.
func (c BubblesCheck) clean() BubblesCheck {
	switch c.Status {
	case "ok":
		if !c.solvable() {
			return BubblesCheck{Status: "unknown"}
		}
	case "unsolvable", "unknown", "invalid":
		return BubblesCheck{Status: c.Status}
	default:
		return BubblesCheck{Status: "unknown"}
	}
	c.Mech = cleanMech(c.Mech)
	return c
}

// BubblesLevel is a player's own Bubbles level, in the shape the app keeps it.
type BubblesLevel struct {
	ID        string       `json:"id"`
	Name      string       `json:"name"`
	Rows      []string     `json:"rows"`
	Seed      int64        `json:"seed"` // 0 to 2^32-1
	Powers    bool         `json:"powers,omitempty"`
	Check     BubblesCheck `json:"check"`
	UpdatedAt int64        `json:"updatedAt"`
	Deleted   bool         `json:"deleted,omitempty"`
	Author    string       `json:"author,omitempty"`
	Published string       `json:"publishedAt,omitempty"`
	// Copied: made from another level, as for Sokoban. Never cleared once set.
	Copied bool `json:"copied,omitempty"`
}

// BubblesShared is a published Bubbles level, as everyone sees it.
type BubblesShared struct {
	ID        string   `json:"id"`
	Name      string   `json:"name"`
	Author    string   `json:"author"`
	Cols      int      `json:"cols"`
	Rows      []string `json:"rows"`
	Seed      int64    `json:"seed"`
	Powers    bool     `json:"powers,omitempty"`
	Par       int      `json:"par"`
	Shots     int      `json:"shots"`
	Points    int      `json:"points"`
	Stars     []int    `json:"stars"`
	Tier      int      `json:"tier"`
	Label     string   `json:"label"`
	Mech      []string `json:"mech"`
	Published string   `json:"publishedAt"`
}

// bubblesExtra is what user_levels keeps of a Bubbles level in its extra column.
type bubblesExtra struct {
	Seed   int64 `json:"seed"`
	Powers bool  `json:"powers,omitempty"`
}

// validBubbleRows tells whether rows make a board: 1 to 40 rows of 11 and 10 known cells by turns, at least one bubble.
func validBubbleRows(rows []string) bool {
	if len(rows) < 1 || len(rows) > maxBubbleRows {
		return false
	}
	bubbles := false
	for i, r := range rows {
		if utf8.RuneCountInString(r) != bubbleCols-i%2 {
			return false
		}
		for _, c := range r {
			if !(c >= 0xC0 && c <= 0x145) && (c >= utf8.RuneSelf || !strings.ContainsRune(bubbleCells, c)) {
				return false
			}
			if c != '.' {
				bubbles = true
			}
		}
	}
	return bubbles
}

func (l BubblesLevel) valid() bool {
	return uuid.MatchString(l.ID) && validBubbleRows(l.Rows) && l.UpdatedAt > 0 && l.Seed >= 0 && l.Seed <= math.MaxUint32
}

func (l BubblesLevel) record() record {
	checked, _ := json.Marshal(l.Check.clean())
	extra, _ := json.Marshal(bubblesExtra{Seed: l.Seed, Powers: l.Powers})
	return record{id: l.ID, name: cleanText(l.Name), rows: l.Rows, checked: string(checked), extra: string(extra),
		updatedAt: l.UpdatedAt, deleted: l.Deleted, author: l.Author, published: l.Published, copied: l.Copied}
}

func bubblesLevel(r record) BubblesLevel {
	l := BubblesLevel{ID: r.id, Name: r.name, Rows: r.rows, UpdatedAt: r.updatedAt, Deleted: r.deleted,
		Author: r.author, Published: r.published, Copied: r.copied}
	json.Unmarshal([]byte(r.checked), &l.Check)
	var x bubblesExtra
	json.Unmarshal([]byte(r.extra), &x)
	l.Seed, l.Powers = x.Seed, x.Powers
	return l
}

func bubblesLevels(rs []record) []BubblesLevel {
	out := make([]BubblesLevel, len(rs))
	for i, r := range rs {
		out[i] = bubblesLevel(r)
	}
	return out
}

func bubblesShared(l BubblesLevel) BubblesShared {
	m, stars := l.Check.Mech, l.Check.Stars
	if m == nil {
		m = []string{}
	}
	if stars == nil {
		stars = []int{}
	}
	return BubblesShared{ID: l.ID, Name: l.Name, Author: l.Author, Cols: bubbleCols, Rows: l.Rows, Seed: l.Seed,
		Powers: l.Powers, Par: l.Check.Par, Shots: l.Check.Shots, Points: l.Check.Points, Stars: stars,
		Tier: l.Check.Tier, Label: l.Check.Label, Mech: m, Published: l.Published}
}

// SyncBubbles is Sync for Bubbles: it takes in a device's own Bubbles levels and returns all of the player's.
func SyncBubbles(ctx context.Context, d *sql.DB, user int64, levels []BubblesLevel) ([]BubblesLevel, error) {
	if len(levels) > MaxLevels {
		return nil, ErrTooMany
	}
	in := make([]record, 0, len(levels))
	for _, l := range levels {
		if l.valid() {
			in = append(in, l.record())
		}
	}
	out, err := syncKind(ctx, d, user, bubbles, in)
	if err != nil {
		return nil, err
	}
	return bubblesLevels(out), nil
}

// MineBubbles returns the player's own Bubbles levels, deleted ones included.
func MineBubbles(ctx context.Context, d *sql.DB, user int64) ([]BubblesLevel, error) {
	out, err := mineKind(ctx, d, user, bubbles)
	if err != nil {
		return nil, err
	}
	return bubblesLevels(out), nil
}

// PublishBubbles is Publish for Bubbles: the level must have a solution and is published only once; publishing the
// same board (rows, seed and powers) again changes nothing.
func PublishBubbles(ctx context.Context, d *sql.DB, user int64, l BubblesLevel) (BubblesLevel, error) {
	if !l.valid() {
		return BubblesLevel{}, ErrInvalid
	}
	if !l.Check.solvable() {
		return BubblesLevel{}, ErrUnchecked
	}
	r, err := publishKind(ctx, d, user, bubbles, l.record(), func(r record) any { return bubblesShared(bubblesLevel(r)) })
	if err != nil {
		return BubblesLevel{}, err
	}
	return bubblesLevel(r), nil
}

// ListBubbles returns the published Bubbles levels, newest first.
func ListBubbles(ctx context.Context, d *sql.DB) ([]BubblesShared, error) {
	rs, err := listKind(ctx, d, bubbles)
	if err != nil {
		return nil, err
	}
	out := make([]BubblesShared, len(rs))
	for i, r := range rs {
		out[i] = bubblesShared(bubblesLevel(r))
	}
	return out, nil
}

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

// Marbles' own levels: a board of boxes (rows), what each letter on it is (parts), what lies over its cells (covers), the
// trays that wait below (lanes) and how many marbles the belt holds (room), in the format of web/src/marbles/core/board.js.

const (
	marblesSide    = 8
	marblesBoxes   = 120 // those given out later included
	marblesLanes   = 5
	marblesTrays   = marblesBoxes * marblesSets * 2 // every box through a doubler
	marblesSets    = 3                              // trays a box fills
	marblesMinRoom = 2                              // in threes, as marblesMaxRoom
	marblesMaxRoom = 14
	maxMarblesPar  = 1000
)

var (
	marblesBox   = regexp.MustCompile(`^[A-Za-z][1-9](\+[1-9][1-9]|o)?\??[\^>v<]?(k[12sabc])?~?\*?(=[A-Za-z])?$`)
	marblesGiver = regexp.MustCompile(`^[A-Za-z]F[\^>v<+!][1-9]{1,9}$`)
	// a plate, a crate or glass with its count, a chain with its key, a bolt or a roller along its line, a gate, a parcel with its colour and count, a cat with the steps of its trail
	marblesCover = regexp.MustCompile(`^([pcg]\d\d[1-8][1-8]:([1-9]\d{0,2}|0[1-9]\d?|00[1-9])|l\d\d[1-8][1-8]:[12]|[br]\d\d(1[1-8]:[\^v]|[1-8]1:[><])|d\d\d[1-8][1-8]:[xo]|k\d\d[1-8][1-8]:[1-9][1-9]|n\d\d11:[\^>v<]{1,7})$`)
	// a double floor with its layers
	marblesFloor    = regexp.MustCompile(`^s\d\d[1-8][1-8]:[1-9]+(/[1-9]+){0,3}$`)
	marblesLane     = regexp.MustCompile(`^([?!*ABC]?[1-9](/[1-9])?[a-z]?)*$`)
	marblesFeatures = []string{"hidden", "feeder", "veiled", "tied", "arrow", "plate", "tube", "chain", "coupled", "chest", "crate", "lock", "bolt", "stack", "gear", "glass", "geode", "gate", "chameleon", "big", "parcel", "mixed", "moon", "roller", "wool", "icy", "duo", "cat"}
)

// MarblesCheck is what the app's solver found for a level. Status as in Check; when "ok": how full the belt gets at
// least, the difficulty and the extras the level uses.
type MarblesCheck struct {
	Status   string   `json:"status"`
	Par      int      `json:"par,omitempty"`
	Tier     int      `json:"tier,omitempty"`
	Label    string   `json:"label,omitempty"`
	Features []string `json:"features,omitempty"`
}

func (c MarblesCheck) solvable() bool {
	return c.Status == "ok" && c.Par >= 1 && c.Par <= maxMarblesPar && c.Tier >= 1 && c.Tier <= 5 && labels[c.Label]
}

// clean keeps what makes sense, so a broken entry never stops a device from syncing.
func (c MarblesCheck) clean() MarblesCheck {
	switch c.Status {
	case "ok":
		if !c.solvable() {
			return MarblesCheck{Status: "unknown"}
		}
	case "unsolvable", "unknown", "invalid":
		return MarblesCheck{Status: c.Status}
	default:
		return MarblesCheck{Status: "unknown"}
	}
	f := []string{}
	for _, x := range c.Features {
		if slices.Contains(marblesFeatures, x) && !slices.Contains(f, x) {
			f = append(f, x)
		}
	}
	c.Features = f
	return c
}

// MarblesLevel is a player's own Marbles level, in the shape the app keeps it.
type MarblesLevel struct {
	ID        string       `json:"id"`
	Name      string       `json:"name"`
	Rows      []string     `json:"rows"`
	Parts     []string     `json:"parts"`
	Covers    []string     `json:"covers"`
	Lanes     []string     `json:"lanes"`
	Room      int          `json:"room"`
	Check     MarblesCheck `json:"check"`
	UpdatedAt int64        `json:"updatedAt"`
	Deleted   bool         `json:"deleted,omitempty"`
	Author    string       `json:"author,omitempty"`
	Published string       `json:"publishedAt,omitempty"`
	// Copied: made from another level, as for Crates. Never cleared once set.
	Copied bool `json:"copied,omitempty"`
}

// MarblesShared is a published Marbles level, as everyone sees it.
type MarblesShared struct {
	ID        string   `json:"id"`
	Name      string   `json:"name"`
	Author    string   `json:"author"`
	Rows      []string `json:"rows"`
	Parts     []string `json:"parts"`
	Covers    []string `json:"covers"`
	Lanes     []string `json:"lanes"`
	Room      int      `json:"room"`
	Par       int      `json:"par"`
	Tier      int      `json:"tier"`
	Label     string   `json:"label"`
	Features  []string `json:"features"`
	Published string   `json:"publishedAt"`
}

// marblesExtra is what user_levels keeps of a Marbles level in its extra column (the rows go into rows).
type marblesExtra struct {
	Parts  []string `json:"parts"`
	Covers []string `json:"covers"`
	Lanes  []string `json:"lanes"`
	Room   int      `json:"room"`
}

// validMarbles tells whether a level is written as one: a board of at most 8 by 8 known cells with an entry for every
// letter on it, and covers, lanes and a room in their form. A draft may lack boxes and trays; whether it can be won is
// the app's check.
func validMarbles(rows, parts, covers, lanes []string, room int) bool {
	if len(rows) < 1 || len(rows) > marblesSide || len(covers) > marblesSide*marblesSide || len(lanes) > marblesLanes ||
		room < marblesMinRoom || room > marblesMaxRoom {
		return false
	}
	w := len(rows[0])
	if w < 1 || w > marblesSide {
		return false
	}
	letters := map[rune]bool{} // one entry each, so there are never more than letters
	for _, p := range parts {
		if !marblesBox.MatchString(p) && !marblesGiver.MatchString(p) || letters[rune(p[0])] {
			return false
		}
		letters[rune(p[0])] = true
	}
	for _, row := range rows {
		if len(row) != w {
			return false
		}
		for _, c := range row {
			if !strings.ContainsRune("#.=-|123456789", c) && !letters[c] {
				return false
			}
		}
	}
	for _, c := range covers {
		if marblesCover.MatchString(c) {
			continue
		}
		if !marblesFloor.MatchString(c) {
			return false
		}
		for _, layer := range strings.Split(c[6:], "/") {
			if len(layer) != int(c[3]-'0')*int(c[4]-'0') {
				return false
			}
		}
	}
	trays := 0
	for _, l := range lanes {
		if len(l) > 3*marblesTrays || !marblesLane.MatchString(l) {
			return false
		}
		trays += marblesTraysIn(l)
	}
	return trays <= marblesTrays
}

func marblesTraysIn(lane string) (n int) {
	for _, c := range lane {
		if c >= '1' && c <= '9' {
			n++
		}
	}
	return n
}

// part is what stands for a letter on the board, or "".
func (l MarblesLevel) part(letter byte) string {
	for _, p := range l.Parts {
		if p[0] == letter {
			return p
		}
	}
	return ""
}

// playable tells what a draft may still lack: a box, every entry of parts on the board once, doublers two cells wide,
// covers side by side on the board, and as many trays of each colour as its boxes fill. l is valid.
func (l MarblesLevel) playable() bool {
	w, h := len(l.Rows[0]), len(l.Rows)
	at := func(x, y int) byte {
		if x < 0 || y < 0 || x >= w || y >= h {
			return '#'
		}
		return l.Rows[y][x]
	}
	// how many times the marbles of a box there come out: twice for every doubler below it (as `times` in core/board.js)
	times := func(x, y int) int {
		n := 1
		for y++; y < h && n < 16; y++ {
			if at(x, y) == '=' {
				n *= 2
			}
		}
		return n
	}
	boxes, need := 0, [10]int{} // per colour the trays its boxes fill
	fill := func(color byte, sets, x, y int) {
		need[color-'0'] += sets * times(x, y)
	}
	put := func(color byte, x, y int) {
		boxes++
		fill(color, marblesSets, x, y)
	}
	const nowhere = -9 // for a box that may come out on any cell
	parts := map[byte]string{}
	for _, p := range l.Parts {
		parts[p[0]] = p
	}
	for y, row := range l.Rows {
		for x := 0; x < w; x++ {
			c := row[x]
			switch {
			case c == '#' || c == '.':
			case c == '-' || c == '|': // the other half of a big box: as many marbles again
				of, first := at(x-1, y), times(x-1, y)
				if c == '|' {
					of, first = at(x, y-1), times(x, y-1)
				}
				if p := l.part(of); p != "" && p[1] != 'F' && !strings.ContainsAny(p[1:], "+o") {
					of = p[1]
				}
				if of < '1' || of > '9' || times(x, y) > 1 || first > 1 {
					return false
				}
				need[of-'0'] += marblesSets
			case c == '=':
				if x++; at(x, y) != '=' {
					return false
				}
			case c <= '9':
				put(c, x, y)
			default:
				p := parts[c]
				if p == "" { // a second time
					return false
				}
				delete(parts, c)
				if p[1] != 'F' {
					switch {
					case len(p) > 4 && p[2] == '+': // three colours, a tray of each
						boxes++
						for _, color := range []byte{p[1], p[3], p[4]} {
							fill(color, 1, x, y)
						}
					case len(p) > 2 && p[2] == 'o': // two trays of its colour, and moons
						boxes++
						fill(p[1], 2, x, y)
					default:
						put(p[1], x, y)
					}
					continue
				}
				toX, toY := nowhere, nowhere
				switch p[2] {
				case '^':
					toX, toY = x, y-1
				case '>':
					toX, toY = x+1, y
				case 'v':
					toX, toY = x, y+1
				case '<':
					toX, toY = x-1, y
				}
				for i := 3; i < len(p); i++ {
					put(p[i], toX, toY)
				}
			}
		}
	}
	if len(parts) > 0 {
		return false
	}
	covered := map[[2]int]bool{}
	cats := 0
	for _, c := range l.Covers {
		if c[0] == 'n' { // its trail: empty cells and boxes, one cell each and not tied
			cats++
			x, y := int(c[1]-'0'), int(c[2]-'0')
			for i := 5; i < len(c); i++ {
				switch c[i] { // (at 5 the colon: where it starts)
				case '^':
					y--
				case '>':
					x++
				case 'v':
					y++
				case '<':
					x--
				}
				p := l.part(at(x, y))
				if strings.IndexByte("#=-|", at(x, y)) >= 0 || at(x+1, y) == '-' || at(x, y+1) == '|' || strings.Contains(p, "F") || strings.Contains(p, "=") ||
					covered[[2]int{x, y}] || cats > 1 {
					return false
				}
				covered[[2]int{x, y}] = true
			}
			continue
		}
		cx, cy, cw, ch := int(c[1]-'0'), int(c[2]-'0'), int(c[3]-'0'), int(c[4]-'0')
		for y := cy; y < cy+ch; y++ {
			for x := cx; x < cx+cw; x++ {
				if at(x, y) == '#' || covered[[2]int{x, y}] {
					return false
				}
				covered[[2]int{x, y}] = true
			}
		}
		if c[0] == 's' {
			for _, layer := range strings.Split(c[6:], "/") {
				for i := range len(layer) {
					put(layer[i], cx+i%cw, cy+i/cw)
				}
			}
		}
	}
	for _, lane := range l.Lanes {
		for _, c := range lane {
			if c >= '1' && c <= '9' {
				need[c-'0']--
			}
		}
	}
	return boxes > 0 && boxes <= marblesBoxes && need == [10]int{}
}

func (l MarblesLevel) valid() bool {
	return uuid.MatchString(l.ID) && validMarbles(l.Rows, l.Parts, l.Covers, l.Lanes, l.Room) && l.UpdatedAt > 0
}

func (l MarblesLevel) record() record {
	checked, _ := json.Marshal(l.Check.clean())
	extra, _ := json.Marshal(marblesExtra{Parts: list(l.Parts), Covers: list(l.Covers), Lanes: list(l.Lanes), Room: l.Room})
	return record{id: l.ID, name: cleanText(l.Name), rows: l.Rows, checked: string(checked), extra: string(extra),
		updatedAt: l.UpdatedAt, deleted: l.Deleted, author: l.Author, published: l.Published, copied: l.Copied,
		hashed: catalog.MarblesHashParts(l.Parts, l.Covers, l.Lanes, l.Room)}
}

func marblesLevel(r record) MarblesLevel {
	l := MarblesLevel{ID: r.id, Name: r.name, Rows: r.rows, UpdatedAt: r.updatedAt, Deleted: r.deleted,
		Author: r.author, Published: r.published, Copied: r.copied}
	json.Unmarshal([]byte(r.checked), &l.Check)
	var x marblesExtra
	json.Unmarshal([]byte(r.extra), &x)
	l.Parts, l.Covers, l.Lanes, l.Room = list(x.Parts), list(x.Covers), list(x.Lanes), x.Room
	return l
}

func marblesShared(l MarblesLevel) MarblesShared {
	return MarblesShared{ID: l.ID, Name: l.Name, Author: l.Author, Rows: l.Rows, Parts: l.Parts, Covers: l.Covers, Lanes: l.Lanes, Room: l.Room,
		Par: l.Check.Par, Tier: l.Check.Tier, Label: l.Check.Label, Features: list(l.Check.Features), Published: l.Published}
}

// SyncMarbles is Sync for Marbles: it takes in a device's own Marbles levels and returns all of the player's.
func SyncMarbles(ctx context.Context, d *sql.DB, user int64, levels []MarblesLevel) ([]MarblesLevel, error) {
	return marbles.sync(ctx, d, user, levels)
}

// MineMarbles returns the player's own Marbles levels, deleted ones included.
func MineMarbles(ctx context.Context, d *sql.DB, user int64) ([]MarblesLevel, error) {
	return marbles.mine(ctx, d, user)
}

// PublishMarbles is Publish for Marbles: the level must have a solution and is published only once; publishing the
// same layout again changes nothing.
func PublishMarbles(ctx context.Context, d *sql.DB, user int64, l MarblesLevel) (MarblesLevel, error) {
	if !l.valid() || !l.playable() {
		return MarblesLevel{}, ErrInvalid
	}
	if !l.Check.solvable() {
		return MarblesLevel{}, ErrUnchecked
	}
	return marbles.publish(ctx, d, user, l)
}

// ListMarbles returns the published Marbles levels, newest first.
func ListMarbles(ctx context.Context, d *sql.DB) ([]MarblesShared, error) {
	return marbles.list(ctx, d)
}

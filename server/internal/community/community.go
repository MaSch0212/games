// Package community stores the levels players build in the editor: their drafts, synced between their devices, and
// the levels they published for everyone to play. A published level never changes again.
//
// Each game with an editor (Crates, Bubbles, Hive, Jewels, Escape, Marbles) has its own levels in the same table: a kind tells them apart, and one
// game's sync or publish never sees, changes or reveals a level of another.
package community

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"regexp"
	"slices"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/MaSch0212/games/server/internal/catalog"
	"github.com/MaSch0212/games/server/internal/layout"
)

var (
	ErrInvalid   = errors.New("invalid level")
	ErrTooMany   = errors.New("too many levels")
	ErrNotYours  = errors.New("the level belongs to someone else")
	ErrPublished = errors.New("the level is published and cannot be changed")
	ErrUnchecked = errors.New("only a level with a solution can be published")
)

const (
	MaxLevels = 1000 // per player and game, deleted ones included
	maxName   = 60   // characters
	maxShared = 2000 // the newest published levels listed
)

var (
	uuid   = regexp.MustCompile(`^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$`)
	mech   = regexp.MustCompile(`^[a-z]{1,16}$`)
	labels = map[string]bool{"Easy": true, "Medium": true, "Hard": true, "Expert": true, "Master": true}
)

// kind is what differs between the games' own levels in storage: which rows of user_levels are theirs, and which
// collection of the levels table their published levels go into.
type kind struct {
	game       string
	collection string
	// reusable: collections of the levels table whose ids a published level may take (a copied endless level keeps
	// its id); any other level there (a campaign level, another game's) keeps its id to itself.
	reusable []string
}

var (
	crates  = book[Level, Shared]{kind{game: "crates", collection: "community", reusable: []string{"endless", "community"}}, cratesLevel, shared}
	bubbles = book[BubblesLevel, BubblesShared]{kind{game: "bubbles", collection: "bubbles-community", reusable: []string{"bubbles-community"}}, bubblesLevel, bubblesShared}
	hive    = book[HiveLevel, HiveShared]{kind{game: "hive", collection: "hive-community", reusable: []string{"hive-community"}}, hiveLevel, hiveShared}
	jewels  = book[JewelsLevel, JewelsShared]{kind{game: "jewels", collection: "jewels-community", reusable: []string{"jewels-community"}}, jewelsLevel, jewelsShared}
	escape  = book[EscapeLevel, EscapeShared]{kind{game: "escape", collection: "escape-community", reusable: []string{"escape-community"}}, escapeLevel, escapeShared}
	marbles = book[MarblesLevel, MarblesShared]{kind{game: "marbles", collection: "marbles-community", reusable: []string{"marbles-community"}}, marblesLevel, marblesShared}
)

// ownLevel is a level of a game in the shape the app keeps it.
type ownLevel interface {
	valid() bool
	record() record
}

// book is a game's own levels: the app's shape of one (L), and a published one as everyone sees it (S).
type book[L ownLevel, S any] struct {
	kind
	level  func(record) L
	shared func(L) S
}

func (b book[L, S]) sync(ctx context.Context, d *sql.DB, user int64, levels []L) ([]L, error) {
	if len(levels) > MaxLevels {
		return nil, ErrTooMany
	}
	in := make([]record, 0, len(levels))
	for _, l := range levels {
		if l.valid() {
			in = append(in, l.record())
		}
	}
	out, err := syncKind(ctx, d, user, b.kind, in)
	return each(out, b.level), err
}

func (b book[L, S]) mine(ctx context.Context, d *sql.DB, user int64) ([]L, error) {
	out, err := mineKind(ctx, d, user, b.kind)
	return each(out, b.level), err
}

// publish shares a level the game has checked: valid, and with a solution.
func (b book[L, S]) publish(ctx context.Context, d *sql.DB, user int64, l L) (L, error) {
	r, err := publishKind(ctx, d, user, b.kind, l.record(), func(r record) any { return b.shared(b.level(r)) })
	if err != nil {
		var none L
		return none, err
	}
	return b.level(r), nil
}

func (b book[L, S]) list(ctx context.Context, d *sql.DB) ([]S, error) {
	out, err := listKind(ctx, d, b.kind)
	return each(out, func(r record) S { return b.shared(b.level(r)) }), err
}

func each[A, B any](in []A, f func(A) B) []B {
	out := make([]B, len(in))
	for i, a := range in {
		out[i] = f(a)
	}
	return out
}

// list is a list as JSON has it: [] when there is none.
func list[T any](in []T) []T {
	if in == nil {
		return []T{}
	}
	return in
}

// record is a level as user_levels keeps it, alike for every game: what differs is in checked and extra (JSON).
type record struct {
	id        string
	name      string
	rows      []string
	checked   string
	extra     string
	updatedAt int64
	deleted   bool
	author    string
	published string
	copied    bool
	// what the layout hash takes besides the rows (catalog.HiveHashParts, catalog.EscapeHashParts, catalog.MarblesHashParts)
	hashed []string
}

// Check is what the app's solver found for a layout. Status: "ok" (solvable; the other fields are set), "unsolvable",
// "unknown" (too large to decide) or "invalid".
type Check struct {
	Status string   `json:"status"`
	Par    int      `json:"par,omitempty"`
	Score  int      `json:"score,omitempty"`
	Tier   int      `json:"tier,omitempty"`
	Label  string   `json:"label,omitempty"`
	Mech   []string `json:"mech,omitempty"`
}

func (c Check) solvable() bool {
	return c.Status == "ok" && c.Par >= 1 && c.Par <= 1_000_000 && c.Tier >= 1 && c.Tier <= 5 && labels[c.Label] &&
		c.Score >= 0 && c.Score <= 100
}

// clean keeps what makes sense, so a broken entry never stops a device from syncing.
func (c Check) clean() Check {
	switch c.Status {
	case "ok":
		if !c.solvable() {
			return Check{Status: "unknown"}
		}
	case "unsolvable", "unknown", "invalid":
		return Check{Status: c.Status}
	default:
		return Check{Status: "unknown"}
	}
	c.Mech = cleanMech(c.Mech)
	return c
}

// cleanMech keeps the mechanic names that look like one, at most 32.
func cleanMech(in []string) []string {
	m := []string{}
	for _, x := range in {
		if mech.MatchString(x) && len(m) < 32 {
			m = append(m, x)
		}
	}
	return m
}

// Level is a player's own Crates level, in the shape the app keeps it.
type Level struct {
	ID        string   `json:"id"`
	Name      string   `json:"name"`
	Rows      []string `json:"rows"`
	Check     Check    `json:"check"`
	UpdatedAt int64    `json:"updatedAt"`
	Deleted   bool     `json:"deleted,omitempty"`
	Author    string   `json:"author,omitempty"`
	Published string   `json:"publishedAt,omitempty"`
	// Copied: made from another level; the app never shows its best solution. Never cleared once set.
	Copied bool `json:"copied,omitempty"`
}

// Shared is a published Crates level, as everyone sees it.
type Shared struct {
	ID        string   `json:"id"`
	Name      string   `json:"name"`
	Author    string   `json:"author"`
	Rows      []string `json:"rows"`
	Par       int      `json:"par"`
	Score     int      `json:"score"`
	Tier      int      `json:"tier"`
	Label     string   `json:"label"`
	Mech      []string `json:"mech"`
	Published string   `json:"publishedAt"`
}

// cleanText trims a name to one line of at most maxName characters.
func cleanText(s string) string {
	s = strings.Join(strings.FieldsFunc(s, func(r rune) bool { return r < 0x20 || r == 0x7f }), " ")
	s = strings.TrimSpace(s)
	if utf8.RuneCountInString(s) > maxName {
		s = string([]rune(s)[:maxName])
	}
	return s
}

func (l Level) valid() bool {
	return uuid.MatchString(l.ID) && layout.Valid(l.Rows) && l.UpdatedAt > 0
}

func (l Level) record() record {
	checked, _ := json.Marshal(l.Check.clean())
	return record{id: l.ID, name: cleanText(l.Name), rows: l.Rows, checked: string(checked), extra: "{}",
		updatedAt: l.UpdatedAt, deleted: l.Deleted, author: l.Author, published: l.Published, copied: l.Copied}
}

func cratesLevel(r record) Level {
	l := Level{ID: r.id, Name: r.name, Rows: r.rows, UpdatedAt: r.updatedAt, Deleted: r.deleted, Author: r.author,
		Published: r.published, Copied: r.copied}
	json.Unmarshal([]byte(r.checked), &l.Check)
	return l
}

// Sync takes in a device's own levels and returns all of the player's. Per level the newer edit wins; published
// levels stay as they are, and levels of other players are left alone. Entries that make no sense are skipped.
func Sync(ctx context.Context, d *sql.DB, user int64, levels []Level) ([]Level, error) {
	return crates.sync(ctx, d, user, levels)
}

// Mine returns the player's own levels, deleted ones included.
func Mine(ctx context.Context, d *sql.DB, user int64) ([]Level, error) {
	return crates.mine(ctx, d, user)
}

// Publish stores the level as given and shares it with everyone. It must have a solution (the app's solver decides)
// and can be published only once; publishing the same layout again changes nothing.
func Publish(ctx context.Context, d *sql.DB, user int64, l Level) (Level, error) {
	if !l.valid() || !layout.HasTarget(l.Rows) {
		return Level{}, ErrInvalid
	}
	if !l.Check.solvable() {
		return Level{}, ErrUnchecked
	}
	return crates.publish(ctx, d, user, l)
}

func shared(l Level) Shared {
	return Shared{ID: l.ID, Name: l.Name, Author: l.Author, Rows: l.Rows, Par: l.Check.Par, Score: l.Check.Score,
		Tier: l.Check.Tier, Label: l.Check.Label, Mech: list(l.Check.Mech), Published: l.Published}
}

// List returns the published levels, newest first.
func List(ctx context.Context, d *sql.DB) ([]Shared, error) {
	return crates.list(ctx, d)
}

// The storage below is the same for every game; the functions above and in the other games' files check a game's levels and turn
// them into records and back.

type stored struct {
	owner     int64
	game      string
	updatedAt int64
	published bool
	rows      string
	extra     string
}

func find(ctx context.Context, tx *sql.Tx, id string) (*stored, error) {
	var s stored
	var published sql.NullString
	err := tx.QueryRowContext(ctx, `SELECT user_id, game, updated_at, published_at, rows, extra FROM user_levels WHERE id = ?`, id).
		Scan(&s.owner, &s.game, &s.updatedAt, &published, &s.rows, &s.extra)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, nil
	}
	s.published = published.Valid
	return &s, err
}

func count(ctx context.Context, tx *sql.Tx, user int64, k kind) (int, error) {
	var n int
	err := tx.QueryRowContext(ctx, `SELECT COUNT(*) FROM user_levels WHERE user_id = ? AND game = ?`, user, k.game).Scan(&n)
	return n, err
}

// syncKind stores the device's levels (already checked and cleaned) of one game and returns all of the player's.
func syncKind(ctx context.Context, d *sql.DB, user int64, k kind, levels []record) ([]record, error) {
	tx, err := d.BeginTx(ctx, nil)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()
	n, err := count(ctx, tx, user, k)
	if err != nil {
		return nil, err
	}
	for _, l := range levels {
		s, err := find(ctx, tx, l.id)
		if err != nil {
			return nil, err
		}
		joined := strings.Join(l.rows, "\n")
		switch {
		case s == nil:
			if n >= MaxLevels {
				return nil, ErrTooMany
			}
			n++
			_, err = tx.ExecContext(ctx, `INSERT INTO user_levels (id, user_id, game, name, rows, checked, extra, updated_at, deleted, copied)
				VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, l.id, user, k.game, l.name, joined, l.checked, l.extra, l.updatedAt, l.deleted, l.copied)
		case s.owner != user || s.game != k.game:
			continue
		case s.published || l.updatedAt <= s.updatedAt:
			// the copied mark is taken from any device, also with an older edit
			if l.copied {
				_, err = tx.ExecContext(ctx, `UPDATE user_levels SET copied = 1 WHERE id = ?`, l.id)
			}
		default:
			_, err = tx.ExecContext(ctx, `UPDATE user_levels SET name = ?, rows = ?, checked = ?, extra = ?, updated_at = ?,
				deleted = ?, copied = copied OR ? WHERE id = ?`,
				l.name, joined, l.checked, l.extra, l.updatedAt, l.deleted, l.copied, l.id)
		}
		if err != nil {
			return nil, err
		}
	}
	all, err := mine(ctx, tx, user, k)
	if err != nil {
		return nil, err
	}
	return all, tx.Commit()
}

func mineKind(ctx context.Context, d *sql.DB, user int64, k kind) ([]record, error) {
	tx, err := d.BeginTx(ctx, nil)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()
	return mine(ctx, tx, user, k)
}

func mine(ctx context.Context, tx *sql.Tx, user int64, k kind) ([]record, error) {
	rows, err := tx.QueryContext(ctx, `SELECT id, name, rows, checked, extra, updated_at, deleted, author, published_at, copied
		FROM user_levels WHERE user_id = ? AND game = ? ORDER BY updated_at`, user, k.game)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []record{}
	for rows.Next() {
		var r record
		var layoutRows string
		var published sql.NullString
		if err := rows.Scan(&r.id, &r.name, &layoutRows, &r.checked, &r.extra, &r.updatedAt, &r.deleted, &r.author, &published, &r.copied); err != nil {
			return nil, err
		}
		r.rows = strings.Split(layoutRows, "\n")
		r.published = published.String
		out = append(out, r)
	}
	return out, rows.Err()
}

// publishKind stores a level of one game (checked, with a solution) as published and puts it into the game's
// collection of the levels table, with data as everyone sees it (made by shared from the stored level).
func publishKind(ctx context.Context, d *sql.DB, user int64, k kind, l record, shared func(record) any) (record, error) {
	l.author, l.deleted = cleanText(l.author), false
	tx, err := d.BeginTx(ctx, nil)
	if err != nil {
		return record{}, err
	}
	defer tx.Rollback()
	s, err := find(ctx, tx, l.id)
	if err != nil {
		return record{}, err
	}
	joined := strings.Join(l.rows, "\n")
	switch {
	case s != nil && (s.owner != user || s.game != k.game):
		return record{}, ErrNotYours
	case s != nil && s.published && (s.rows != joined || s.extra != l.extra):
		return record{}, ErrPublished
	case s != nil && s.published:
		all, err := mine(ctx, tx, user, k)
		if err != nil {
			return record{}, err
		}
		for _, x := range all {
			if x.id == l.id {
				return x, nil
			}
		}
	}
	// a campaign level keeps its id
	var collection string
	err = tx.QueryRowContext(ctx, `SELECT collection FROM levels WHERE id = ?`, l.id).Scan(&collection)
	if err == nil && !slices.Contains(k.reusable, collection) {
		return record{}, ErrNotYours
	}
	if err != nil && !errors.Is(err, sql.ErrNoRows) {
		return record{}, err
	}
	if s == nil {
		n, err := count(ctx, tx, user, k)
		if err != nil {
			return record{}, err
		}
		if n >= MaxLevels {
			return record{}, ErrTooMany
		}
	} else if s.updatedAt > l.updatedAt {
		l.updatedAt = s.updatedAt
	}
	l.published = time.Now().UTC().Format(time.RFC3339)
	if _, err := tx.ExecContext(ctx, `
		INSERT INTO user_levels (id, user_id, game, name, rows, checked, extra, updated_at, deleted, author, published_at, copied)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)
		ON CONFLICT (id) DO UPDATE SET name = excluded.name, rows = excluded.rows, checked = excluded.checked,
			extra = excluded.extra, updated_at = excluded.updated_at, deleted = 0, author = excluded.author,
			published_at = excluded.published_at, copied = user_levels.copied OR excluded.copied`,
		l.id, user, k.game, l.name, joined, l.checked, l.extra, l.updatedAt, l.author, l.published, l.copied); err != nil {
		return record{}, err
	}
	if err := tx.QueryRowContext(ctx, `SELECT copied FROM user_levels WHERE id = ?`, l.id).Scan(&l.copied); err != nil {
		return record{}, err
	}
	data, _ := json.Marshal(shared(l))
	if _, err := tx.ExecContext(ctx, `
		INSERT INTO levels (id, collection, rows, data, layout_hash, active) VALUES (?, ?, ?, ?, ?, 1)
		ON CONFLICT (id) DO UPDATE SET collection = excluded.collection, rows = excluded.rows, data = excluded.data,
			layout_hash = excluded.layout_hash, active = 1`,
		l.id, k.collection, joined, string(data), catalog.LayoutHash(l.rows, l.hashed...)); err != nil {
		return record{}, err
	}
	return l, tx.Commit()
}

// listKind returns the published levels of one game, newest first.
func listKind(ctx context.Context, d *sql.DB, k kind) ([]record, error) {
	rows, err := d.QueryContext(ctx, `SELECT id, name, rows, checked, extra, author, published_at FROM user_levels
		WHERE published_at IS NOT NULL AND game = ? ORDER BY published_at DESC, rowid DESC LIMIT ?`, k.game, maxShared)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []record{}
	for rows.Next() {
		var r record
		var layoutRows string
		if err := rows.Scan(&r.id, &r.name, &layoutRows, &r.checked, &r.extra, &r.author, &r.published); err != nil {
			return nil, err
		}
		r.rows = strings.Split(layoutRows, "\n")
		out = append(out, r)
	}
	return out, rows.Err()
}

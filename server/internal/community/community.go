// Package community stores the levels players build in the editor: their drafts, synced between their devices, and
// the levels they published for everyone to play. A published level never changes again.
package community

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"regexp"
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
	MaxLevels = 1000 // per player, deleted ones included
	maxName   = 60   // characters
	maxShared = 2000 // the newest published levels listed
)

var (
	uuid   = regexp.MustCompile(`^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$`)
	mech   = regexp.MustCompile(`^[a-z]{1,16}$`)
	labels = map[string]bool{"Easy": true, "Medium": true, "Hard": true, "Expert": true, "Master": true}
)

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
	m := []string{}
	for _, x := range c.Mech {
		if mech.MatchString(x) && len(m) < 32 {
			m = append(m, x)
		}
	}
	c.Mech = m
	return c
}

// Level is a player's own level, in the shape the app keeps it.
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

// Shared is a published level, as everyone sees it.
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

func valid(l Level) bool {
	return uuid.MatchString(l.ID) && layout.Valid(l.Rows) && l.UpdatedAt > 0
}

type stored struct {
	owner     int64
	updatedAt int64
	published bool
	rows      string
}

func find(ctx context.Context, tx *sql.Tx, id string) (*stored, error) {
	var s stored
	var published sql.NullString
	err := tx.QueryRowContext(ctx, `SELECT user_id, updated_at, published_at, rows FROM user_levels WHERE id = ?`, id).
		Scan(&s.owner, &s.updatedAt, &published, &s.rows)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, nil
	}
	s.published = published.Valid
	return &s, err
}

// Sync takes in a device's own levels and returns all of the player's. Per level the newer edit wins; published
// levels stay as they are, and levels of other players are left alone. Entries that make no sense are skipped.
func Sync(ctx context.Context, d *sql.DB, user int64, levels []Level) ([]Level, error) {
	if len(levels) > MaxLevels {
		return nil, ErrTooMany
	}
	tx, err := d.BeginTx(ctx, nil)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()
	var count int
	if err := tx.QueryRowContext(ctx, `SELECT COUNT(*) FROM user_levels WHERE user_id = ?`, user).Scan(&count); err != nil {
		return nil, err
	}
	for _, l := range levels {
		if !valid(l) {
			continue
		}
		s, err := find(ctx, tx, l.ID)
		if err != nil {
			return nil, err
		}
		checked, _ := json.Marshal(l.Check.clean())
		switch {
		case s == nil:
			if count >= MaxLevels {
				return nil, ErrTooMany
			}
			count++
			_, err = tx.ExecContext(ctx, `INSERT INTO user_levels (id, user_id, name, rows, checked, updated_at, deleted, copied)
				VALUES (?, ?, ?, ?, ?, ?, ?, ?)`, l.ID, user, cleanText(l.Name), strings.Join(l.Rows, "\n"), string(checked), l.UpdatedAt, l.Deleted, l.Copied)
		case s.owner != user:
			continue
		case s.published || l.UpdatedAt <= s.updatedAt:
			// the copied mark is taken from any device, also with an older edit
			if l.Copied {
				_, err = tx.ExecContext(ctx, `UPDATE user_levels SET copied = 1 WHERE id = ?`, l.ID)
			}
		default:
			_, err = tx.ExecContext(ctx, `UPDATE user_levels SET name = ?, rows = ?, checked = ?, updated_at = ?, deleted = ?,
				copied = copied OR ? WHERE id = ?`,
				cleanText(l.Name), strings.Join(l.Rows, "\n"), string(checked), l.UpdatedAt, l.Deleted, l.Copied, l.ID)
		}
		if err != nil {
			return nil, err
		}
	}
	all, err := mine(ctx, tx, user)
	if err != nil {
		return nil, err
	}
	return all, tx.Commit()
}

// Mine returns the player's own levels, deleted ones included.
func Mine(ctx context.Context, d *sql.DB, user int64) ([]Level, error) {
	tx, err := d.BeginTx(ctx, nil)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()
	return mine(ctx, tx, user)
}

func mine(ctx context.Context, tx *sql.Tx, user int64) ([]Level, error) {
	rows, err := tx.QueryContext(ctx, `SELECT id, name, rows, checked, updated_at, deleted, author, published_at, copied
		FROM user_levels WHERE user_id = ? ORDER BY updated_at`, user)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []Level{}
	for rows.Next() {
		var l Level
		var layoutRows, checked string
		var published sql.NullString
		if err := rows.Scan(&l.ID, &l.Name, &layoutRows, &checked, &l.UpdatedAt, &l.Deleted, &l.Author, &published, &l.Copied); err != nil {
			return nil, err
		}
		l.Rows = strings.Split(layoutRows, "\n")
		json.Unmarshal([]byte(checked), &l.Check)
		l.Published = published.String
		out = append(out, l)
	}
	return out, rows.Err()
}

// Publish stores the level as given and shares it with everyone. It must have a solution (the app's solver decides)
// and can be published only once; publishing the same layout again changes nothing.
func Publish(ctx context.Context, d *sql.DB, user int64, l Level) (Level, error) {
	if !valid(l) || !layout.HasTarget(l.Rows) {
		return Level{}, ErrInvalid
	}
	if !l.Check.solvable() {
		return Level{}, ErrUnchecked
	}
	l.Check = l.Check.clean()
	l.Name, l.Author, l.Deleted = cleanText(l.Name), cleanText(l.Author), false
	tx, err := d.BeginTx(ctx, nil)
	if err != nil {
		return Level{}, err
	}
	defer tx.Rollback()
	s, err := find(ctx, tx, l.ID)
	if err != nil {
		return Level{}, err
	}
	switch {
	case s != nil && s.owner != user:
		return Level{}, ErrNotYours
	case s != nil && s.published && s.rows != strings.Join(l.Rows, "\n"):
		return Level{}, ErrPublished
	case s != nil && s.published:
		all, err := mine(ctx, tx, user)
		if err != nil {
			return Level{}, err
		}
		for _, x := range all {
			if x.ID == l.ID {
				return x, nil
			}
		}
	}
	// a campaign level keeps its id
	var collection string
	err = tx.QueryRowContext(ctx, `SELECT collection FROM levels WHERE id = ?`, l.ID).Scan(&collection)
	if err == nil && collection != "endless" && collection != "community" {
		return Level{}, ErrNotYours
	}
	if err != nil && !errors.Is(err, sql.ErrNoRows) {
		return Level{}, err
	}
	if s == nil {
		var count int
		if err := tx.QueryRowContext(ctx, `SELECT COUNT(*) FROM user_levels WHERE user_id = ?`, user).Scan(&count); err != nil {
			return Level{}, err
		}
		if count >= MaxLevels {
			return Level{}, ErrTooMany
		}
	} else if s.updatedAt > l.UpdatedAt {
		l.UpdatedAt = s.updatedAt
	}
	l.Published = time.Now().UTC().Format(time.RFC3339)
	checked, _ := json.Marshal(l.Check)
	joined := strings.Join(l.Rows, "\n")
	if _, err := tx.ExecContext(ctx, `
		INSERT INTO user_levels (id, user_id, name, rows, checked, updated_at, deleted, author, published_at, copied)
		VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?)
		ON CONFLICT (id) DO UPDATE SET name = excluded.name, rows = excluded.rows, checked = excluded.checked,
			updated_at = excluded.updated_at, deleted = 0, author = excluded.author, published_at = excluded.published_at,
			copied = user_levels.copied OR excluded.copied`,
		l.ID, user, l.Name, joined, string(checked), l.UpdatedAt, l.Author, l.Published, l.Copied); err != nil {
		return Level{}, err
	}
	if err := tx.QueryRowContext(ctx, `SELECT copied FROM user_levels WHERE id = ?`, l.ID).Scan(&l.Copied); err != nil {
		return Level{}, err
	}
	data, _ := json.Marshal(shared(l))
	if _, err := tx.ExecContext(ctx, `
		INSERT INTO levels (id, collection, rows, data, layout_hash, active) VALUES (?, 'community', ?, ?, ?, 1)
		ON CONFLICT (id) DO UPDATE SET collection = 'community', rows = excluded.rows, data = excluded.data,
			layout_hash = excluded.layout_hash, active = 1`,
		l.ID, joined, string(data), catalog.LayoutHash(l.Rows)); err != nil {
		return Level{}, err
	}
	return l, tx.Commit()
}

func shared(l Level) Shared {
	m := l.Check.Mech
	if m == nil {
		m = []string{}
	}
	return Shared{ID: l.ID, Name: l.Name, Author: l.Author, Rows: l.Rows, Par: l.Check.Par, Score: l.Check.Score,
		Tier: l.Check.Tier, Label: l.Check.Label, Mech: m, Published: l.Published}
}

// List returns the published levels, newest first.
func List(ctx context.Context, d *sql.DB) ([]Shared, error) {
	rows, err := d.QueryContext(ctx, `SELECT id, name, rows, checked, author, published_at FROM user_levels
		WHERE published_at IS NOT NULL ORDER BY published_at DESC, rowid DESC LIMIT ?`, maxShared)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []Shared{}
	for rows.Next() {
		var l Level
		var layoutRows, checked string
		if err := rows.Scan(&l.ID, &l.Name, &layoutRows, &checked, &l.Author, &l.Published); err != nil {
			return nil, err
		}
		l.Rows = strings.Split(layoutRows, "\n")
		json.Unmarshal([]byte(checked), &l.Check)
		out = append(out, shared(l))
	}
	return out, rows.Err()
}

// Package ratings stores the players' anonymous level ratings.
package ratings

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"regexp"
	"strings"
	"time"

	"github.com/MaSch0212/games/server/internal/catalog"
)

var (
	ErrInvalid      = errors.New("invalid rating")
	ErrUnknownLevel = errors.New("unknown level")
)

// Submission is what a player sends.
type Submission struct {
	Level string   `json:"level"`
	Stars int      `json:"stars"`
	Rows  []string `json:"rows"`
	App   string   `json:"app"`
}

// Rating is one stored vote, for the owner's export.
type Rating struct {
	ID         int64    `json:"id"`
	Level      string   `json:"level"`
	Collection string   `json:"collection"`
	Number     int      `json:"number"` // campaign and lab: the number shown in the game
	Name       string   `json:"name"`
	Stars      int      `json:"stars"`
	AppVersion string   `json:"appVersion"`
	CreatedAt  string   `json:"createdAt"`
	LayoutHash string   `json:"layoutHash"`
	Rows       []string `json:"rows"`
}

var (
	uuid = regexp.MustCompile(`^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$`)
	// starts with a digit, so it can never be read as a spreadsheet formula
	version = regexp.MustCompile(`^([0-9][0-9A-Za-z.+-]{0,31})?$`)
	row     = regexp.MustCompile(`^[# @+$.*ABCabcO~^v<>xyzXYZ123]{1,32}$`)
)

func validLayout(rows []string) bool {
	if len(rows) < 3 || len(rows) > 32 {
		return false
	}
	players := 0
	for _, r := range rows {
		if !row.MatchString(r) {
			return false
		}
		players += strings.Count(r, "@") + strings.Count(r, "+")
	}
	return players == 1
}

// Add stores a vote. A level the server does not know is an endless level and is stored along with it.
func Add(ctx context.Context, d *sql.DB, s Submission) error {
	if !uuid.MatchString(s.Level) || s.Stars < 1 || s.Stars > 5 || !version.MatchString(s.App) ||
		(s.Rows != nil && !validLayout(s.Rows)) {
		return ErrInvalid
	}
	tx, err := d.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()

	var layout string
	err = tx.QueryRowContext(ctx, `SELECT rows FROM levels WHERE id = ?`, s.Level).Scan(&layout)
	switch {
	case errors.Is(err, sql.ErrNoRows):
		if s.Rows == nil {
			return ErrUnknownLevel
		}
		data, _ := json.Marshal(map[string]any{"id": s.Level, "rows": s.Rows})
		if _, err := tx.ExecContext(ctx, `
			INSERT INTO levels (id, collection, rows, data, layout_hash, active) VALUES (?, 'endless', ?, ?, ?, 0)`,
			s.Level, strings.Join(s.Rows, "\n"), string(data), catalog.LayoutHash(s.Rows)); err != nil {
			return err
		}
	case err != nil:
		return err
	}
	rows := s.Rows
	if rows == nil {
		rows = strings.Split(layout, "\n")
	}
	if _, err := tx.ExecContext(ctx, `
		INSERT INTO ratings (level_id, layout_hash, rows, stars, app_version, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
		s.Level, catalog.LayoutHash(rows), strings.Join(rows, "\n"), s.Stars, s.App, time.Now().UTC().Format(time.RFC3339)); err != nil {
		return err
	}
	return tx.Commit()
}

// List returns all votes, oldest first.
func List(ctx context.Context, d *sql.DB) ([]Rating, error) {
	found, err := d.QueryContext(ctx, `
		SELECT r.id, r.level_id, l.collection, l.position, l.data, r.stars, r.app_version, r.created_at, r.layout_hash, r.rows
		FROM ratings r JOIN levels l ON l.id = r.level_id ORDER BY r.id`)
	if err != nil {
		return nil, err
	}
	defer found.Close()
	all := []Rating{}
	for found.Next() {
		var r Rating
		var position int
		var data, rows string
		if err := found.Scan(&r.ID, &r.Level, &r.Collection, &position, &data, &r.Stars, &r.AppVersion, &r.CreatedAt, &r.LayoutHash, &rows); err != nil {
			return nil, err
		}
		var level struct {
			N    int    `json:"n"`
			Name string `json:"name"`
		}
		json.Unmarshal([]byte(data), &level)
		r.Name, r.Number = level.Name, level.N
		if r.Collection == "campaign" {
			r.Number = position + 1
		}
		r.Rows = strings.Split(rows, "\n")
		all = append(all, r)
	}
	return all, found.Err()
}

package feedback

import (
	"context"
	"database/sql"
	"time"
)

// Sent is a report a signed-in player sent.
type Sent struct {
	Number int    `json:"number"`
	URL    string `json:"url"`
	Kind   string `json:"kind"`
	Title  string `json:"title"`
	At     string `json:"at"` // UTC, RFC 3339
}

// maxSent is how many a player is shown, the newest first.
const maxSent = 100

// Keep remembers whose report an issue is.
func (c *Client) Keep(ctx context.Context, d *sql.DB, user int64, r Report, made Issue) (Sent, error) {
	s := Sent{Number: made.Number, URL: made.URL, Kind: r.Kind, Title: r.Title, At: time.Now().UTC().Format(time.RFC3339)}
	_, err := d.ExecContext(ctx, `INSERT INTO feedback (repo, number, user_id, kind, title, url, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
		c.Repo, s.Number, user, s.Kind, s.Title, s.URL, s.At)
	return s, err
}

// Mine lists what a player sent to this repository.
func (c *Client) Mine(ctx context.Context, d *sql.DB, user int64) ([]Sent, error) {
	rows, err := d.QueryContext(ctx, `SELECT number, url, kind, title, created_at FROM feedback WHERE user_id = ? AND repo = ? ORDER BY number DESC LIMIT ?`, user, c.Repo, maxSent)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	all := []Sent{}
	for rows.Next() {
		var s Sent
		if err := rows.Scan(&s.Number, &s.URL, &s.Kind, &s.Title, &s.At); err != nil {
			return nil, err
		}
		all = append(all, s)
	}
	return all, rows.Err()
}

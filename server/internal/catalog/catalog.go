// Package catalog imports the level files into the database and builds the document the app downloads.
package catalog

import (
	"context"
	"crypto/sha256"
	"database/sql"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io/fs"
	"strings"
)

// Set is one round of the AI lab. Specs and columns are passed through to the app.
type Set struct {
	Key     string            `json:"key"`
	Title   string            `json:"title"`
	Specs   json.RawMessage   `json:"specs,omitempty"`
	Columns json.RawMessage   `json:"columns"`
	Levels  []json.RawMessage `json:"levels"`
}

// Lab is the temporary AI lab.
type Lab struct {
	Sets []Set `json:"sets"`
}

// Document is everything the app downloads. Version changes exactly when the rest does.
type Document struct {
	Version  string            `json:"version"`
	Campaign []json.RawMessage `json:"campaign"`
	Lab      Lab               `json:"lab"`
}

type level struct {
	ID   string   `json:"id"`
	Rows []string `json:"rows"`
}

func readJSON(files fs.FS, name string, into any) error {
	raw, err := fs.ReadFile(files, name)
	if err != nil {
		return err
	}
	if err := json.Unmarshal(raw, into); err != nil {
		return fmt.Errorf("%s: %w", name, err)
	}
	return nil
}

// LayoutHash identifies a layout, so a rating can tell which version of a level it was given for.
func LayoutHash(rows []string) string {
	sum := sha256.Sum256([]byte(strings.Join(rows, "\n")))
	return hex.EncodeToString(sum[:])
}

// Import replaces the campaign and lab levels with those of the files, in one transaction.
func Import(ctx context.Context, d *sql.DB, files fs.FS) error {
	var campaign struct {
		Levels []json.RawMessage `json:"levels"`
	}
	var lab Lab
	var ratings map[string]json.RawMessage
	if err := readJSON(files, "levels.json", &campaign); err != nil {
		return err
	}
	if err := readJSON(files, "compare-levels.json", &lab); err != nil {
		return err
	}
	if err := readJSON(files, "compare-ratings.json", &ratings); err != nil {
		return err
	}

	tx, err := d.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	if _, err := tx.ExecContext(ctx, `UPDATE levels SET active = 0 WHERE collection IN ('campaign', 'lab')`); err != nil {
		return err
	}
	put := func(collection, set string, position int, raw json.RawMessage) error {
		var l level
		if err := json.Unmarshal(raw, &l); err != nil || l.ID == "" || len(l.Rows) == 0 {
			return fmt.Errorf("%s level %d: needs an id and rows (%v)", collection, position+1, err)
		}
		_, err := tx.ExecContext(ctx, `
			INSERT INTO levels (id, collection, set_key, position, rows, data, layout_hash, active)
			VALUES (?, ?, ?, ?, ?, ?, ?, 1)
			ON CONFLICT (id) DO UPDATE SET collection = excluded.collection, set_key = excluded.set_key,
				position = excluded.position, rows = excluded.rows, data = excluded.data,
				layout_hash = excluded.layout_hash, active = 1`,
			l.ID, collection, set, position, strings.Join(l.Rows, "\n"), string(raw), LayoutHash(l.Rows))
		return err
	}
	for i, raw := range campaign.Levels {
		if err := put("campaign", "", i, raw); err != nil {
			return err
		}
	}
	position := 0
	for i, set := range lab.Sets {
		for _, raw := range set.Levels {
			var fields map[string]json.RawMessage
			var id string
			if err := json.Unmarshal(raw, &fields); err != nil {
				return err
			}
			json.Unmarshal(fields["id"], &id)
			if rating, ok := ratings[id]; ok {
				fields["rating"] = rating
				if raw, err = json.Marshal(fields); err != nil {
					return err
				}
			}
			if err := put("lab", set.Key, position, raw); err != nil {
				return err
			}
			position++
		}
		lab.Sets[i].Levels = nil
	}
	sets, err := json.Marshal(lab.Sets)
	if err != nil {
		return err
	}
	if _, err := tx.ExecContext(ctx, `INSERT INTO meta (key, value) VALUES ('lab_sets', ?)
		ON CONFLICT (key) DO UPDATE SET value = excluded.value`, string(sets)); err != nil {
		return err
	}
	return tx.Commit()
}

// Load builds the document from the active levels, and its JSON.
func Load(ctx context.Context, d *sql.DB) (Document, []byte, error) {
	doc := Document{Campaign: []json.RawMessage{}}
	var sets string
	if err := d.QueryRowContext(ctx, `SELECT value FROM meta WHERE key = 'lab_sets'`).Scan(&sets); err != nil {
		return doc, nil, err
	}
	if err := json.Unmarshal([]byte(sets), &doc.Lab.Sets); err != nil {
		return doc, nil, err
	}
	index := map[string]int{}
	for i := range doc.Lab.Sets {
		index[doc.Lab.Sets[i].Key] = i
		doc.Lab.Sets[i].Levels = []json.RawMessage{}
	}
	rows, err := d.QueryContext(ctx, `SELECT collection, set_key, data FROM levels
		WHERE active = 1 AND collection IN ('campaign', 'lab') ORDER BY collection, position`)
	if err != nil {
		return doc, nil, err
	}
	defer rows.Close()
	for rows.Next() {
		var collection, set, data string
		if err := rows.Scan(&collection, &set, &data); err != nil {
			return doc, nil, err
		}
		if collection == "campaign" {
			doc.Campaign = append(doc.Campaign, json.RawMessage(data))
		} else if i, ok := index[set]; ok {
			doc.Lab.Sets[i].Levels = append(doc.Lab.Sets[i].Levels, json.RawMessage(data))
		}
	}
	if err := rows.Err(); err != nil {
		return doc, nil, err
	}
	content, err := json.Marshal(doc)
	if err != nil {
		return doc, nil, err
	}
	sum := sha256.Sum256(content)
	doc.Version = hex.EncodeToString(sum[:])
	body, err := json.Marshal(doc)
	return doc, body, err
}

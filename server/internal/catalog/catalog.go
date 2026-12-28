// Package catalog imports the level files into the database and builds the document the app downloads.
package catalog

import (
	"context"
	"crypto/sha256"
	"database/sql"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"strconv"
	"strings"

	"github.com/MaSch0212/games/server/internal/games"
)

// Document is everything the app downloads. Version changes exactly when the rest does.
type Document struct {
	Version  string            `json:"version"`
	Campaign []json.RawMessage `json:"campaign"`
}

type level struct {
	ID   string   `json:"id"`
	Rows []string `json:"rows"`
	// Hive's: none for hexagons
	Tiling string `json:"tiling"`
	// Hive's (of the tiling "blocks") and Escape's
	Blocks []string `json:"blocks"`
	// Escape's
	Kinds []string `json:"kinds"`
	Exits []string `json:"exits"`
	// Marbles'
	Parts  []string `json:"parts"`
	Covers []string `json:"covers"`
	Lanes  []string `json:"lanes"`
	Room   int      `json:"room"`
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

// LayoutHash identifies a layout, so a rating can tell which version of a level it was given for: its rows and, when
// given, more parts of it (HiveHashParts, EscapeHashParts, MarblesHashParts); without them the hash of the rows alone, as always.
func LayoutHash(rows []string, more ...string) string {
	s := strings.Join(rows, "\n")
	for _, p := range more {
		s += "\n#" + p
	}
	sum := sha256.Sum256([]byte(s))
	return hex.EncodeToString(sum[:])
}

// HiveHashParts is what a Hive level's tiling adds to its layout hash: nothing for hexagons, else the tiling and, on
// blocks, the blocks grid.
func HiveHashParts(tiling string, blocks []string) []string {
	if tiling == "" {
		return nil
	}
	return append([]string{"tiling:" + tiling}, blocks...)
}

// EscapeHashParts is what an Escape level's layout has besides its rows: where the blocks stand, what they are, and what
// its special exits do.
func EscapeHashParts(blocks, kinds, exits []string) []string {
	return []string{strings.Join(blocks, "\n"), strings.Join(kinds, " "), strings.Join(exits, " ")}
}

// MarblesHashParts is what a Marbles level's layout has besides its rows, in the order of layoutOf
// (web/src/marbles/core/level.js): what the letters are, what lies over the cells, the trays and the belt's room.
func MarblesHashParts(parts, covers, lanes []string, room int) []string {
	return []string{strings.Join(parts, " "), strings.Join(covers, " "), strings.Join(lanes, " "), strconv.Itoa(room)}
}

// Import replaces the campaign levels with those of the files, in one transaction: Crates' (levels.json) and
// Bubbles', Hive's, Jewels', Escape's and Marbles' (bubbles.json, hive.json, jewels.json, escape.json and marbles.json, which the app bundles; the server keeps them so progress and the
// leaderboard know them). Levels of the former AI lab are campaign levels now (they kept their ids); what is left of
// the lab is switched off.
//
// Hive's campaign from before its difficulty was reworked is a file of its own (hive-legacy.json, bundled by the app
// too): its levels kept their ids and are Hive's Legacy levels now, so a level that was a campaign level before moves
// there with the results on it. It is read before the campaign, so an id in both files would be a campaign level.
func Import(ctx context.Context, d *sql.DB, files fs.FS) error {
	var campaign struct {
		Levels []json.RawMessage `json:"levels"`
	}
	if err := readJSON(files, "levels.json", &campaign); err != nil {
		return err
	}
	var bubbles, hiveLegacy, hive, jewels, escape, marbles []json.RawMessage
	for name, into := range map[string]*[]json.RawMessage{"bubbles.json": &bubbles, "hive-legacy.json": &hiveLegacy, "hive.json": &hive, "jewels.json": &jewels, "escape.json": &escape, "marbles.json": &marbles} {
		if err := readJSON(files, name, into); err != nil && !errors.Is(err, fs.ErrNotExist) {
			return err
		}
	}

	tx, err := d.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	if _, err := tx.ExecContext(ctx, `UPDATE levels SET active = 0 WHERE collection IN ('campaign', 'lab', 'bubbles-campaign', 'hive-campaign', ?, ?, ?, ?)`, games.HiveLegacy.Campaign, games.Jewels.Campaign, games.Escape.Campaign, games.Marbles.Campaign); err != nil {
		return err
	}
	put := func(collection string, position int, raw json.RawMessage) error {
		var l level
		if err := json.Unmarshal(raw, &l); err != nil || l.ID == "" || len(l.Rows) == 0 {
			return fmt.Errorf("%s level %d: needs an id and rows (%v)", collection, position+1, err)
		}
		more := HiveHashParts(l.Tiling, l.Blocks)
		switch collection {
		case games.Escape.Campaign:
			more = EscapeHashParts(l.Blocks, l.Kinds, l.Exits)
		case games.Marbles.Campaign:
			more = MarblesHashParts(l.Parts, l.Covers, l.Lanes, l.Room)
		}
		_, err := tx.ExecContext(ctx, `
			INSERT INTO levels (id, collection, set_key, position, rows, data, layout_hash, active)
			VALUES (?, ?, ?, ?, ?, ?, ?, 1)
			ON CONFLICT (id) DO UPDATE SET collection = excluded.collection, set_key = excluded.set_key,
				position = excluded.position, rows = excluded.rows, data = excluded.data,
				layout_hash = excluded.layout_hash, active = 1`,
			l.ID, collection, "", position, strings.Join(l.Rows, "\n"), string(raw), LayoutHash(l.Rows, more...))
		return err
	}
	for i, raw := range campaign.Levels {
		if err := put("campaign", i, raw); err != nil {
			return err
		}
	}
	for i, raw := range bubbles {
		if err := put("bubbles-campaign", i, raw); err != nil {
			return err
		}
	}
	for i, raw := range hiveLegacy {
		if err := put(games.HiveLegacy.Campaign, i, raw); err != nil {
			return err
		}
	}
	for i, raw := range hive {
		if err := put("hive-campaign", i, raw); err != nil {
			return err
		}
	}
	for i, raw := range jewels {
		if err := put(games.Jewels.Campaign, i, raw); err != nil {
			return err
		}
	}
	for i, raw := range escape {
		if err := put(games.Escape.Campaign, i, raw); err != nil {
			return err
		}
	}
	for i, raw := range marbles {
		if err := put(games.Marbles.Campaign, i, raw); err != nil {
			return err
		}
	}
	if _, err := tx.ExecContext(ctx, `DELETE FROM meta WHERE key = 'lab_sets'`); err != nil {
		return err
	}
	return tx.Commit()
}

// Load builds the document from the active levels, and its JSON.
func Load(ctx context.Context, d *sql.DB) (Document, []byte, error) {
	doc := Document{Campaign: []json.RawMessage{}}
	rows, err := d.QueryContext(ctx, `SELECT data FROM levels WHERE active = 1 AND collection = 'campaign' ORDER BY position`)
	if err != nil {
		return doc, nil, err
	}
	defer rows.Close()
	for rows.Next() {
		var data string
		if err := rows.Scan(&data); err != nil {
			return doc, nil, err
		}
		doc.Campaign = append(doc.Campaign, json.RawMessage(data))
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

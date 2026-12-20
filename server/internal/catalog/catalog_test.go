package catalog

import (
	"context"
	"crypto/sha256"
	"database/sql"
	"encoding/hex"
	"encoding/json"
	"path/filepath"
	"testing"
	"testing/fstest"

	"github.com/MaSch0212/games/server/internal/db"
)

func files(campaign string) fstest.MapFS {
	return fstest.MapFS{
		"levels.json": {Data: []byte(`{"version":4,"levels":[` + campaign + `]}`)},
	}
}

const a = `{"id":"a","rows":["#@ $.#"],"par":2}`
const b = `{"id":"b","rows":["#@$.#"],"par":1}`

func open(t *testing.T) *sql.DB {
	t.Helper()
	d, err := db.Open(filepath.Join(t.TempDir(), "games.db"))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { d.Close() })
	return d
}

func imported(t *testing.T, d *sql.DB, campaign string) Document {
	t.Helper()
	if err := Import(context.Background(), d, files(campaign)); err != nil {
		t.Fatal(err)
	}
	doc, body, err := Load(context.Background(), d)
	if err != nil {
		t.Fatal(err)
	}
	if !json.Valid(body) {
		t.Fatal("body is not JSON")
	}
	return doc
}

func ids(t *testing.T, levels []json.RawMessage) []string {
	out := []string{}
	for _, raw := range levels {
		var l struct{ ID string }
		if err := json.Unmarshal(raw, &l); err != nil {
			t.Fatal(err)
		}
		out = append(out, l.ID)
	}
	return out
}

func count(d *sql.DB, query string) (n int) {
	d.QueryRow(query).Scan(&n)
	return
}

func TestImportTwiceChangesNothing(t *testing.T) {
	d := open(t)
	first := imported(t, d, a+","+b)
	second := imported(t, d, a+","+b)
	if first.Version != second.Version || first.Version == "" {
		t.Fatalf("versions %q %q", first.Version, second.Version)
	}
	if n := count(d, `SELECT COUNT(*) FROM levels`); n != 2 {
		t.Fatalf("%d rows", n)
	}
	if got := ids(t, second.Campaign); len(got) != 2 || got[0] != "a" || got[1] != "b" {
		t.Fatalf("campaign %v", got)
	}
}

func TestLabLevelBecomesACampaignLevel(t *testing.T) {
	d := open(t)
	if _, err := d.Exec(`INSERT INTO levels (id, collection, set_key, position, rows, data, layout_hash, active)
		VALUES ('lab-1', 'lab', 'k', 0, '#@#', '{}', '', 1), ('lab-2', 'lab', 'k', 1, '#@#', '{}', '', 1);
		INSERT INTO meta (key, value) VALUES ('lab_sets', '[]')`); err != nil {
		t.Fatal(err)
	}
	doc := imported(t, d, a+`,{"id":"lab-1","rows":["#@$.#"],"par":1}`)
	if got := ids(t, doc.Campaign); len(got) != 2 || got[1] != "lab-1" {
		t.Fatalf("campaign %v", got)
	}
	if n := count(d, `SELECT COUNT(*) FROM levels WHERE collection = 'lab' AND active = 1`); n != 0 {
		t.Fatalf("%d lab levels still active", n)
	}
	if n := count(d, `SELECT COUNT(*) FROM meta WHERE key = 'lab_sets'`); n != 0 {
		t.Fatal("lab sets kept")
	}
}

func TestRemovedLevelStaysInTheTable(t *testing.T) {
	d := open(t)
	imported(t, d, a+","+b)
	doc := imported(t, d, b)
	if got := ids(t, doc.Campaign); len(got) != 1 || got[0] != "b" {
		t.Fatalf("campaign %v", got)
	}
	if n := count(d, `SELECT COUNT(*) FROM levels WHERE id = 'a' AND active = 0`); n != 1 {
		t.Fatalf("removed level not kept: %d", n)
	}
}

func TestEditedLevelKeepsItsIDAndChangesTheVersion(t *testing.T) {
	d := open(t)
	before := imported(t, d, a)
	after := imported(t, d, `{"id":"a","rows":["#@  $.#"],"par":3}`)
	if before.Version == after.Version || ids(t, after.Campaign)[0] != "a" {
		t.Fatalf("%q %q %v", before.Version, after.Version, ids(t, after.Campaign))
	}
}

func TestEmbeddedFilesImport(t *testing.T) {
	d := open(t)
	if err := Import(context.Background(), d, Embedded); err != nil {
		t.Fatal(err)
	}
	doc, _, err := Load(context.Background(), d)
	if err != nil {
		t.Fatal(err)
	}
	if len(doc.Campaign) != 710 {
		t.Fatalf("%d campaign levels", len(doc.Campaign))
	}
}

func TestLayoutHashTiling(t *testing.T) {
	rows := []string{"e.e", ".e.", "e.e"}
	sum := sha256.Sum256([]byte("e.e\n.e.\ne.e"))
	if LayoutHash(rows) != hex.EncodeToString(sum[:]) || LayoutHash(rows, HiveHashParts("", nil)...) != LayoutHash(rows) {
		t.Fatal("a hexagon level's hash changed")
	}
	oct := LayoutHash(rows, HiveHashParts("oct", nil)...)
	b1 := LayoutHash(rows, HiveHashParts("blocks", []string{"aa.", "aa.", "..."})...)
	b2 := LayoutHash(rows, HiveHashParts("blocks", []string{".aa", ".aa", "..."})...)
	if oct == LayoutHash(rows) || b1 == oct || b1 == b2 {
		t.Fatal("the tiling or the blocks do not count")
	}
}

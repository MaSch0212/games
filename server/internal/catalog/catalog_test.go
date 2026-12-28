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
	// Hive's Legacy levels are the campaign as it was released: all of them, beside the campaign of today
	if legacy, hive := count(d, `SELECT COUNT(*) FROM levels WHERE collection = 'hive-legacy' AND active = 1`),
		count(d, `SELECT COUNT(*) FROM levels WHERE collection = 'hive-campaign' AND active = 1`); legacy != 710 || hive == 0 {
		t.Fatalf("%d legacy and %d campaign levels of Hive", legacy, hive)
	}
	if n := count(d, `SELECT COUNT(DISTINCT layout_hash) FROM levels WHERE collection = 'escape-campaign' AND active = 1`); n != 710 {
		t.Fatalf("%d campaign levels of Escape", n)
	}
	if n := count(d, `SELECT COUNT(DISTINCT layout_hash) FROM levels WHERE collection = 'marbles-campaign' AND active = 1`); n != 710 {
		t.Fatalf("%d campaign levels of Marbles", n)
	}
	if jewels := count(d, `SELECT COUNT(*) FROM levels WHERE collection = 'jewels-campaign' AND active = 1`); jewels != 240 {
		t.Fatalf("%d campaign levels of Jewels", jewels)
	}
}

// Every part of a Marbles layout counts for its hash.
func TestMarblesHashParts(t *testing.T) {
	hash := func(parts, covers, lanes []string, room int) string {
		return LayoutHash([]string{"A2"}, MarblesHashParts(parts, covers, lanes, room)...)
	}
	parts, covers, lanes := []string{"A1?"}, []string{"p0011:1"}, []string{"111", "222"}
	seen := map[string]bool{
		hash(parts, covers, lanes, 6):                  true,
		hash([]string{"A1"}, covers, lanes, 6):         true,
		hash(parts, nil, lanes, 6):                     true,
		hash(parts, covers, []string{"222", "111"}, 6): true,
		hash(parts, covers, []string{"111222"}, 6):     true,
		hash(parts, covers, lanes, 7):                  true,
		LayoutHash([]string{"A2"}):                     true,
	}
	if len(seen) != 7 {
		t.Fatalf("%d hashes of 7 layouts", len(seen))
	}
}

func TestJewelsCampaignImports(t *testing.T) {
	d := open(t)
	in := func(jewels string) {
		t.Helper()
		f := files(a)
		f["jewels.json"] = &fstest.MapFile{Data: []byte(jewels)}
		if err := Import(context.Background(), d, f); err != nil {
			t.Fatal(err)
		}
	}
	const one, two = `{"id":"j1","rows":["a.a.b."]}`, `{"id":"j2","rows":["b.b.a."]}`
	in(`[` + one + `,` + two + `]`)
	in(`[` + two + `]`)
	if n := count(d, `SELECT COUNT(*) FROM levels WHERE collection = 'jewels-campaign' AND ((id = 'j2' AND active = 1 AND position = 0) OR (id = 'j1' AND active = 0))`); n != 2 {
		t.Fatalf("%d of 2 levels as they should be", n)
	}
}

// Hive's campaign from before its rework is imported as its Legacy levels: a level that was a campaign level keeps its
// id and the results on it, and is in play there.
func TestHiveLegacyLevelsKeepTheirIDs(t *testing.T) {
	d := open(t)
	const one = `{"id":"h1","w":2,"h":1,"rows":["eh"],"marks":["n."],"tier":2}`
	const two = `{"id":"h2","w":2,"h":1,"rows":["he"],"marks":[".n"],"tier":5}`
	in := func(hive, legacy string) {
		t.Helper()
		f := files(a)
		f["hive.json"] = &fstest.MapFile{Data: []byte(hive)}
		if legacy != "" {
			f["hive-legacy.json"] = &fstest.MapFile{Data: []byte(legacy)}
		}
		if err := Import(context.Background(), d, f); err != nil {
			t.Fatal(err)
		}
	}
	in(`[`+one+`,`+two+`]`, "") // as released: the campaign, and no legacy file
	if _, err := d.Exec(`INSERT INTO users (id, created_at) VALUES (1, '2026-12-01T00:00:00Z');
		INSERT INTO progress (user_id, level_id, best, updated_at) VALUES (1, 'h2', 0, '2026-12-01T00:00:00Z')`); err != nil {
		t.Fatal(err)
	}
	const fresh = `{"id":"h3","w":2,"h":1,"rows":["eh"],"marks":["n."],"tier":1}`
	const rated = `{"id":"h2","w":2,"h":1,"rows":["he"],"marks":[".n"],"tier":5,"unfair":true}`
	in(`[`+fresh+`]`, `[`+one+`,`+rated+`]`)
	var collection, data string
	var position, active int
	if err := d.QueryRow(`SELECT l.collection, l.position, l.active, l.data FROM progress p JOIN levels l ON l.id = p.level_id`).Scan(&collection, &position, &active, &data); err != nil {
		t.Fatal(err)
	}
	if collection != "hive-legacy" || position != 1 || active != 1 || data != rated {
		t.Fatalf("the level with a result: %s %d %d %s", collection, position, active, data)
	}
	if n := count(d, `SELECT COUNT(*) FROM levels WHERE active = 1 AND (collection = 'hive-campaign') = (id = 'h3')`); n != 4 {
		t.Fatalf("%d levels where they belong", n) // Crates' a, the two legacy levels and the new campaign level
	}
	// a level taken out of the legacy file is kept, out of play
	in(`[`+fresh+`]`, `[`+rated+`]`)
	if n := count(d, `SELECT COUNT(*) FROM levels WHERE id = 'h1' AND collection = 'hive-legacy' AND active = 0`); n != 1 {
		t.Fatal("the removed legacy level is not kept")
	}
	if n := count(d, `SELECT COUNT(*) FROM levels WHERE id = 'h2' AND collection = 'hive-legacy' AND active = 1 AND position = 0`); n != 1 {
		t.Fatal("the legacy level left is not in play")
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

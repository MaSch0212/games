package catalog

import (
	"context"
	"database/sql"
	"encoding/json"
	"path/filepath"
	"testing"
	"testing/fstest"

	"github.com/MaSch0212/games/server/internal/db"
)

func files(campaign string) fstest.MapFS {
	return fstest.MapFS{
		"levels.json":          {Data: []byte(`{"version":4,"levels":[` + campaign + `]}`)},
		"compare-levels.json":  {Data: []byte(`{"sets":[{"key":"k","title":"T","columns":[{"id":"m","label":"M"}],"levels":[{"id":"lab-1","model":"m","n":1,"rows":["#@#"]}]}]}`)},
		"compare-ratings.json": {Data: []byte(`{"lab-1":{"score":7,"notes":"good"}}`)},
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
	if n := count(d, `SELECT COUNT(*) FROM levels`); n != 3 {
		t.Fatalf("%d rows", n)
	}
	if got := ids(t, second.Campaign); len(got) != 2 || got[0] != "a" || got[1] != "b" {
		t.Fatalf("campaign %v", got)
	}
	var lab struct {
		ID     string
		Rating struct{ Score int }
	}
	if err := json.Unmarshal(second.Lab.Sets[0].Levels[0], &lab); err != nil || lab.Rating.Score != 7 {
		t.Fatalf("lab level %+v %v", lab, err)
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
	if len(doc.Campaign) != 200 || len(doc.Lab.Sets) == 0 {
		t.Fatalf("%d campaign, %d sets", len(doc.Campaign), len(doc.Lab.Sets))
	}
}

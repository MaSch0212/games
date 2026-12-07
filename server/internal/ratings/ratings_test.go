package ratings

import (
	"context"
	"database/sql"
	"errors"
	"path/filepath"
	"strings"
	"testing"
	"testing/fstest"

	"github.com/MaSch0212/games/server/internal/catalog"
	"github.com/MaSch0212/games/server/internal/db"
)

const (
	known   = "11111111-1111-4111-8111-111111111111"
	endless = "22222222-2222-4222-8222-222222222222"
)

var layout = []string{"#####", "#@$.#", "#####"}

func database(t *testing.T) *sql.DB {
	t.Helper()
	d, err := db.Open(filepath.Join(t.TempDir(), "games.db"))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { d.Close() })
	files := fstest.MapFS{
		"levels.json":          {Data: []byte(`{"levels":[{"id":"` + known + `","rows":["#####","#@$.#","#####"]}]}`)},
		"compare-levels.json":  {Data: []byte(`{"sets":[]}`)},
		"compare-ratings.json": {Data: []byte(`{}`)},
	}
	if err := catalog.Import(context.Background(), d, files); err != nil {
		t.Fatal(err)
	}
	return d
}

func list(t *testing.T, d *sql.DB) []Rating {
	t.Helper()
	all, err := List(context.Background(), d)
	if err != nil {
		t.Fatal(err)
	}
	return all
}

func TestRatingACatalogLevel(t *testing.T) {
	d := database(t)
	ctx := context.Background()
	if err := Add(ctx, d, Submission{Level: known, Stars: 4, App: "1.2.0"}); err != nil {
		t.Fatal(err)
	}
	// the player's copy of the level is older than the server's: the rating keeps what was played
	old := []string{"#####", "#.$@#", "#####"}
	if err := Add(ctx, d, Submission{Level: known, Stars: 2, Rows: old}); err != nil {
		t.Fatal(err)
	}
	all := list(t, d)
	if len(all) != 2 {
		t.Fatalf("%d ratings", len(all))
	}
	first, second := all[0], all[1]
	if first.Collection != "campaign" || first.Number != 1 || first.Stars != 4 || first.AppVersion != "1.2.0" ||
		first.LayoutHash != catalog.LayoutHash(layout) || strings.Join(first.Rows, "|") != "#####|#@$.#|#####" || first.CreatedAt == "" {
		t.Fatalf("first %+v", first)
	}
	if second.LayoutHash != catalog.LayoutHash(old) || second.Rows[1] != "#.$@#" {
		t.Fatalf("second %+v", second)
	}
}

func TestRatingAnEndlessLevelStoresIt(t *testing.T) {
	d := database(t)
	ctx := context.Background()
	for _, stars := range []int{5, 3} {
		if err := Add(ctx, d, Submission{Level: endless, Stars: stars, Rows: layout}); err != nil {
			t.Fatal(err)
		}
	}
	all := list(t, d)
	if len(all) != 2 || all[0].Collection != "endless" || all[0].Number != 0 {
		t.Fatalf("%+v", all)
	}
	doc, _, err := catalog.Load(ctx, d)
	if err != nil || len(doc.Campaign) != 1 {
		t.Fatalf("an endless level reached the catalog: %d %v", len(doc.Campaign), err)
	}
}

func TestRefusedSubmissions(t *testing.T) {
	d := database(t)
	tall := make([]string, 33)
	for i := range tall {
		tall[i] = "###"
	}
	tall[1] = "#@#"
	cases := map[string]Submission{
		"no stars":          {Level: known, Stars: 0},
		"six stars":         {Level: known, Stars: 6},
		"not a uuid":        {Level: "e1", Stars: 3, Rows: layout},
		"markup in version": {Level: known, Stars: 3, App: "<script>"},
		"long version":      {Level: known, Stars: 3, App: strings.Repeat("1", 33)},
		"unknown tile":      {Level: endless, Stars: 3, Rows: []string{"###", "#@=", "###"}},
		"no player":         {Level: endless, Stars: 3, Rows: []string{"###", "#$.", "###"}},
		"two players":       {Level: endless, Stars: 3, Rows: []string{"###", "#@+", "###"}},
		"too few rows":      {Level: endless, Stars: 3, Rows: []string{"#@#"}},
		"too many rows":     {Level: endless, Stars: 3, Rows: tall},
		"too wide":          {Level: endless, Stars: 3, Rows: []string{"###", "#@" + strings.Repeat("#", 31), "###"}},
	}
	for name, s := range cases {
		if err := Add(context.Background(), d, s); !errors.Is(err, ErrInvalid) {
			t.Errorf("%s: %v", name, err)
		}
	}
	if err := Add(context.Background(), d, Submission{Level: endless, Stars: 3}); !errors.Is(err, ErrUnknownLevel) {
		t.Errorf("unknown level: %v", err)
	}
	if n := len(list(t, d)); n != 0 {
		t.Errorf("%d ratings stored", n)
	}
}

package api

import (
	"compress/gzip"
	"context"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"strings"
	"testing"
	"testing/fstest"
	"time"

	"github.com/MaSch0212/games/server/internal/accounts"
	"github.com/MaSch0212/games/server/internal/catalog"
	"github.com/MaSch0212/games/server/internal/community"
	"github.com/MaSch0212/games/server/internal/db"
	"github.com/MaSch0212/games/server/internal/versions"
)

func server(t *testing.T) (http.Handler, func()) {
	t.Helper()
	d, err := db.Open(filepath.Join(t.TempDir(), "games.db"))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { d.Close() })
	web := fstest.MapFS{
		"index.html":       {Data: []byte("<html>app</html>")},
		"games.json":       {Data: []byte("[]")},
		"assets/app-1a.js": {Data: []byte("js")},
	}
	doc := catalog.Document{Version: "v1"}
	return New(d, doc, []byte(`{"version":"v1","campaign":[]}`), web, "", nil), func() { d.Close() }
}

func get(h http.Handler, path string, headers ...string) *httptest.ResponseRecorder {
	req := httptest.NewRequest(http.MethodGet, "/", nil)
	req.URL.Path = path
	for i := 0; i+1 < len(headers); i += 2 {
		req.Header.Set(headers[i], headers[i+1])
	}
	res := httptest.NewRecorder()
	h.ServeHTTP(res, req)
	return res
}

func TestAPI(t *testing.T) {
	h, closeDB := server(t)

	if r := get(h, "/api/health"); r.Code != 200 || !strings.Contains(r.Body.String(), `"ok"`) {
		t.Fatalf("health %d %s", r.Code, r.Body)
	}
	if r := get(h, "/api/catalog/version"); r.Body.String() != `{"version":"v1"}` || r.Header().Get("Cache-Control") != "no-store" {
		t.Fatalf("version %s %q", r.Body, r.Header().Get("Cache-Control"))
	}
	// the daily challenges are generated in the background (see the daily package); none here
	if r := get(h, "/api/daily"); r.Code != 200 || r.Body.String() != `{"levels":[]}` || r.Header().Get("Cache-Control") != "no-cache" {
		t.Fatalf("daily %d %s", r.Code, r.Body)
	}
	if r := get(h, "/api/holidays"); r.Code != 200 || r.Body.String() != `{"levels":[]}` || r.Header().Get("Cache-Control") != "no-cache" {
		t.Fatalf("holidays %d %s", r.Code, r.Body)
	}
	r := get(h, "/api/catalog")
	etag := r.Header().Get("ETag")
	if r.Code != 200 || etag != `"v1"` || r.Header().Get("Content-Type") != "application/json" {
		t.Fatalf("catalog %d %q", r.Code, etag)
	}
	if again := get(h, "/api/catalog", "If-None-Match", etag); again.Code != 304 || again.Body.Len() != 0 {
		t.Fatalf("revalidation %d", again.Code)
	}
	zipped := get(h, "/api/catalog", "Accept-Encoding", "gzip, br")
	zr, err := gzip.NewReader(zipped.Body)
	if err != nil {
		t.Fatal(err)
	}
	if plain, _ := io.ReadAll(zr); string(plain) != r.Body.String() {
		t.Fatalf("gzip %s", plain)
	}
	if r := get(h, "/api/nope"); r.Code != 404 || r.Header().Get("Content-Type") != "application/json" {
		t.Fatalf("unknown api %d %s", r.Code, r.Body)
	}
	closeDB()
	if r := get(h, "/api/health"); r.Code != 503 {
		t.Fatalf("health without database %d", r.Code)
	}
}

func TestWebFiles(t *testing.T) {
	h, _ := server(t)
	cases := []struct{ path, body, cache string }{
		{"/", "<html>app</html>", "no-cache"},
		{"/crates/level/3", "<html>app</html>", "no-cache"},
		{"/games.json", "[]", "no-cache"},
		{"/assets/app-1a.js", "js", "public, max-age=31536000, immutable"},
		{"/../go.mod", "<html>app</html>", "no-cache"},
		{"/..\\..\\go.mod", "<html>app</html>", "no-cache"},
	}
	for _, c := range cases {
		r := get(h, c.path)
		if r.Code != 200 || r.Body.String() != c.body || r.Header().Get("Cache-Control") != c.cache {
			t.Errorf("%s: %d %q %q", c.path, r.Code, r.Body, r.Header().Get("Cache-Control"))
		}
	}
	// a missing hashed asset must not answer with the page (it would be cached as a script)
	if r := get(h, "/assets/gone-2b.js"); r.Code != 404 {
		t.Errorf("missing asset %d", r.Code)
	}
}

func TestManifestType(t *testing.T) {
	d, err := db.Open(filepath.Join(t.TempDir(), "games.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer d.Close()
	h := New(d, catalog.Document{}, nil, fstest.MapFS{"manifest.webmanifest": {Data: []byte("{}")}}, "", nil)
	if got := get(h, "/manifest.webmanifest").Header().Get("Content-Type"); got != "application/manifest+json" {
		t.Fatalf("manifest content type %q", got)
	}
}

func ratingServer(t *testing.T, token string) http.Handler {
	t.Helper()
	d, err := db.Open(filepath.Join(t.TempDir(), "games.db"))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { d.Close() })
	return New(d, catalog.Document{}, nil, fstest.MapFS{}, token, nil)
}

func post(h http.Handler, contentType, body string) int {
	req := httptest.NewRequest(http.MethodPost, "/api/ratings", strings.NewReader(body))
	req.Header.Set("Content-Type", contentType)
	res := httptest.NewRecorder()
	h.ServeHTTP(res, req)
	return res.Code
}

const submission = `{"level":"22222222-2222-4222-8222-222222222222","stars":4,"rows":["@##","#$.","###"],"app":"1.0.0"}`

func TestSubmitRating(t *testing.T) {
	h := ratingServer(t, "")
	cases := []struct {
		name, contentType, body string
		status                  int
	}{
		{"accepted", "application/json", submission, 204},
		{"with charset", "application/json; charset=utf-8", submission, 204},
		{"form post from another site", "text/plain", submission, 415},
		{"not json", "application/json", "stars=4", 400},
		{"unknown field", "application/json", `{"level":"x","stars":4,"ip":"1"}`, 400},
		{"six stars", "application/json", strings.Replace(submission, `"stars":4`, `"stars":6`, 1), 400},
		{"unknown level", "application/json", `{"level":"33333333-3333-4333-8333-333333333333","stars":4}`, 404},
		{"huge body", "application/json", `{"app":"` + strings.Repeat("a", 5000) + `"}`, 413},
	}
	for _, c := range cases {
		if got := post(h, c.contentType, c.body); got != c.status {
			t.Errorf("%s: %d, want %d", c.name, got, c.status)
		}
	}
}

func TestExport(t *testing.T) {
	if r := get(ratingServer(t, ""), "/api/admin/ratings", "Authorization", "Bearer "); r.Code != 404 {
		t.Fatalf("export without ADMIN_TOKEN %d", r.Code)
	}
	h := ratingServer(t, "secret")
	post(h, "application/json", submission)
	for _, auth := range []string{"", "Bearer wrong", "secret", "Bearer secret2"} {
		if r := get(h, "/api/admin/ratings", "Authorization", auth); r.Code != 401 || strings.Contains(r.Body.String(), "stars") {
			t.Fatalf("authorization %q: %d %s", auth, r.Code, r.Body)
		}
	}
	r := get(h, "/api/admin/ratings", "Authorization", "Bearer secret")
	if r.Code != 200 || r.Header().Get("Cache-Control") != "no-store" || !strings.Contains(r.Body.String(), `"rows":["@##","#$.","###"]`) {
		t.Fatalf("json export %d %s", r.Code, r.Body)
	}
	req := httptest.NewRequest(http.MethodGet, "/api/admin/ratings?format=csv", nil)
	req.Header.Set("Authorization", "Bearer secret")
	res := httptest.NewRecorder()
	h.ServeHTTP(res, req)
	lines := strings.Split(strings.TrimSpace(res.Body.String()), "\n")
	if res.Header().Get("Content-Type") != "text/csv; charset=utf-8" || len(lines) != 2 || !strings.HasPrefix(lines[0], "id,level,collection,") {
		t.Fatalf("csv %q %s", res.Header().Get("Content-Type"), res.Body)
	}
	// a layout may start with @, which spreadsheets would read as a formula
	if !strings.Contains(lines[1], ",|@##|#$.|###|") {
		t.Fatalf("csv layout %s", lines[1])
	}
}

func TestSharedLevels(t *testing.T) {
	h, _ := server(t)
	if r := get(h, "/api/levels/shared"); r.Code != 200 || r.Body.String() != `{"levels":[]}` {
		t.Fatalf("shared levels %d %s", r.Code, r.Body)
	}
}

func TestSharedLevelsPerGame(t *testing.T) {
	ctx := context.Background()
	d, err := db.Open(filepath.Join(t.TempDir(), "games.db"))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { d.Close() })
	h := New(d, catalog.Document{Version: "v1"}, []byte(`{}`), fstest.MapFS{"index.html": {Data: []byte("app")}}, "", nil)
	if r := get(h, "/api/bubbles/levels/shared"); r.Code != 200 || r.Body.String() != `{"levels":[]}` || r.Header().Get("Cache-Control") != "no-cache" {
		t.Fatalf("shared Bubbles levels %d %s", r.Code, r.Body)
	}
	for _, path := range []string{"/api/hive/levels/shared", "/api/hive/daily", "/api/hive/holidays",
		"/api/jewels/levels/shared", "/api/jewels/daily", "/api/jewels/holidays",
		"/api/escape/levels/shared", "/api/escape/daily", "/api/escape/holidays",
		"/api/marbles/levels/shared", "/api/marbles/daily", "/api/marbles/holidays"} {
		if r := get(h, path); r.Code != 200 || r.Body.String() != `{"levels":[]}` || r.Header().Get("Cache-Control") != "no-cache" {
			t.Fatalf("%s %d %s", path, r.Code, r.Body)
		}
	}
	u, err := accounts.SignIn(ctx, d, accounts.Identity{Provider: "google", Subject: "1"}, 0)
	if err != nil {
		t.Fatal(err)
	}
	const id = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"
	if _, err := community.PublishBubbles(ctx, d, u, community.BubblesLevel{ID: id, Name: "Pop", Rows: []string{"11223344556"}, Seed: 7, UpdatedAt: 1,
		Check: community.BubblesCheck{Status: "ok", Par: 2, Shots: 5, Points: 300, Stars: []int{100, 200, 300}, Tier: 1, Label: "Easy"}}); err != nil {
		t.Fatal(err)
	}
	var got struct{ Levels []map[string]any }
	r := get(h, "/api/bubbles/levels/shared")
	json.Unmarshal(r.Body.Bytes(), &got)
	if len(got.Levels) != 1 || got.Levels[0]["id"] != id || got.Levels[0]["cols"] != float64(11) || got.Levels[0]["seed"] != float64(7) {
		t.Fatalf("shared Bubbles levels %s", r.Body)
	}
	if r := get(h, "/api/levels/shared"); r.Body.String() != `{"levels":[]}` {
		t.Fatalf("a Bubbles level shared as Crates: %s", r.Body)
	}
}

func TestVersions(t *testing.T) {
	d, err := db.Open(filepath.Join(t.TempDir(), "games.db"))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { d.Close() })
	ctx := context.Background()
	start := time.Date(2026, 12, 19, 20, 0, 0, 0, time.UTC)
	if err := versions.Record(ctx, d, "1.6.0", start); err != nil {
		t.Fatal(err)
	}
	if err := versions.Record(ctx, d, "1.7.0", start.Add(time.Hour)); err != nil {
		t.Fatal(err)
	}
	versions.Current = "1.7.0"
	t.Cleanup(func() { versions.Current = "" })
	h := New(d, catalog.Document{Version: "v1"}, []byte(`{}`), fstest.MapFS{}, "", nil)
	res := get(h, "/api/versions")
	want := `{"current":"1.7.0","versions":[{"version":"1.6.0","firstStarted":"2026-12-19T20:00:00Z"},{"version":"1.7.0","firstStarted":"2026-12-19T21:00:00Z"}]}`
	if res.Code != http.StatusOK || strings.TrimSpace(res.Body.String()) != want {
		t.Fatalf("%d %s", res.Code, res.Body.String())
	}
}

// Hive's Legacy levels that the server made: the old daily challenges, newest first, and the old holiday levels, those
// in play only.
func TestHiveLegacyLevels(t *testing.T) {
	d, err := db.Open(filepath.Join(t.TempDir(), "games.db"))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { d.Close() })
	h := New(d, catalog.Document{Version: "v1"}, []byte(`{}`), fstest.MapFS{"index.html": {Data: []byte("app")}}, "", nil)
	if r := get(h, "/api/hive/legacy"); r.Code != 200 || r.Body.String() != `{"daily":[],"holidays":[]}` || r.Header().Get("Cache-Control") != "no-cache" {
		t.Fatalf("no legacy levels: %d %s", r.Code, r.Body)
	}
	if _, err := d.Exec(`INSERT INTO levels (id, collection, set_key, position, rows, data, layout_hash, active) VALUES
		('hdaily-2026-10-05', 'hive-legacy-daily', '', 1, 'eh', '{"id":"hdaily-2026-10-05","date":"2026-10-05","tier":3}', 'x', 1),
		('hdaily-2026-10-06', 'hive-legacy-daily', '', 2, 'eh', '{"id":"hdaily-2026-10-06","date":"2026-10-06","tier":5,"unfair":true}', 'x', 1),
		('hdaily-2026-10-07', 'hive-legacy-daily', '', 3, 'eh', '{"id":"hdaily-2026-10-07","date":"2026-10-07","tier":3}', 'x', 0),
		('hholiday-halloween-2026-2', 'hive-legacy-holiday', '', 102, 'eh', '{"id":"hholiday-halloween-2026-2","day":"2026-10-31"}', 'x', 1),
		('hholiday-halloween-2026-1', 'hive-legacy-holiday', '', 101, 'eh', '{"id":"hholiday-halloween-2026-1","day":"2026-10-31"}', 'x', 1),
		('hholiday-easter-2026-1', 'hive-legacy-holiday', '', 1, 'eh', '{"id":"hholiday-easter-2026-1","day":"2026-04-05"}', 'x', 1),
		('h2daily-2026-10-05', 'hive-daily', '', 1, 'eh', '{"id":"h2daily-2026-10-05","date":"2026-10-05"}', 'x', 1),
		('hlegacy', 'hive-legacy', '', 0, 'eh', '{"id":"hlegacy"}', 'x', 1)`); err != nil {
		t.Fatal(err)
	}
	want := `{"daily":[{"id":"hdaily-2026-10-06","date":"2026-10-06","tier":5,"unfair":true},{"id":"hdaily-2026-10-05","date":"2026-10-05","tier":3}],` +
		`"holidays":[{"id":"hholiday-halloween-2026-1","day":"2026-10-31"},{"id":"hholiday-halloween-2026-2","day":"2026-10-31"},{"id":"hholiday-easter-2026-1","day":"2026-04-05"}]}`
	if r := get(h, "/api/hive/legacy"); r.Code != 200 || r.Body.String() != want {
		t.Fatalf("legacy levels: %d %s", r.Code, r.Body)
	}
	// the challenges of today's make know nothing of them
	if r := get(h, "/api/hive/daily"); r.Body.String() != `{"levels":[{"id":"h2daily-2026-10-05","date":"2026-10-05"}]}` {
		t.Fatalf("daily challenges: %s", r.Body)
	}
}

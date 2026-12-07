package api

import (
	"compress/gzip"
	"io"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"strings"
	"testing"
	"testing/fstest"

	"github.com/MaSch0212/games/server/internal/catalog"
	"github.com/MaSch0212/games/server/internal/db"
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
	return New(d, doc, []byte(`{"version":"v1","campaign":[]}`), web), func() { d.Close() }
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
		{"/sokoban/level/3", "<html>app</html>", "no-cache"},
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
	h := New(d, catalog.Document{}, nil, fstest.MapFS{"manifest.webmanifest": {Data: []byte("{}")}})
	if got := get(h, "/manifest.webmanifest").Header().Get("Content-Type"); got != "application/manifest+json" {
		t.Fatalf("manifest content type %q", got)
	}
}

// Package api serves the JSON API and the built web app.
package api

import (
	"bytes"
	"compress/gzip"
	"context"
	"database/sql"
	"encoding/json"
	"io/fs"
	"log"
	"mime"
	"net/http"
	"path"
	"strings"
	"time"

	"github.com/MaSch0212/games/server/internal/auth"
	"github.com/MaSch0212/games/server/internal/catalog"
	"github.com/MaSch0212/games/server/internal/community"
	"github.com/MaSch0212/games/server/internal/daily"
	"github.com/MaSch0212/games/server/internal/versions"
)

// the runtime image has no system MIME table, and Go's own list lacks the web app manifest
func init() {
	mime.AddExtensionType(".webmanifest", "application/manifest+json")
}

func writeJSON(w http.ResponseWriter, status int, body any) {
	raw, _ := json.Marshal(body)
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	w.Write(raw)
}

func writeError(w http.ResponseWriter, status int, message string) {
	writeJSON(w, status, map[string]string{"error": message})
}

// New builds the handler. The catalog only changes with a new image, so it is prepared once. accounts may be nil:
// sign-in is then off.
func New(d *sql.DB, doc catalog.Document, body []byte, web fs.FS, adminToken string, accounts *auth.Service) http.Handler {
	if accounts == nil {
		accounts = auth.New(d, auth.Config{})
	}
	var zipped bytes.Buffer
	zw := gzip.NewWriter(&zipped)
	zw.Write(body)
	zw.Close()
	etag := `"` + doc.Version + `"`

	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/health", func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), 2*time.Second)
		defer cancel()
		if err := d.PingContext(ctx); err != nil {
			writeError(w, http.StatusServiceUnavailable, "database unavailable")
			return
		}
		writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
	})
	mux.HandleFunc("GET /api/catalog/version", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		writeJSON(w, http.StatusOK, map[string]string{"version": doc.Version})
	})
	mux.HandleFunc("GET /api/catalog", func(w http.ResponseWriter, r *http.Request) {
		h := w.Header()
		h.Set("ETag", etag)
		h.Set("Cache-Control", "no-cache")
		h.Set("Vary", "Accept-Encoding")
		if strings.Contains(r.Header.Get("If-None-Match"), etag) {
			w.WriteHeader(http.StatusNotModified)
			return
		}
		h.Set("Content-Type", "application/json")
		if strings.Contains(r.Header.Get("Accept-Encoding"), "gzip") {
			h.Set("Content-Encoding", "gzip")
			w.Write(zipped.Bytes())
			return
		}
		w.Write(body)
	})
	// the levels players published, per game
	for path, list := range map[string]func(context.Context, *sql.DB) (any, error){
		"GET /api/levels/shared":         func(ctx context.Context, d *sql.DB) (any, error) { return community.List(ctx, d) },
		"GET /api/bubbles/levels/shared": func(ctx context.Context, d *sql.DB) (any, error) { return community.ListBubbles(ctx, d) },
		"GET /api/hive/levels/shared":    func(ctx context.Context, d *sql.DB) (any, error) { return community.ListHive(ctx, d) },
		"GET /api/jewels/levels/shared":  func(ctx context.Context, d *sql.DB) (any, error) { return community.ListJewels(ctx, d) },
		"GET /api/escape/levels/shared":  func(ctx context.Context, d *sql.DB) (any, error) { return community.ListEscape(ctx, d) },
		"GET /api/marbles/levels/shared": func(ctx context.Context, d *sql.DB) (any, error) { return community.ListMarbles(ctx, d) },
	} {
		mux.HandleFunc(path, func(w http.ResponseWriter, r *http.Request) {
			all, err := list(r.Context(), d)
			if err != nil {
				log.Printf("shared levels: %v", err)
				writeError(w, http.StatusInternalServerError, "could not read the levels")
				return
			}
			w.Header().Set("Cache-Control", "no-cache")
			writeJSON(w, http.StatusOK, map[string]any{"levels": all})
		})
	}
	mux.HandleFunc("GET /api/daily", func(w http.ResponseWriter, r *http.Request) {
		levels, err := daily.Released(r.Context(), d, time.Now())
		if err != nil {
			log.Printf("daily: %v", err)
			writeError(w, http.StatusInternalServerError, "could not read the daily challenges")
			return
		}
		w.Header().Set("Cache-Control", "no-cache")
		writeJSON(w, http.StatusOK, map[string]any{"levels": levels})
	})
	mux.HandleFunc("GET /api/holidays", func(w http.ResponseWriter, r *http.Request) {
		levels, err := daily.ReleasedHolidays(r.Context(), d, time.Now())
		if err != nil {
			log.Printf("holidays: %v", err)
			writeError(w, http.StatusInternalServerError, "could not read the holiday levels")
			return
		}
		w.Header().Set("Cache-Control", "no-cache")
		writeJSON(w, http.StatusOK, map[string]any{"levels": levels})
	})
	for path, list := range map[string]func(context.Context, *sql.DB, time.Time) ([]json.RawMessage, error){
		"GET /api/bubbles/daily": daily.ReleasedBubbles, "GET /api/bubbles/holidays": daily.ReleasedBubblesHolidays,
		"GET /api/hive/daily": daily.ReleasedHive, "GET /api/hive/holidays": daily.ReleasedHiveHolidays,
		"GET /api/jewels/daily": daily.ReleasedJewels, "GET /api/jewels/holidays": daily.ReleasedJewelsHolidays,
		"GET /api/escape/daily": daily.ReleasedEscape, "GET /api/escape/holidays": daily.ReleasedEscapeHolidays,
		"GET /api/marbles/daily": daily.ReleasedMarbles, "GET /api/marbles/holidays": daily.ReleasedMarblesHolidays,
	} {
		mux.HandleFunc(path, func(w http.ResponseWriter, r *http.Request) {
			levels, err := list(r.Context(), d, time.Now())
			if err != nil {
				log.Printf("%s: %v", path, err)
				writeError(w, http.StatusInternalServerError, "could not read the levels")
				return
			}
			w.Header().Set("Cache-Control", "no-cache")
			writeJSON(w, http.StatusOK, map[string]any{"levels": levels})
		})
	}
	// Hive's Legacy levels that the server made (its daily challenges and holiday levels from before the difficulty
	// was reworked); the legacy campaign is bundled with the app
	mux.HandleFunc("GET /api/hive/legacy", func(w http.ResponseWriter, r *http.Request) {
		legacy, err := daily.ReleasedHiveLegacy(r.Context(), d, time.Now())
		if err != nil {
			log.Printf("hive legacy: %v", err)
			writeError(w, http.StatusInternalServerError, "could not read the levels")
			return
		}
		w.Header().Set("Cache-Control", "no-cache")
		writeJSON(w, http.StatusOK, legacy)
	})
	// the app's versions and when each first started here (What's new dates its announcements by them)
	mux.HandleFunc("GET /api/versions", func(w http.ResponseWriter, r *http.Request) {
		list, err := versions.List(r.Context(), d)
		if err != nil {
			log.Printf("versions: %v", err)
			writeError(w, http.StatusInternalServerError, "could not read the versions")
			return
		}
		w.Header().Set("Cache-Control", "no-cache")
		writeJSON(w, http.StatusOK, map[string]any{"current": versions.Current, "versions": list})
	})
	mux.HandleFunc("POST /api/ratings", submitRating(d))
	mux.HandleFunc("GET /api/admin/ratings", exportRatings(d, adminToken))
	accounts.Routes(mux)
	mux.HandleFunc("/api/", func(w http.ResponseWriter, r *http.Request) {
		writeError(w, http.StatusNotFound, "not found")
	})

	files := static(web)
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		// the mux would redirect unclean paths; the web files are looked up from a cleaned one instead
		if strings.HasPrefix(r.URL.Path, "/api/") {
			mux.ServeHTTP(w, r)
			return
		}
		files(w, r)
	})
}

// static serves the app: the file if there is one, otherwise index.html (the app routes on the client).
func static(web fs.FS) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet && r.Method != http.MethodHead {
			writeError(w, http.StatusMethodNotAllowed, "method not allowed")
			return
		}
		name := strings.TrimPrefix(path.Clean("/"+r.URL.Path), "/")
		info, err := fs.Stat(web, name)
		found := name != "" && fs.ValidPath(name) && err == nil && !info.IsDir()
		switch {
		case found && strings.HasPrefix(name, "assets/"):
			w.Header().Set("Cache-Control", "public, max-age=31536000, immutable") // file names carry a content hash
		case !found && strings.HasPrefix(name, "assets/"):
			http.NotFound(w, r)
			return
		default:
			w.Header().Set("Cache-Control", "no-cache")
		}
		if !found {
			name = "index.html"
		}
		raw, err := fs.ReadFile(web, name)
		if err != nil {
			http.Error(w, "the web app is not installed (WEB_DIR)", http.StatusNotFound)
			return
		}
		http.ServeContent(w, r, name, time.Time{}, bytes.NewReader(raw))
	}
}

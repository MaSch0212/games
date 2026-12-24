package auth

import (
	"database/sql"
	"html/template"
	"log"
	"net/http"
	"strings"
	"unicode/utf8"

	"github.com/MaSch0212/games/server/internal/accounts"
)

const maxDevName = 32

// devLogin signs in as a test player, with no provider (local development only): ?as=<name> as the one of that name,
// made at the first sign-in; as= as the main one, who is an admin. Without ?as it asks who. So several can be signed in
// at once, each in a browser of their own. ?link=1 adds the test sign-in to the signed-in player instead.
func (s *Service) devLogin(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	q := r.URL.Query()
	back := safeReturn(q.Get("return"))
	as := strings.TrimSpace(q.Get("as"))
	if long := utf8.RuneCountInString(as) > maxDevName; long || !q.Has("as") {
		s.askDevName(w, r, back, q.Get("link"), long)
		return
	}
	key := "dev" + strings.ToLower(as)
	id := accounts.Identity{Provider: "dev", Subject: key, Name: strings.TrimSpace("Test player " + as), Email: key + "@localhost"}
	var link int64
	if q.Get("link") == "1" {
		user, err := s.currentUser(w, r)
		if err != nil {
			http.Redirect(w, r, withResult(back, "failed"), http.StatusFound)
			return
		}
		link = user
	}
	user, err := accounts.SignIn(r.Context(), s.db, id, link)
	if err == nil && as == "" {
		// the main test player is an admin, to try the statistics page; the others are not
		_, err = s.db.ExecContext(r.Context(), `UPDATE users SET admin = 1 WHERE id = ?`, user)
	}
	if err == nil && link == 0 {
		var token string
		if token, err = accounts.NewSession(r.Context(), s.db, user); err == nil {
			if old := cookie(r, sessionCookie); old != "" {
				accounts.EndSession(r.Context(), s.db, old)
			}
			s.setCookie(w, sessionCookie, token, "/api", accounts.SessionLife, false)
		}
	}
	if err != nil {
		log.Printf("sign-in dev: %v", err)
		http.Redirect(w, r, withResult(back, "failed"), http.StatusFound)
		return
	}
	http.Redirect(w, r, withResult(back, "ok"), http.StatusFound)
}

type devPlayer struct{ As, Name, Username string }

func (s *Service) askDevName(w http.ResponseWriter, r *http.Request, back, link string, long bool) {
	players, err := s.devPlayers(r)
	if err != nil {
		log.Printf("sign-in dev: %v", err) // the question works without them
	}
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	if long {
		w.WriteHeader(http.StatusBadRequest)
	}
	if err := devPage.Execute(w, map[string]any{"Return": back, "Link": link, "Long": long, "Max": maxDevName, "Players": players}); err != nil {
		log.Printf("sign-in dev: %v", err)
	}
}

// devPlayers lists the test players there are, besides the main one.
func (s *Service) devPlayers(r *http.Request) ([]devPlayer, error) {
	rows, err := s.db.QueryContext(r.Context(), `SELECT i.name, u.username FROM identities i JOIN users u ON u.id = i.user_id
		WHERE i.provider = 'dev' AND i.subject <> 'dev' ORDER BY i.created_at DESC LIMIT 50`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []devPlayer
	for rows.Next() {
		var p devPlayer
		var username sql.NullString
		if err := rows.Scan(&p.Name, &username); err != nil {
			return nil, err
		}
		p.As, p.Username = strings.TrimPrefix(p.Name, "Test player "), username.String
		out = append(out, p)
	}
	return out, rows.Err()
}

var devPage = template.Must(template.New("dev").Parse(`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Test sign-in</title>
<style>
:root { color-scheme: light dark; font: 16px/1.4 system-ui, sans-serif; }
body { max-width: 26rem; margin: 0 auto; padding: 2rem 1rem; }
form { display: flex; flex-direction: column; gap: 0.75rem; margin: 1.5rem 0; }
input, button { box-sizing: border-box; width: 100%; min-height: 48px; padding: 0 0.9rem; font: inherit; border: 1px solid #8888; border-radius: 10px; }
button { background: #8883; color: inherit; cursor: pointer; }
button small { opacity: 0.7; }
.go { background: #ffb547; color: #241a08; font-weight: 700; border: 0; }
.error { color: #e5484d; }
</style>
</head>
<body>
<h1>Who are you?</h1>
<p>Local test sign-in: every name is a player of its own, made at the first sign-in.</p>
{{if .Long}}<p class="error" role="alert">At most {{.Max}} characters.</p>{{end}}
<form>
{{template "keep" .}}
<label for="as">Name</label>
<input id="as" name="as" required autofocus maxlength="{{.Max}}" autocomplete="off" autocapitalize="off" spellcheck="false">
<button class="go">Sign in</button>
</form>
<form>
{{template "keep" .}}
<button name="as" value="">Main test player <small>(admin)</small></button>
{{range .Players}}<button name="as" value="{{.As}}">{{.Name}}{{with .Username}} <small>({{.}})</small>{{end}}</button>
{{end}}</form>
</body>
</html>
{{define "keep"}}<input type="hidden" name="return" value="{{.Return}}">{{with .Link}}<input type="hidden" name="link" value="{{.}}">{{end}}{{end}}`))

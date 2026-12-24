package auth

import (
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"net/url"
	"path/filepath"
	"strings"
	"testing"

	"github.com/MaSch0212/games/server/internal/db"
)

func TestDevSignIn(t *testing.T) {
	d, err := db.Open(filepath.Join(t.TempDir(), "games.db"))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { d.Close() })
	mux := http.NewServeMux()
	New(d, Config{PublicURL: "http://localhost", Dev: true}).Routes(mux)
	app := httptest.NewServer(mux)
	t.Cleanup(app.Close)

	get := func(c *http.Client, path string) (*http.Response, string) {
		t.Helper()
		res, err := c.Get(app.URL + path)
		if err != nil {
			t.Fatal(err)
		}
		defer res.Body.Close()
		body, _ := io.ReadAll(res.Body)
		return res, string(body)
	}
	const login = "/api/auth/dev/login?return=%2Fhive%3Fa%3D1"
	who := func(c *http.Client) (names []string, admin bool) {
		t.Helper()
		_, body := get(c, "/api/account")
		var acc struct {
			Admin      bool
			Identities []struct{ Name string }
		}
		if err := json.Unmarshal([]byte(body), &acc); err != nil {
			t.Fatalf("%v: %s", err, body)
		}
		for _, i := range acc.Identities {
			names = append(names, i.Name)
		}
		return names, acc.Admin
	}

	// without a name it asks for one, signs nobody in and remembers where to go back to
	anna, ben, main := browser(), browser(), browser()
	res, page := get(anna, login)
	if res.StatusCode != http.StatusOK || !strings.HasPrefix(res.Header.Get("Content-Type"), "text/html") || !strings.Contains(page, `name="as"`) || !strings.Contains(page, `value="/hive?a=1"`) {
		t.Fatalf("the question: %s %s", res.Status, page)
	}
	if res, _ := get(anna, "/api/account"); res.StatusCode != http.StatusUnauthorized {
		t.Fatalf("signed in by the question: %s", res.Status)
	}

	// several at once, each their own; the one without a name is the admin
	for name, c := range map[string]*http.Client{"Anna": anna, "Ben <b>": ben, "": main} {
		if res, _ := get(c, login+"&as="+url.QueryEscape(name)); res.StatusCode != http.StatusFound || res.Header.Get("Location") != "/hive?a=1&signin=ok" {
			t.Fatalf("%q: %s to %s", name, res.Status, res.Header.Get("Location"))
		}
	}
	for want, c := range map[string]*http.Client{"Test player Anna": anna, "Test player Ben <b>": ben, "Test player": main} {
		if names, admin := who(c); len(names) != 1 || names[0] != want || admin != (c == main) {
			t.Fatalf("%q: %v, admin %v", want, names, admin)
		}
	}

	// the same name is the same player, however it is typed; the question offers those there are
	get(browser(), login+"&as=%20ANNA%20")
	var n int
	if d.QueryRow(`SELECT COUNT(*) FROM users`).Scan(&n); n != 3 {
		t.Fatalf("players: %d", n)
	}
	if _, page := get(browser(), login); !strings.Contains(page, `value="ANNA">Test player ANNA<`) || !strings.Contains(page, `value="Ben &lt;b&gt;"`) || strings.Contains(page, "<b>") {
		t.Fatalf("the players offered: %s", page)
	}

	// a name too long asks again instead of signing in as someone else
	long := browser()
	if res, _ := get(long, login+"&as="+strings.Repeat("x", 33)); res.StatusCode != http.StatusBadRequest {
		t.Fatalf("a long name: %s", res.Status)
	}
	if res, _ := get(long, "/api/account"); res.StatusCode != http.StatusUnauthorized {
		t.Fatalf("a long name signed in: %s", res.Status)
	}
}

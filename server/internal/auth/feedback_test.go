package auth

import (
	"crypto/rand"
	"crypto/rsa"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/MaSch0212/games/server/internal/feedback"
)

func TestFeedback(t *testing.T) {
	w := setup(t)
	call := func(c *http.Client, base, method, path, body string) (int, map[string]any) {
		t.Helper()
		req, _ := http.NewRequest(method, base+path, strings.NewReader(body))
		req.Header.Set("Content-Type", "application/json")
		res, err := c.Do(req)
		if err != nil {
			t.Fatal(err)
		}
		defer res.Body.Close()
		var got map[string]any
		json.NewDecoder(res.Body).Decode(&got)
		return res.StatusCode, got
	}
	const report = `{"kind":"bug","title":"It broke","text":"Here","game":"Crates","details":[["Place","Level"]],"state":{"moves":"lr"},"username":"Mallory"}`
	if _, got := call(w.client, w.app.URL, "GET", "/api/feedback", ""); got["enabled"] != false {
		t.Fatalf("without an app: %v", got)
	}
	if status, _ := call(w.client, w.app.URL, "POST", "/api/feedback", report); status == http.StatusCreated {
		t.Fatal("sent without an app")
	}

	var bodies []string
	down := false
	hub := httptest.NewServer(http.HandlerFunc(func(rw http.ResponseWriter, r *http.Request) {
		switch {
		case down:
			http.Error(rw, "{}", http.StatusBadGateway)
		case strings.HasSuffix(r.URL.Path, "/installation"):
			fmt.Fprint(rw, `{"id":7,"app_slug":"x"}`)
		case strings.HasSuffix(r.URL.Path, "/access_tokens"):
			fmt.Fprint(rw, `{"token":"t","expires_at":"2999-01-01T00:00:00Z"}`)
		case r.Method == http.MethodPost:
			var in struct{ Body string }
			json.NewDecoder(r.Body).Decode(&in)
			bodies = append(bodies, in.Body)
			fmt.Fprintf(rw, `{"number":%d,"html_url":"https://github.com/o/r/issues/%[1]d"}`, len(bodies))
		default:
			fmt.Fprint(rw, `[{"number":1,"state":"open"}]`)
		}
	}))
	defer hub.Close()
	key, _ := rsa.GenerateKey(rand.Reader, 2048)
	s := newService(w.db, Config{PublicURL: w.app.URL, Google: Client{"g-id", "g-secret"}}, w.ends, w.fake.srv.Client())
	s.Feedback = feedback.New(hub.URL, "o/r", "1", key)
	mux := http.NewServeMux()
	s.Routes(mux)
	app := httptest.NewServer(mux)
	defer app.Close()

	if _, got := call(w.client, app.URL, "GET", "/api/feedback", ""); got["enabled"] != true {
		t.Fatalf("with an app: %v", got)
	}
	// nobody signed in: anonymous, whatever name is sent along, and not kept here
	if status, got := call(w.client, app.URL, "POST", "/api/feedback", report); status != http.StatusCreated || got["number"] != 1.0 || got["kept"] != false {
		t.Fatalf("anonymous: %d %v", status, got)
	}
	if !strings.Contains(bodies[0], "**Anonymous**") || strings.Contains(bodies[0], "Mallory") {
		t.Fatalf("posted %s", bodies[0])
	}
	if status, _ := call(w.client, app.URL, "GET", "/api/feedback/mine", ""); status != http.StatusUnauthorized {
		t.Fatalf("mine without a session: %d", status)
	}

	// signed in (the cookie holds for both servers, they share the host): the username, and kept with the account
	w.signIn(t, w.client, "google", "return=/", map[string]any{"iss": w.ends["google"].Issuer, "aud": "g-id", "sub": "g-1", "name": "Ann Real"}, nil)
	if status, _ := call(w.client, app.URL, "POST", "/api/account/username", `{"username":"Ann"}`); status != http.StatusOK {
		t.Fatalf("username: %d", status)
	}
	if status, got := call(w.client, app.URL, "POST", "/api/feedback", report); status != http.StatusCreated || got["kept"] != true {
		t.Fatalf("signed in: %d %v", status, got)
	}
	if !strings.Contains(bodies[1], "**Ann**") {
		t.Fatalf("posted %s", bodies[1])
	}
	_, got := call(w.client, app.URL, "GET", "/api/feedback/mine", "")
	if sent, _ := got["sent"].([]any); len(sent) != 1 || sent[0].(map[string]any)["number"] != 2.0 || sent[0].(map[string]any)["title"] != "It broke" {
		t.Fatalf("mine: %v", got)
	}
	if _, got := call(w.client, app.URL, "GET", "/api/feedback/states", ""); fmt.Sprint(got) != "map[states:map[1:open]]" {
		t.Fatalf("states: %v", got)
	}

	// what did not reach GitHub does not count towards the limit, what did does: five at once
	down = true
	for range 6 {
		if status, _ := call(w.client, app.URL, "POST", "/api/feedback", report); status != http.StatusBadGateway {
			t.Fatalf("GitHub down: %d", status)
		}
	}
	down = false
	for n := 3; n <= 6; n++ {
		want := http.StatusCreated
		if n == 6 {
			want = http.StatusTooManyRequests
		}
		if status, _ := call(w.client, app.URL, "POST", "/api/feedback", report); status != want {
			t.Fatalf("report %d: %d", n, status)
		}
	}
	if status, _ := call(w.client, app.URL, "POST", "/api/feedback", `{"kind":"bug","title":" "}`); status != http.StatusBadRequest {
		t.Fatalf("no title: %d", status)
	}
}

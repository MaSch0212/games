package feedback

import (
	"context"
	"crypto"
	"crypto/rand"
	"crypto/rsa"
	"crypto/sha256"
	"crypto/x509"
	"encoding/base64"
	"encoding/json"
	"encoding/pem"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
	"unicode/utf8"
)

var testKey, _ = rsa.GenerateKey(rand.Reader, 2048)

// gitHub plays the API: it checks the app's JWT, hands out tokens and takes issues.
type gitHub struct {
	*httptest.Server
	tokens int
	valid  string // the token it takes
	issues []map[string]any
	lists  int
}

func newGitHub(t *testing.T) *gitHub {
	g := &gitHub{}
	jwt := func(w http.ResponseWriter, r *http.Request) bool {
		parts := strings.Split(strings.TrimPrefix(r.Header.Get("Authorization"), "Bearer "), ".")
		if len(parts) == 3 {
			sum := sha256.Sum256([]byte(parts[0] + "." + parts[1]))
			sig, _ := base64.RawURLEncoding.DecodeString(parts[2])
			raw, _ := base64.RawURLEncoding.DecodeString(parts[1])
			var c struct {
				Iss      string
				Iat, Exp int64
			}
			json.Unmarshal(raw, &c)
			if rsa.VerifyPKCS1v15(&testKey.PublicKey, crypto.SHA256, sum[:], sig) == nil && c.Iss == "123" && c.Exp-c.Iat <= 600 && c.Exp > time.Now().Unix() {
				return true
			}
		}
		http.Error(w, `{"message":"bad jwt"}`, http.StatusUnauthorized)
		return false
	}
	token := func(w http.ResponseWriter, r *http.Request) bool {
		if g.valid != "" && r.Header.Get("Authorization") == "Bearer "+g.valid {
			return true
		}
		http.Error(w, `{"message":"Bad credentials"}`, http.StatusUnauthorized)
		return false
	}
	mux := http.NewServeMux()
	mux.HandleFunc("GET /repos/o/r/installation", func(w http.ResponseWriter, r *http.Request) {
		if jwt(w, r) {
			fmt.Fprint(w, `{"id":7,"app_slug":"games-feedback"}`)
		}
	})
	mux.HandleFunc("POST /app/installations/7/access_tokens", func(w http.ResponseWriter, r *http.Request) {
		if !jwt(w, r) {
			return
		}
		g.tokens++
		g.valid = fmt.Sprintf("token-%d", g.tokens)
		w.WriteHeader(http.StatusCreated)
		json.NewEncoder(w).Encode(map[string]any{"token": g.valid, "expires_at": time.Now().Add(time.Hour)})
	})
	mux.HandleFunc("POST /repos/o/r/issues", func(w http.ResponseWriter, r *http.Request) {
		if !token(w, r) {
			return
		}
		var in map[string]any
		json.NewDecoder(r.Body).Decode(&in)
		g.issues = append(g.issues, in)
		w.WriteHeader(http.StatusCreated)
		fmt.Fprintf(w, `{"number":%d,"html_url":"https://github.com/o/r/issues/%[1]d"}`, len(g.issues))
	})
	mux.HandleFunc("GET /repos/o/r/issues", func(w http.ResponseWriter, r *http.Request) {
		if !token(w, r) {
			return
		}
		g.lists++
		if q := r.URL.Query(); q.Get("creator") != "games-feedback[bot]" || q.Get("state") != "all" {
			t.Errorf("asked for %v", q)
		}
		fmt.Fprint(w, `[{"number":3,"state":"open"},{"number":2,"state":"closed","state_reason":"completed"},{"number":1,"state":"closed","state_reason":"not_planned"}]`)
	})
	g.Server = httptest.NewServer(mux)
	t.Cleanup(g.Close)
	return g
}

func TestPostsWithATokenOfItsOwn(t *testing.T) {
	g := newGitHub(t)
	c := New(g.URL, "o/r", "123", testKey)
	r := Report{Kind: "change", Title: "More levels", Game: "Hive"}
	for n := 1; n <= 2; n++ {
		made, err := c.Post(context.Background(), r)
		if err != nil || made.Number != n || made.URL != fmt.Sprintf("https://github.com/o/r/issues/%d", n) {
			t.Fatalf("%+v, %v", made, err)
		}
	}
	if g.tokens != 1 {
		t.Fatalf("%d tokens for two issues", g.tokens)
	}
	if got := g.issues[0]; got["title"] != "Hive: More levels" || fmt.Sprint(got["labels"]) != "[enhancement hive]" {
		t.Fatalf("posted %v", got)
	}
	g.valid = "" // the app was installed anew
	if _, err := c.Post(context.Background(), r); err != nil || g.tokens != 2 {
		t.Fatalf("with a token GitHub no longer takes: %v, %d tokens", err, g.tokens)
	}
	c.until = time.Now().Add(-time.Second)
	if _, err := c.Post(context.Background(), r); err != nil || g.tokens != 3 {
		t.Fatalf("with an old token: %v, %d tokens", err, g.tokens)
	}
	if err := New(g.URL, "o/r", "999", testKey).Check(context.Background()); err == nil || !strings.Contains(err.Error(), "bad jwt") {
		t.Fatalf("another app: %v", err)
	}
}

func TestStatesAreAskedForOnceInAWhile(t *testing.T) {
	g := newGitHub(t)
	c := New(g.URL, "o/r", "123", testKey)
	for range 2 {
		got, err := c.States(context.Background())
		if err != nil || fmt.Sprint(got) != "map[1:closed 2:done 3:open]" {
			t.Fatalf("%v, %v", got, err)
		}
	}
	if g.lists != 1 {
		t.Fatalf("asked %d times", g.lists)
	}
	g.Close()
	c.statesTill = time.Time{}
	if got, err := c.States(context.Background()); err == nil || len(got) != 3 {
		t.Fatalf("without GitHub the last answer counts: %v, %v", got, err)
	}
}

func TestPlayersTextStaysText(t *testing.T) {
	r := Report{Kind: "bug", Title: "  Hi @octocat \n see #12 ", Text: "<img src=x> [a](http://e.example) @team/x fixes o/r#3 GH-4\n    code\n- *b* `c` www.e.example\u202e",
		Details: [][2]string{{"Page", "/x | y\nz"}}, State: json.RawMessage("{\n \"name\": \"```\\n</details>\"\n}"), Username: "a_b"}
	if err := r.Clean(); err != nil {
		t.Fatal(err)
	}
	if got := r.issueTitle(); got != "Hi @\u200boctocat see #\u200b12" {
		t.Errorf("title %q", got)
	}
	body := r.body()
	for _, want := range []string{`\<img src\=x\>`, `\[a\]\(http\:\/\/` + gap, `\@` + gap + `team`, `\#` + gap + `3`, `GH\-` + gap + `4`, "\ncode\n", "\n\\- \\*b\\* \\`c\\` www\\." + gap,
		"**a\\_b**", `| Page | \/x \| y z |`, "```json\n{\"name\":\"```\\n</details>\"}\n```\n"} {
		if !strings.Contains(body, want) {
			t.Errorf("no %q in:\n%s", want, body)
		}
	}
	if strings.Contains(body, "\u202e") {
		t.Error("a mark of direction is left")
	}
	r.Username = ""
	if !strings.Contains(r.body(), "**Anonymous**") {
		t.Error("nobody's report")
	}
}

func TestCleanAndSize(t *testing.T) {
	for name, r := range map[string]Report{
		"no kind":   {Title: "x"},
		"no title":  {Kind: "bug", Title: " \n "},
		"long text": {Kind: "bug", Title: "x", Text: strings.Repeat("ä", maxText+1)},
	} {
		if r.Clean() == nil {
			t.Errorf("%s is taken", name)
		}
	}
	full := Report{Kind: "bug", Title: strings.Repeat("#", maxTitle), Text: strings.Repeat("#", maxText), State: json.RawMessage(`"` + strings.Repeat("a", maxState-2) + `"`), Username: "x"}
	for range maxDetails {
		full.Details = append(full.Details, [2]string{strings.Repeat("#", maxName+5), strings.Repeat("#", maxValue+5)})
	}
	if err := full.Clean(); err != nil {
		t.Fatal(err)
	}
	if n := utf8.RuneCountInString(full.body()); n > 65536 {
		t.Errorf("the largest report has %d characters", n)
	}
	full.State = json.RawMessage(`"` + strings.Repeat("a", maxState) + `"`)
	if body := full.body(); !strings.Contains(body, "left out") {
		t.Error("a state too long is not left out")
	}
}

func TestFromEnv(t *testing.T) {
	dir := t.TempDir()
	file := filepath.Join(dir, "app.pem")
	os.WriteFile(file, pem.EncodeToMemory(&pem.Block{Type: "RSA PRIVATE KEY", Bytes: x509.MarshalPKCS1PrivateKey(testKey)}), 0o600)
	from := func(id, file, repo string) (*Client, error) {
		return FromEnv(func(n string) string {
			return map[string]string{"FEEDBACK_GITHUB_APP_ID": id, "FEEDBACK_GITHUB_PRIVATE_KEY_FILE": file, "FEEDBACK_GITHUB_REPO": repo}[n]
		})
	}
	if c, err := from("", "", ""); c != nil || err != nil {
		t.Fatalf("nothing set: %v, %v", c, err)
	}
	if c, err := from("1", file, ""); err != nil || c.Repo != defaultRepo {
		t.Fatalf("%v, %v", c, err)
	}
	for _, bad := range [][3]string{{"1", "", ""}, {"", file, ""}, {"", "", "o/r"}, {"1", file, "https://github.com/o/r"}, {"1", filepath.Join(dir, "none"), ""}} {
		if _, err := from(bad[0], bad[1], bad[2]); err == nil {
			t.Errorf("%q is taken", bad)
		}
	}
}

func TestLabels(t *testing.T) {
	for game, want := range map[string]string{"Crates": "[bug crates]", "": "[bug]", "wontfix": "[bug]", "Hive-Legacy": "[bug]"} {
		if got := fmt.Sprint(Report{Kind: "bug", Game: game}.labels()); got != want {
			t.Errorf("labels for %q: %s, want %s", game, got, want)
		}
	}
}

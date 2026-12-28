package auth

import (
	"context"
	"crypto"
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/rsa"
	"crypto/sha256"
	"crypto/x509"
	"database/sql"
	"encoding/base64"
	"encoding/json"
	"encoding/pem"
	"math/big"
	"net/http"
	"net/http/cookiejar"
	"net/http/httptest"
	"net/url"
	"os"
	"path/filepath"
	"reflect"
	"strings"
	"sync"
	"testing"
	"testing/fstest"
	"time"

	"github.com/MaSch0212/games/server/internal/accounts"
	"github.com/MaSch0212/games/server/internal/catalog"
	"github.com/MaSch0212/games/server/internal/community"
	"github.com/MaSch0212/games/server/internal/db"
)

const level = "11111111-1111-4111-8111-111111111111"

var b64 = base64.RawURLEncoding

// fakeProvider plays Google, Microsoft, Apple and GitHub: it hands out codes, checks PKCE and signs ID tokens.
type fakeProvider struct {
	t       *testing.T
	srv     *httptest.Server
	key     *rsa.PrivateKey
	apple   *ecdsa.PublicKey
	mu      sync.Mutex
	codes   map[string]grant
	secrets []string // client secrets the token endpoint received
}

type grant struct {
	nonce, challenge string
	claims           map[string]any
}

func newFake(t *testing.T) *fakeProvider {
	key, _ := rsa.GenerateKey(rand.Reader, 2048)
	f := &fakeProvider{t: t, key: key, codes: map[string]grant{}}
	mux := http.NewServeMux()
	mux.HandleFunc("GET /keys", func(w http.ResponseWriter, r *http.Request) {
		json.NewEncoder(w).Encode(map[string]any{"keys": []map[string]string{{"kty": "RSA", "kid": "k1", "alg": "RS256", "use": "sig",
			"n": b64.EncodeToString(key.N.Bytes()), "e": b64.EncodeToString(big.NewInt(int64(key.E)).Bytes())}}})
	})
	mux.HandleFunc("POST /token", f.token)
	mux.HandleFunc("GET /user", func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("Authorization") != "Bearer gh-token" {
			http.Error(w, "no", http.StatusUnauthorized)
			return
		}
		json.NewEncoder(w).Encode(map[string]any{"id": 42, "login": "octo", "name": "Octo Cat"})
	})
	f.srv = httptest.NewServer(mux)
	t.Cleanup(f.srv.Close)
	return f
}

func (f *fakeProvider) sign(claims map[string]any) string {
	header, _ := json.Marshal(map[string]string{"alg": "RS256", "kid": "k1", "typ": "JWT"})
	body, _ := json.Marshal(claims)
	input := b64.EncodeToString(header) + "." + b64.EncodeToString(body)
	sum := sha256.Sum256([]byte(input))
	sig, _ := rsa.SignPKCS1v15(rand.Reader, f.key, crypto.SHA256, sum[:])
	return input + "." + b64.EncodeToString(sig)
}

func (f *fakeProvider) token(w http.ResponseWriter, r *http.Request) {
	r.ParseForm()
	f.mu.Lock()
	g, ok := f.codes[r.Form.Get("code")]
	delete(f.codes, r.Form.Get("code"))
	f.secrets = append(f.secrets, r.Form.Get("client_secret"))
	f.mu.Unlock()
	if !ok {
		http.Error(w, `{"error":"invalid_grant"}`, http.StatusBadRequest)
		return
	}
	if g.challenge != "" {
		sum := sha256.Sum256([]byte(r.Form.Get("code_verifier")))
		if b64.EncodeToString(sum[:]) != g.challenge {
			http.Error(w, `{"error":"invalid_grant","error_description":"pkce"}`, http.StatusBadRequest)
			return
		}
	}
	w.Header().Set("Content-Type", "application/json")
	if g.claims == nil { // GitHub
		json.NewEncoder(w).Encode(map[string]any{"access_token": "gh-token", "token_type": "bearer"})
		return
	}
	claims := map[string]any{"nonce": g.nonce, "iat": time.Now().Unix(), "exp": time.Now().Add(time.Hour).Unix()}
	for k, v := range g.claims {
		claims[k] = v
	}
	json.NewEncoder(w).Encode(map[string]any{"access_token": "x", "token_type": "Bearer", "id_token": f.sign(claims)})
}

// approve plays the player agreeing at the provider: it returns the callback URL the provider would send them to.
func (f *fakeProvider) approve(t *testing.T, authURL string, claims map[string]any) url.Values {
	t.Helper()
	u, err := url.Parse(authURL)
	if err != nil {
		t.Fatal(err)
	}
	q := u.Query()
	code := "code-" + q.Get("state")[:8]
	if claims != nil && q.Get("nonce") == "" {
		t.Fatal("no nonce sent")
	}
	f.mu.Lock()
	f.codes[code] = grant{nonce: q.Get("nonce"), challenge: q.Get("code_challenge"), claims: claims}
	f.mu.Unlock()
	return url.Values{"state": {q.Get("state")}, "code": {code}}
}

type world struct {
	fake   *fakeProvider
	app    *httptest.Server
	client *http.Client
	db     *sql.DB
	ends   map[string]endpoints
}

func setup(t *testing.T) *world {
	t.Helper()
	d, err := db.Open(filepath.Join(t.TempDir(), "games.db"))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { d.Close() })
	files := fstest.MapFS{
		"levels.json": {Data: []byte(`{"levels":[{"id":"` + level + `","rows":["#####","#@$.#","#####"]}]}`)},
	}
	if err := catalog.Import(context.Background(), d, files); err != nil {
		t.Fatal(err)
	}
	fake := newFake(t)
	appleKey, _ := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	fake.apple = &appleKey.PublicKey
	base := fake.srv.URL
	ends := map[string]endpoints{
		"google":    {Auth: base + "/auth", Token: base + "/token", Keys: base + "/keys", Issuer: base + "/google"},
		"microsoft": {Auth: base + "/auth", Token: base + "/token", Keys: base + "/keys", Issuer: base + "/{tenantid}/v2.0"},
		"apple":     {Auth: base + "/auth", Token: base + "/token", Keys: base + "/keys", Issuer: base + "/apple"},
		"github":    {Auth: base + "/auth", Token: base + "/token", User: base + "/user"},
	}
	w := &world{fake: fake, db: d, ends: ends}
	mux := http.NewServeMux()
	w.app = httptest.NewUnstartedServer(mux)
	w.app.Start()
	t.Cleanup(w.app.Close)
	c := Config{PublicURL: w.app.URL, Google: Client{"g-id", "g-secret"}, Microsoft: Client{"m-id", "m-secret"},
		GitHub: Client{"gh-id", "gh-secret"}, Apple: AppleClient{ID: "a-id", TeamID: "TEAM", KeyID: "KEY", Key: appleKey}}
	newService(d, c, ends, fake.srv.Client()).Routes(mux)
	w.client = browser()
	return w
}

func browser() *http.Client {
	jar, _ := cookiejar.New(nil)
	return &http.Client{Jar: jar, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
}

func (w *world) get(t *testing.T, c *http.Client, path string) *http.Response {
	t.Helper()
	res, err := c.Get(w.app.URL + path)
	if err != nil {
		t.Fatal(err)
	}
	res.Body.Close()
	return res
}

// signIn goes through the whole round trip and returns where the app sent the player in the end.
func (w *world) signIn(t *testing.T, c *http.Client, provider, query string, claims map[string]any, post url.Values) string {
	t.Helper()
	res := w.get(t, c, "/api/auth/"+provider+"/login?"+query)
	if res.StatusCode != http.StatusFound {
		t.Fatalf("login: %s", res.Status)
	}
	answer := w.fake.approve(t, res.Header.Get("Location"), claims)
	callback := w.app.URL + "/api/auth/" + provider + "/callback"
	if post != nil {
		for k, v := range post {
			answer[k] = v
		}
		res, err := c.PostForm(callback, answer)
		if err != nil {
			t.Fatal(err)
		}
		res.Body.Close()
		return res.Header.Get("Location")
	}
	res, err := c.Get(callback + "?" + answer.Encode())
	if err != nil {
		t.Fatal(err)
	}
	res.Body.Close()
	return res.Header.Get("Location")
}

func (w *world) account(t *testing.T, c *http.Client) (int, []map[string]string) {
	t.Helper()
	res, err := c.Get(w.app.URL + "/api/account")
	if err != nil {
		t.Fatal(err)
	}
	defer res.Body.Close()
	var body struct{ Identities []map[string]string }
	json.NewDecoder(res.Body).Decode(&body)
	return res.StatusCode, body.Identities
}

func (w *world) sync(t *testing.T, c *http.Client, progress string) (int, map[string]any) {
	t.Helper()
	res, err := c.Post(w.app.URL+"/api/progress", "application/json", strings.NewReader(progress))
	if err != nil {
		t.Fatal(err)
	}
	defer res.Body.Close()
	var body map[string]any
	json.NewDecoder(res.Body).Decode(&body)
	return res.StatusCode, body
}

func TestGoogleSignInAndSync(t *testing.T) {
	w := setup(t)
	if status, _ := w.account(t, w.client); status != http.StatusUnauthorized {
		t.Fatalf("before signing in: %d", status)
	}
	claims := map[string]any{"iss": w.ends["google"].Issuer, "aud": "g-id", "sub": "g-1", "email": "ann@example.com", "name": "Ann"}
	if to := w.signIn(t, w.client, "google", "return=/crates%23endless", claims, nil); to != "/crates?signin=ok#endless" {
		t.Fatalf("sent back to %q", to)
	}
	status, ids := w.account(t, w.client)
	if status != http.StatusOK || len(ids) != 1 || ids[0]["provider"] != "google" || ids[0]["name"] != "Ann" || ids[0]["email"] != "ann@example.com" {
		t.Fatalf("account: %d %v", status, ids)
	}
	if _, ok := ids[0]["subject"]; ok {
		t.Fatal("the provider's id is not the app's business")
	}
	status, got := w.sync(t, w.client, `{"best":{"`+level+`":5},"flawless":{},"seen":["basic"]}`)
	if status != http.StatusOK || got["best"].(map[string]any)[level] != 5.0 {
		t.Fatalf("sync: %d %v", status, got)
	}

	// a form post from another site is refused: it must be JSON
	res, _ := w.client.Post(w.app.URL+"/api/progress", "text/plain", strings.NewReader(`{}`))
	if res.StatusCode != http.StatusUnsupportedMediaType {
		t.Fatalf("plain post: %s", res.Status)
	}

	res, _ = w.client.Post(w.app.URL+"/api/account/logout", "application/json", nil)
	if res.StatusCode != http.StatusNoContent {
		t.Fatalf("logout: %s", res.Status)
	}
	if status, _ := w.account(t, w.client); status != http.StatusUnauthorized {
		t.Fatal("still signed in after logout")
	}
	if status, _ := w.sync(t, w.client, `{}`); status != http.StatusUnauthorized {
		t.Fatal("sync without session")
	}
}

func TestSignInIsBoundToTheBrowserAndChecked(t *testing.T) {
	w := setup(t)
	claims := map[string]any{"iss": w.ends["google"].Issuer, "aud": "g-id", "sub": "g-1"}
	// an attacker's sign-in, finished in the victim's browser, must not sign the victim in
	res := w.get(t, w.client, "/api/auth/google/login")
	answer := w.fake.approve(t, res.Header.Get("Location"), claims)
	victim := browser()
	res = w.get(t, victim, "/api/auth/google/callback?"+answer.Encode())
	if loc := res.Header.Get("Location"); loc != "/?signin=failed" {
		t.Fatalf("victim sent to %q", loc)
	}
	if status, _ := w.account(t, victim); status != http.StatusUnauthorized {
		t.Fatal("victim got signed in")
	}

	for name, bad := range map[string]map[string]any{
		"other audience": {"iss": w.ends["google"].Issuer, "aud": "someone-else", "sub": "g-1"},
		"other issuer":   {"iss": "https://evil.example", "aud": "g-id", "sub": "g-1"},
	} {
		if to := w.signIn(t, w.client, "google", "return=/settings", bad, nil); to != "/settings?signin=failed" {
			t.Errorf("%s: sent to %q", name, to)
		}
	}
	if status, _ := w.account(t, w.client); status != http.StatusUnauthorized {
		t.Fatal("signed in with a bad token")
	}
	// a cancelled sign-in
	res = w.get(t, w.client, "/api/auth/google/login?return=/settings")
	state, _ := url.Parse(res.Header.Get("Location"))
	res = w.get(t, w.client, "/api/auth/google/callback?error=access_denied&state="+state.Query().Get("state"))
	if loc := res.Header.Get("Location"); loc != "/settings?signin=cancelled" {
		t.Fatalf("cancel sent to %q", loc)
	}
	// only paths on this site
	for _, evil := range []string{"https://evil.example/", "//evil.example", "/\\evil.example", "/\t/evil.example"} {
		res := w.get(t, w.client, "/api/auth/google/login?return="+url.QueryEscape(evil))
		state, _ := url.Parse(res.Header.Get("Location"))
		res = w.get(t, w.client, "/api/auth/google/callback?error=access_denied&state="+state.Query().Get("state"))
		if loc := res.Header.Get("Location"); loc != "/?signin=cancelled" {
			t.Errorf("return %q sent to %q", evil, loc)
		}
	}
}

func TestLinkingMicrosoftAppleAndGitHub(t *testing.T) {
	w := setup(t)
	ms := map[string]any{"iss": strings.Replace(w.ends["microsoft"].Issuer, "{tenantid}", "tenant-1", 1), "tid": "tenant-1",
		"aud": "m-id", "sub": "m-1", "preferred_username": "ann@outlook.example", "name": "Ann M"}
	if to := w.signIn(t, w.client, "microsoft", "return=/settings", ms, nil); to != "/settings?signin=ok" {
		t.Fatalf("microsoft: %q", to)
	}
	// Apple answers with a form post and sends the name only now
	apple := map[string]any{"iss": w.ends["apple"].Issuer, "aud": "a-id", "sub": "a-1", "email": "x@privaterelay.example"}
	user := url.Values{"user": {`{"name":{"firstName":"Ann","lastName":"Apple"},"email":"x@privaterelay.example"}`}}
	if to := w.signIn(t, w.client, "apple", "return=/settings&link=1", apple, user); to != "/settings?signin=ok" {
		t.Fatalf("apple: %q", to)
	}
	if to := w.signIn(t, w.client, "github", "return=/settings&link=1", nil, nil); to != "/settings?signin=ok" {
		t.Fatalf("github: %q", to)
	}
	_, ids := w.account(t, w.client)
	names := map[string]string{}
	for _, id := range ids {
		names[id["provider"]] = id["name"] + "|" + id["email"]
	}
	want := map[string]string{"microsoft": "Ann M|ann@outlook.example", "apple": "Ann Apple|x@privaterelay.example", "github": "Octo Cat (@octo)|"}
	for k, v := range want {
		if names[k] != v {
			t.Errorf("%s: got %q want %q", k, names[k], v)
		}
	}

	// Apple got a client secret signed with the key, for itself
	var secret string
	for _, s := range w.fake.secrets {
		if strings.Count(s, ".") == 2 {
			secret = s
		}
	}
	parts := strings.Split(secret, ".")
	if len(parts) != 3 {
		t.Fatalf("no client secret for apple: %v", w.fake.secrets)
	}
	sig, _ := b64.DecodeString(parts[2])
	sum := sha256.Sum256([]byte(parts[0] + "." + parts[1]))
	if !ecdsa.Verify(w.fake.apple, sum[:], new(big.Int).SetBytes(sig[:32]), new(big.Int).SetBytes(sig[32:])) {
		t.Fatal("apple client secret not signed with the key")
	}
	claims, _ := b64.DecodeString(parts[1])
	var c map[string]any
	json.Unmarshal(claims, &c)
	if c["iss"] != "TEAM" || c["sub"] != "a-id" || c["aud"] != w.ends["apple"].Issuer {
		t.Fatalf("apple client secret claims: %v", c)
	}

	// a Microsoft token whose issuer names another tenant than its tid
	bad := map[string]any{"iss": strings.Replace(w.ends["microsoft"].Issuer, "{tenantid}", "tenant-2", 1), "tid": "tenant-1", "aud": "m-id", "sub": "m-2"}
	if to := w.signIn(t, browser(), "microsoft", "", bad, nil); to != "/?signin=failed" {
		t.Fatalf("mismatched tenant: %q", to)
	}

	// unlink, but never the last
	unlink := func(p string) int {
		res, _ := w.client.Post(w.app.URL+"/api/account/unlink", "application/json", strings.NewReader(`{"provider":"`+p+`"}`))
		return res.StatusCode
	}
	if unlink("github") != http.StatusNoContent || unlink("apple") != http.StatusNoContent || unlink("microsoft") != http.StatusConflict {
		t.Fatal("unlink")
	}
	res, _ := w.client.Post(w.app.URL+"/api/account/delete", "application/json", strings.NewReader(`{}`))
	if res.StatusCode != http.StatusNoContent {
		t.Fatalf("delete: %s", res.Status)
	}
	if status, _ := w.account(t, w.client); status != http.StatusUnauthorized {
		t.Fatal("account still there")
	}
}

func TestOffWithoutProviders(t *testing.T) {
	d, err := db.Open(filepath.Join(t.TempDir(), "games.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer d.Close()
	mux := http.NewServeMux()
	New(d, Config{}).Routes(mux)
	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, httptest.NewRequest("GET", "/api/auth/providers", nil))
	if strings.TrimSpace(rec.Body.String()) != `{"providers":[]}` {
		t.Fatalf("providers: %s", rec.Body)
	}
	rec = httptest.NewRecorder()
	mux.ServeHTTP(rec, httptest.NewRequest("GET", "/api/auth/google/login", nil))
	if rec.Code != http.StatusNotFound {
		t.Fatalf("login without providers: %d", rec.Code)
	}
}

func TestConfigFromEnv(t *testing.T) {
	env := func(vars map[string]string) func(string) string { return func(k string) string { return vars[k] } }
	c, err := FromEnv(env(nil))
	if err != nil || len(c.Enabled()) != 0 {
		t.Fatalf("nothing set: %v %v", c.Enabled(), err)
	}
	c, err = FromEnv(env(map[string]string{"GITHUB_CLIENT_ID": "a", "GITHUB_CLIENT_SECRET": "b", "GOOGLE_CLIENT_ID": "c", "GOOGLE_CLIENT_SECRET": "d",
		"PUBLIC_URL": "https://games.example.com/"}))
	if err != nil || strings.Join(c.Enabled(), ",") != "google,github" || c.PublicURL != "https://games.example.com" {
		t.Fatalf("google and github: %v %q %v", c.Enabled(), c.PublicURL, err)
	}
	if _, err := FromEnv(env(map[string]string{"GOOGLE_CLIENT_ID": "c", "PUBLIC_URL": "https://g.example"})); err == nil || !strings.Contains(err.Error(), "GOOGLE_CLIENT_SECRET") {
		t.Fatalf("half a provider: %v", err)
	}
	for _, public := range []string{"", "games.example.com", "https://games.example.com/games", "ftp://x"} {
		if _, err := FromEnv(env(map[string]string{"GITHUB_CLIENT_ID": "a", "GITHUB_CLIENT_SECRET": "b", "PUBLIC_URL": public})); err == nil {
			t.Errorf("PUBLIC_URL %q accepted", public)
		}
	}

	key, _ := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	der, _ := x509MarshalPKCS8(key)
	path := filepath.Join(t.TempDir(), "AuthKey.p8")
	os.WriteFile(path, der, 0o600)
	c, err = FromEnv(env(map[string]string{"APPLE_CLIENT_ID": "a", "APPLE_TEAM_ID": "t", "APPLE_KEY_ID": "k", "APPLE_PRIVATE_KEY_FILE": path, "PUBLIC_URL": "https://g.example"}))
	if err != nil || c.Apple.Key == nil || strings.Join(c.Enabled(), ",") != "apple" {
		t.Fatalf("apple: %v", err)
	}
	if _, err := FromEnv(env(map[string]string{"APPLE_CLIENT_ID": "a", "APPLE_TEAM_ID": "t", "APPLE_KEY_ID": "k", "APPLE_PRIVATE_KEY_FILE": "/nope", "PUBLIC_URL": "https://g.example"})); err == nil {
		t.Fatal("missing key file accepted")
	}
}

func x509MarshalPKCS8(key *ecdsa.PrivateKey) ([]byte, error) {
	der, err := x509.MarshalPKCS8PrivateKey(key)
	if err != nil {
		return nil, err
	}
	return pem.EncodeToMemory(&pem.Block{Type: "PRIVATE KEY", Bytes: der}), nil
}

func TestOwnLevelsSyncAndPublish(t *testing.T) {
	w := setup(t)
	post := func(path, body string) (int, map[string]any) {
		t.Helper()
		res, err := w.client.Post(w.app.URL+path, "application/json", strings.NewReader(body))
		if err != nil {
			t.Fatal(err)
		}
		defer res.Body.Close()
		var out map[string]any
		json.NewDecoder(res.Body).Decode(&out)
		return res.StatusCode, out
	}
	const id = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
	draft := `{"id":"` + id + `","name":"Mine","rows":["#####","#@$.#","#####"],"updatedAt":5,` +
		`"check":{"status":"ok","par":1,"score":2,"tier":1,"label":"Easy","mech":[]}}`
	if status, _ := post("/api/levels/mine", `{"levels":[`+draft+`]}`); status != http.StatusUnauthorized {
		t.Fatalf("sync without session: %d", status)
	}
	claims := map[string]any{"iss": w.ends["google"].Issuer, "aud": "g-id", "sub": "g-1"}
	w.signIn(t, w.client, "google", "return=/", claims, nil)
	status, got := post("/api/levels/mine", `{"levels":[`+draft+`]}`)
	if levels, _ := got["levels"].([]any); status != http.StatusOK || len(levels) != 1 {
		t.Fatalf("sync: %d %v", status, got)
	}
	if status, got := post("/api/levels/publish", strings.Replace(draft, `"status":"ok"`, `"status":"unsolvable"`, 1)); status != http.StatusBadRequest {
		t.Fatalf("publishing an unsolvable level: %d %v", status, got)
	}
	status, got = post("/api/levels/publish", strings.Replace(draft, `"name"`, `"author":"Ann","name"`, 1))
	if status != http.StatusOK || got["publishedAt"] == "" || got["author"] != "Ann" {
		t.Fatalf("publish: %d %v", status, got)
	}
	if status, _ := post("/api/levels/publish", strings.Replace(draft, `#@$.#`, `#@*.#`, 1)); status != http.StatusConflict {
		t.Fatalf("changing a published level: %d", status)
	}
}

func TestOwnBubblesLevelsSyncAndPublish(t *testing.T) {
	w := setup(t)
	post := func(path, body string) (int, map[string]any) {
		t.Helper()
		res, err := w.client.Post(w.app.URL+path, "application/json", strings.NewReader(body))
		if err != nil {
			t.Fatal(err)
		}
		defer res.Body.Close()
		var out map[string]any
		json.NewDecoder(res.Body).Decode(&out)
		return res.StatusCode, out
	}
	const id = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"
	draft := `{"id":"` + id + `","name":"Pop","rows":["11223344556","1.....2..."],"seed":4294967295,"powers":true,"updatedAt":5,` +
		`"check":{"status":"ok","par":3,"shots":10,"points":500,"stars":[100,200,400],"tier":1,"label":"Easy","mech":[]}}`
	broken := `{"id":"cccccccc-cccc-4ccc-8ccc-cccccccccccc","name":"Bad","rows":["1122334455"],"seed":1,"updatedAt":5,"check":{"status":"unknown"}}`
	if status, _ := post("/api/bubbles/levels/mine", `{"levels":[`+draft+`]}`); status != http.StatusUnauthorized {
		t.Fatalf("sync without session: %d", status)
	}
	claims := map[string]any{"iss": w.ends["google"].Issuer, "aud": "g-id", "sub": "g-1"}
	w.signIn(t, w.client, "google", "return=/", claims, nil)
	status, got := post("/api/bubbles/levels/mine", `{"levels":[`+draft+`,`+broken+`]}`)
	levels, _ := got["levels"].([]any)
	if status != http.StatusOK || len(levels) != 1 {
		t.Fatalf("sync: %d %v", status, got)
	}
	if l := levels[0].(map[string]any); l["seed"] != float64(4294967295) || l["powers"] != true {
		t.Fatalf("sync lost the seed or powers: %v", l)
	}
	// the Crates levels are another list
	res, err := w.client.Get(w.app.URL + "/api/levels/mine")
	if err != nil {
		t.Fatal(err)
	}
	var crates map[string]any
	json.NewDecoder(res.Body).Decode(&crates)
	res.Body.Close()
	if l, _ := crates["levels"].([]any); len(l) != 0 {
		t.Fatalf("a Bubbles level among the Crates ones: %v", crates)
	}
	if status, got := post("/api/bubbles/levels/publish", strings.Replace(draft, `"status":"ok"`, `"status":"unsolvable"`, 1)); status != http.StatusBadRequest {
		t.Fatalf("publishing an unsolvable level: %d %v", status, got)
	}
	if status, _ := post("/api/levels/publish", `{"id":"`+id+`","rows":["#####","#@$.#","#####"],"updatedAt":9,`+
		`"check":{"status":"ok","par":1,"score":2,"tier":1,"label":"Easy"}}`); status != http.StatusConflict {
		t.Fatalf("a Bubbles id published as Crates: %d", status)
	}
	status, got = post("/api/bubbles/levels/publish", strings.Replace(draft, `"name"`, `"author":"Ann","name"`, 1))
	if status != http.StatusOK || got["publishedAt"] == "" || got["author"] != "Ann" || got["seed"] != float64(4294967295) {
		t.Fatalf("publish: %d %v", status, got)
	}
	if status, _ := post("/api/bubbles/levels/publish", strings.Replace(draft, `"seed":4294967295`, `"seed":1`, 1)); status != http.StatusConflict {
		t.Fatalf("changing a published level: %d", status)
	}
	if shared, _ := community.ListBubbles(context.Background(), w.db); len(shared) != 1 || shared[0].ID != id {
		t.Fatalf("shared: %+v", shared)
	}
	if shared, _ := community.List(context.Background(), w.db); len(shared) != 0 {
		t.Fatalf("shared as Crates: %+v", shared)
	}
	// progress on it is kept with Bubbles' progress
	status, got = post("/api/bubbles/progress", `{"best":{"`+id+`":450}}`)
	if best, _ := got["best"].(map[string]any); status != http.StatusOK || best[id] != float64(450) {
		t.Fatalf("progress: %d %v", status, got)
	}
}

// Hive's own levels go to /api/hive/levels/..., its progress to /api/hive/progress: a win without a mistake (0) is a
// best, and Swift and the fastest time come back as sent.
func TestOwnHiveLevelsAndProgress(t *testing.T) {
	w := setup(t)
	post := func(path, body string) (int, map[string]any) {
		t.Helper()
		res, err := w.client.Post(w.app.URL+path, "application/json", strings.NewReader(body))
		if err != nil {
			t.Fatal(err)
		}
		defer res.Body.Close()
		var out map[string]any
		json.NewDecoder(res.Body).Decode(&out)
		return res.StatusCode, out
	}
	const id = "dddddddd-dddd-4ddd-8ddd-dddddddddddd"
	draft := `{"id":"` + id + `","name":"Comb","rows":[".eh.","eHhe"],"marks":[".n..","c.r."],"lines":[[1,0,"s","a"]],"updatedAt":5,` +
		`"check":{"status":"ok","tier":2,"label":"Medium","stars":[1,0],"par":90,"features":["count","line"]}}`
	if status, _ := post("/api/hive/levels/mine", `{"levels":[`+draft+`]}`); status != http.StatusUnauthorized {
		t.Fatalf("sync without session: %d", status)
	}
	claims := map[string]any{"iss": w.ends["google"].Issuer, "aud": "g-id", "sub": "g-1"}
	w.signIn(t, w.client, "google", "return=/", claims, nil)
	status, got := post("/api/hive/levels/mine", `{"levels":[`+draft+`]}`)
	if levels, _ := got["levels"].([]any); status != http.StatusOK || len(levels) != 1 {
		t.Fatalf("sync: %d %v", status, got)
	}
	status, got = post("/api/hive/levels/publish", draft)
	if status != http.StatusOK || got["publishedAt"] == "" {
		t.Fatalf("publish: %d %v", status, got)
	}
	if shared, _ := community.ListHive(context.Background(), w.db); len(shared) != 1 || shared[0].ID != id {
		t.Fatalf("shared: %+v", shared)
	}
	status, got = post("/api/hive/progress", `{"best":{"`+id+`":0},"time":{"`+id+`":42},"flawless":{"`+id+`":true},"swift":{"`+id+`":true},"seen":["line"]}`)
	best, _ := got["best"].(map[string]any)
	swift, _ := got["swift"].(map[string]any)
	times, _ := got["time"].(map[string]any)
	if status != http.StatusOK || best[id] != float64(0) || swift[id] != true || times[id] != float64(42) {
		t.Fatalf("progress: %d %v", status, got)
	}
}

// Jewels' own levels go to /api/jewels/levels/..., its progress to /api/jewels/progress, its challenges' results and
// players to /api/jewels/daily/<date>/....
func TestOwnJewelsLevelsAndProgress(t *testing.T) {
	w := setup(t)
	call := func(method, path, body string) (int, map[string]any) {
		t.Helper()
		req, _ := http.NewRequest(method, w.app.URL+path, strings.NewReader(body))
		req.Header.Set("Content-Type", "application/json")
		res, err := w.client.Do(req)
		if err != nil {
			t.Fatal(err)
		}
		defer res.Body.Close()
		var out map[string]any
		json.NewDecoder(res.Body).Decode(&out)
		return res.StatusCode, out
	}
	const id = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee"
	draft := `{"id":"` + id + `","name":"Shine","rows":["a.b.c.","b.a.a.","*.*.*."],"colors":4,"seed":7,"goals":{"points":60},"updatedAt":5,` +
		`"check":{"status":"ok","moves":3,"par":1,"stars":[1,200,300],"tier":1,"label":"Easy","features":[],"solution":[{"kind":"swap","a":0,"b":3}]}}`
	if status, _ := call("POST", "/api/jewels/levels/mine", `{"levels":[`+draft+`]}`); status != http.StatusUnauthorized {
		t.Fatalf("sync without session: %d", status)
	}
	claims := map[string]any{"iss": w.ends["google"].Issuer, "aud": "g-id", "sub": "g-1"}
	w.signIn(t, w.client, "google", "return=/", claims, nil)
	call("POST", "/api/jewels/levels/mine", `{"levels":[`+draft+`]}`)
	status, got := call("GET", "/api/jewels/levels/mine", "")
	if levels, _ := got["levels"].([]any); status != http.StatusOK || len(levels) != 1 {
		t.Fatalf("mine: %d %v", status, got)
	}
	if status, got := call("POST", "/api/jewels/levels/publish", strings.Replace(draft, `"b":3`, `"b":4`, 1)); status != http.StatusBadRequest {
		t.Fatalf("published without a solution: %d %v", status, got)
	}
	if status, got := call("POST", "/api/jewels/levels/publish", draft); status != http.StatusOK || got["publishedAt"] == "" {
		t.Fatalf("publish: %d %v", status, got)
	}
	if shared, _ := community.ListJewels(context.Background(), w.db); len(shared) != 1 || shared[0].ID != id {
		t.Fatalf("shared: %+v", shared)
	}
	status, got = call("POST", "/api/jewels/progress", `{"best":{"`+id+`":450},"optimal":{"`+id+`":true},"seen":["chain"]}`)
	best, _ := got["best"].(map[string]any)
	optimal, _ := got["optimal"].(map[string]any)
	if status != http.StatusOK || best[id] != float64(450) || optimal[id] != true {
		t.Fatalf("progress: %d %v", status, got)
	}
	if _, err := w.db.Exec(`INSERT INTO levels (id, collection, set_key, position, rows, data, layout_hash, active) VALUES
		('jdaily-2026-12-01', 'jewels-daily', '', 0, 'a.', '{"id":"jdaily-2026-12-01","date":"2026-12-01","par":4,"stars":[1,200,300]}', 'x', 1)`); err != nil {
		t.Fatal(err)
	}
	for _, path := range []string{"/api/jewels/daily/2026-12-01/results", "/api/jewels/daily/2026-12-01/players", "/api/jewels/levels/jdaily-2026-12-01/results"} {
		if status, got := call("GET", path, ""); status != http.StatusOK || got["solved"] != float64(0) {
			t.Errorf("%s: %d %v", path, status, got)
		}
		if status, _ := call("GET", strings.Replace(path, "12-01", "12-02", 1), ""); status != http.StatusNotFound {
			t.Errorf("%s without a level: %d", path, status)
		}
	}
}

// Escape's own levels go to /api/escape/levels/..., its progress to /api/escape/progress.
func TestOwnEscapeLevelsAndProgress(t *testing.T) {
	w := setup(t)
	post := func(path, body string) (int, map[string]any) {
		t.Helper()
		res, err := w.client.Post(w.app.URL+path, "application/json", strings.NewReader(body))
		if err != nil {
			t.Fatal(err)
		}
		defer res.Body.Close()
		var out map[string]any
		json.NewDecoder(res.Body).Decode(&out)
		return res.StatusCode, out
	}
	const id = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee"
	draft := `{"id":"` + id + `","name":"Out","rows":["####","#..1","####"],"blocks":["....",".A..","...."],"kinds":["A1"],"exits":[],"updatedAt":5,` +
		`"check":{"status":"ok","par":1,"tier":1,"label":"Easy","features":[]}}`
	if status, _ := post("/api/escape/levels/mine", `{"levels":[`+draft+`]}`); status != http.StatusUnauthorized {
		t.Fatalf("sync without session: %d", status)
	}
	claims := map[string]any{"iss": w.ends["google"].Issuer, "aud": "g-id", "sub": "g-1"}
	w.signIn(t, w.client, "google", "return=/", claims, nil)
	status, got := post("/api/escape/levels/mine", `{"levels":[`+draft+`]}`)
	if levels, _ := got["levels"].([]any); status != http.StatusOK || len(levels) != 1 {
		t.Fatalf("sync: %d %v", status, got)
	}
	status, got = post("/api/escape/levels/publish", draft)
	if status != http.StatusOK || got["publishedAt"] == "" {
		t.Fatalf("publish: %d %v", status, got)
	}
	if shared, _ := community.ListEscape(context.Background(), w.db); len(shared) != 1 || shared[0].ID != id {
		t.Fatalf("shared: %+v", shared)
	}
	status, got = post("/api/escape/progress", `{"best":{"`+id+`":1},"optimal":{"`+id+`":true},"seen":["ice"]}`)
	best, _ := got["best"].(map[string]any)
	optimal, _ := got["optimal"].(map[string]any)
	if status != http.StatusOK || best[id] != float64(1) || optimal[id] != true {
		t.Fatalf("progress: %d %v", status, got)
	}
}

// Marbles' own levels go to /api/marbles/levels/..., its progress to /api/marbles/progress.
func TestOwnMarblesLevelsAndProgress(t *testing.T) {
	w := setup(t)
	post := func(path, body string) (int, map[string]any) {
		t.Helper()
		res, err := w.client.Post(w.app.URL+path, "application/json", strings.NewReader(body))
		if err != nil {
			t.Fatal(err)
		}
		defer res.Body.Close()
		var out map[string]any
		json.NewDecoder(res.Body).Decode(&out)
		return res.StatusCode, out
	}
	const id = "dddddddd-dddd-4ddd-8ddd-dddddddddddd"
	draft := `{"id":"` + id + `","name":"Pop","rows":["12"],"parts":[],"covers":[],"lanes":["111","222"],"room":4,"updatedAt":5,` +
		`"check":{"status":"ok","par":1,"tier":1,"label":"Easy","features":[]}}`
	if status, _ := post("/api/marbles/levels/mine", `{"levels":[`+draft+`]}`); status != http.StatusUnauthorized {
		t.Fatalf("sync without session: %d", status)
	}
	claims := map[string]any{"iss": w.ends["google"].Issuer, "aud": "g-id", "sub": "g-1"}
	w.signIn(t, w.client, "google", "return=/", claims, nil)
	status, got := post("/api/marbles/levels/mine", `{"levels":[`+draft+`]}`)
	if levels, _ := got["levels"].([]any); status != http.StatusOK || len(levels) != 1 {
		t.Fatalf("sync: %d %v", status, got)
	}
	status, got = post("/api/marbles/levels/publish", draft)
	if status != http.StatusOK || got["publishedAt"] == "" {
		t.Fatalf("publish: %d %v", status, got)
	}
	if shared, _ := community.ListMarbles(context.Background(), w.db); len(shared) != 1 || shared[0].ID != id {
		t.Fatalf("shared: %+v", shared)
	}
	status, got = post("/api/marbles/progress", `{"best":{"`+id+`":1},"optimal":{"`+id+`":true},"seen":["geode"]}`)
	best, _ := got["best"].(map[string]any)
	optimal, _ := got["optimal"].(map[string]any)
	if status != http.StatusOK || best[id] != float64(1) || optimal[id] != true {
		t.Fatalf("progress: %d %v", status, got)
	}
}

func TestUsernameAndLeaderboard(t *testing.T) {
	w := setup(t)
	post := func(c *http.Client, path, body string) (int, map[string]any) {
		t.Helper()
		res, err := c.Post(w.app.URL+path, "application/json", strings.NewReader(body))
		if err != nil {
			t.Fatal(err)
		}
		defer res.Body.Close()
		var got map[string]any
		json.NewDecoder(res.Body).Decode(&got)
		return res.StatusCode, got
	}
	board := func(c *http.Client) map[string]any {
		t.Helper()
		res, err := c.Get(w.app.URL + "/api/leaderboard")
		if err != nil {
			t.Fatal(err)
		}
		defer res.Body.Close()
		var got struct{ Boards []map[string]any }
		json.NewDecoder(res.Body).Decode(&got)
		return got.Boards[1]
	}
	if status, _ := post(w.client, "/api/account/username", `{"username":"Ann"}`); status != http.StatusUnauthorized {
		t.Fatalf("without a session: %d", status)
	}
	claims := map[string]any{"iss": w.ends["google"].Issuer, "aud": "g-id", "sub": "g-1", "email": "ann@example.com", "name": "Ann Real"}
	w.signIn(t, w.client, "google", "return=/", claims, nil)
	w.sync(t, w.client, `{"best":{"`+level+`":1}}`)
	if b := board(w.client); len(b["entries"].([]any)) != 0 {
		t.Fatalf("listed without a username: %v", b)
	}
	if status, got := post(w.client, "/api/account/username", `{"skip":true}`); status != http.StatusOK || got["usernameSkipped"] != true {
		t.Fatalf("skip: %d %v", status, got)
	}
	if status, _ := post(w.client, "/api/account/username", `{"username":"!!"}`); status != http.StatusBadRequest {
		t.Fatalf("invalid: %d", status)
	}
	if status, got := post(w.client, "/api/account/username", `{"username":"Sokomaster"}`); status != http.StatusOK || got["username"] != "Sokomaster" {
		t.Fatalf("set: %d %v", status, got)
	}
	res, _ := w.client.Get(w.app.URL + "/api/account")
	var account map[string]any
	json.NewDecoder(res.Body).Decode(&account)
	res.Body.Close()
	if account["username"] != "Sokomaster" || account["usernameSkipped"] != false {
		t.Fatalf("account: %v", account)
	}

	b := board(w.client)
	if e := b["entries"].([]any); len(e) != 1 || e[0].(map[string]any)["username"] != "Sokomaster" || e[0].(map[string]any)["me"] != true {
		t.Fatalf("board: %v", b)
	}
	// anyone can look, without their own entry
	b = board(browser())
	if e := b["entries"].([]any); len(e) != 1 || e[0].(map[string]any)["me"] != nil || b["me"] != nil {
		t.Fatalf("board for others: %v", b)
	}

	other := browser()
	w.signIn(t, other, "google", "return=/", map[string]any{"iss": w.ends["google"].Issuer, "aud": "g-id", "sub": "g-2"}, nil)
	if status, _ := post(other, "/api/account/username", `{"username":"sokomaster"}`); status != http.StatusConflict {
		t.Fatalf("taken: %d", status)
	}
}

func TestMyGames(t *testing.T) {
	w := setup(t)
	send := func(method, body string) (int, map[string]any) {
		t.Helper()
		req, err := http.NewRequest(method, w.app.URL+"/api/account/games", strings.NewReader(body))
		if err != nil {
			t.Fatal(err)
		}
		req.Header.Set("Content-Type", "application/json")
		res, err := w.client.Do(req)
		if err != nil {
			t.Fatal(err)
		}
		defer res.Body.Close()
		var got map[string]any
		json.NewDecoder(res.Body).Decode(&got)
		return res.StatusCode, got
	}
	lists := `{"favorites":["hive","crates"],"hidden":["bubbles"],"at":100,"owner":""}`
	for _, method := range []string{http.MethodGet, http.MethodPost} {
		if status, _ := send(method, lists); status != http.StatusUnauthorized {
			t.Fatalf("%s signed out: %d", method, status)
		}
	}
	w.signIn(t, w.client, "google", "return=/", map[string]any{"iss": w.ends["google"].Issuer, "aud": "g-id", "sub": "g-1"}, nil)
	status, posted := send(http.MethodPost, lists)
	if status != http.StatusOK || posted["owner"] == "" {
		t.Fatalf("post: %d %v", status, posted)
	}
	want := map[string]any{"favorites": []any{"hive", "crates"}, "hidden": []any{"bubbles"}, "at": 100.0, "owner": posted["owner"]}
	if !reflect.DeepEqual(posted, want) {
		t.Fatalf("post: got %v, want %v", posted, want)
	}
	if status, got := send(http.MethodGet, ""); status != http.StatusOK || !reflect.DeepEqual(got, want) {
		t.Fatalf("get: %d %v", status, got)
	}
	for _, body := range []string{`favorites`, `{"favorites":[""],"at":200}`} {
		if status, _ := send(http.MethodPost, body); status != http.StatusBadRequest {
			t.Fatalf("%s: %d", body, status)
		}
	}
}

func TestAchievements(t *testing.T) {
	w := setup(t)
	post := func(c *http.Client, body string) (int, map[string]any) {
		t.Helper()
		res, err := c.Post(w.app.URL+"/api/achievements", "application/json", strings.NewReader(body))
		if err != nil {
			t.Fatal(err)
		}
		defer res.Body.Close()
		var got map[string]any
		json.NewDecoder(res.Body).Decode(&got)
		return res.StatusCode, got
	}
	stats := func() map[string]any {
		t.Helper()
		res, err := browser().Get(w.app.URL + "/api/achievements/stats")
		if err != nil {
			t.Fatal(err)
		}
		defer res.Body.Close()
		var got map[string]any
		json.NewDecoder(res.Body).Decode(&got)
		return got
	}
	if status, _ := post(w.client, `{}`); status != http.StatusUnauthorized {
		t.Fatalf("without a session: %d", status)
	}
	w.signIn(t, w.client, "google", "return=/", map[string]any{"iss": w.ends["google"].Issuer, "aud": "g-id", "sub": "g-1"}, nil)
	status, got := post(w.client, `{"device":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa","counters":{"crates.undo":3},"earned":{"crates.first":[1000]}}`)
	if status != http.StatusOK || got["earned"].(map[string]any)["crates.first"] == nil || got["devices"].(map[string]any)["aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"] == nil {
		t.Fatalf("sync: %d %v", status, got)
	}
	s := stats()
	if s["players"].(map[string]any)["crates"] != 1.0 || s["earned"].(map[string]any)["crates.first"].([]any)[0] != 1.0 {
		t.Fatalf("stats: %v", s)
	}

	// who has the most: open to everyone, under the username alone, and only with one
	players := func(c *http.Client) map[string]any {
		t.Helper()
		res, err := c.Get(w.app.URL + "/api/achievements/players")
		if err != nil {
			t.Fatal(err)
		}
		defer res.Body.Close()
		var got map[string]any
		if err := json.NewDecoder(res.Body).Decode(&got); err != nil || res.StatusCode != http.StatusOK {
			t.Fatalf("players: %d, %v", res.StatusCode, err)
		}
		return got
	}
	if status, _ := post(w.client, `{"earned":{"crates.first-push":[1000]}}`); status != http.StatusOK {
		t.Fatalf("sync: %d", status)
	}
	if p := players(w.client); p["count"] != 0.0 || len(p["entries"].([]any)) != 0 || p["me"] != nil {
		t.Fatalf("without a username: %v", p)
	}
	res, err := w.client.Post(w.app.URL+"/api/account/username", "application/json", strings.NewReader(`{"username":"Collector"}`))
	if err != nil {
		t.Fatal(err)
	}
	res.Body.Close()
	if me, _ := players(w.client)["me"].(map[string]any); me["username"] != "Collector" || me["rank"] != 1.0 || me["achievements"] != 1.0 || me["medals"].(map[string]any)["bronze"] != 1.0 {
		t.Fatalf("me: %v", me)
	}
	if p := players(browser()); p["me"] != nil || p["entries"].([]any)[0].(map[string]any)["me"] != nil {
		t.Fatalf("for others: %v", p)
	}
}

func TestScores(t *testing.T) {
	w := setup(t)
	post := func(body string) int {
		t.Helper()
		res, err := w.client.Post(w.app.URL+"/api/scores", "application/json", strings.NewReader(body))
		if err != nil {
			t.Fatal(err)
		}
		res.Body.Close()
		return res.StatusCode
	}
	today := time.Now().UTC().Format(time.DateOnly)
	if status := post(`{"game":"bubbles","mode":"zen","day":"` + today + `","value":5}`); status != http.StatusUnauthorized {
		t.Fatalf("without a session: %d", status)
	}
	w.signIn(t, w.client, "google", "return=/", map[string]any{"iss": w.ends["google"].Issuer, "aud": "g-id", "sub": "g-1"}, nil)
	for _, bad := range []string{`{"game":"bubbles","mode":"zen","day":"` + today + `","value":-1}`, `{"game":"bubbles","mode":"nope","day":"` + today + `","value":1}`,
		`{"game":"bubbles","mode":"rush","day":"2000-01-01","value":1}`, `{"game":"bubbles","mode":"rush","value":1}`, `not json`} {
		if status := post(bad); status != http.StatusBadRequest {
			t.Errorf("%s: %d", bad, status)
		}
	}
	if status := post(`{"game":"bubbles","mode":"zen","day":"` + today + `","value":1200}`); status != http.StatusNoContent {
		t.Fatalf("zen: %d", status)
	}
	if status := post(`{"game":"bubbles","mode":"zen","day":"` + today + `","value":800}`); status != http.StatusNoContent {
		t.Fatalf("smaller resend: %d", status)
	}
	if status := post(`{"game":"bubbles","mode":"rush","day":"` + today + `","value":61000}`); status != http.StatusNoContent {
		t.Fatalf("rush: %d", status)
	}
	boards := func(c *http.Client) []map[string]any {
		t.Helper()
		res, err := c.Get(w.app.URL + "/api/leaderboard")
		if err != nil {
			t.Fatal(err)
		}
		defer res.Body.Close()
		var got struct{ Boards []map[string]any }
		json.NewDecoder(res.Body).Decode(&got)
		return got.Boards
	}
	// listed only with a username (after the games' boards comes the one of Hive's Legacy levels, then the modes')
	if b := boards(w.client); len(b) != 16 || len(b[8]["entries"].([]any)) != 0 {
		t.Fatalf("without a username: %v", b)
	}
	if res, err := w.client.Post(w.app.URL+"/api/account/username", "application/json", strings.NewReader(`{"username":"Popper"}`)); err != nil || res.StatusCode != http.StatusOK {
		t.Fatalf("username: %v %v", res, err)
	}
	b := boards(w.client)
	zen, rush := b[8], b[9]
	if zen["mode"] != "zen" || zen["unit"] != "points" || zen["me"].(map[string]any)["score"] != 1200.0 || zen["entries"].([]any)[0].(map[string]any)["me"] != true {
		t.Errorf("zen: %v", zen)
	}
	if rush["mode"] != "rush" || rush["unit"] != "ms" || rush["entries"].([]any)[0].(map[string]any)["score"] != 61000.0 {
		t.Errorf("rush: %v", rush)
	}
	// open to everyone, without an own entry
	if zen := boards(browser())[8]; zen["me"] != nil || len(zen["entries"].([]any)) != 1 {
		t.Errorf("for others: %v", zen)
	}
}

func TestStatisticsAreForAdminsOnly(t *testing.T) {
	w := setup(t)
	get := func(c *http.Client, path string) (int, map[string]any) {
		t.Helper()
		res, err := c.Get(w.app.URL + path)
		if err != nil {
			t.Fatal(err)
		}
		defer res.Body.Close()
		var got map[string]any
		json.NewDecoder(res.Body).Decode(&got)
		return res.StatusCode, got
	}
	post := func(c *http.Client, kind, body string) int {
		t.Helper()
		res, err := c.Post(w.app.URL+"/api/activity", kind, strings.NewReader(body))
		if err != nil {
			t.Fatal(err)
		}
		res.Body.Close()
		return res.StatusCode
	}
	if status, _ := get(w.client, "/api/admin/stats"); status != http.StatusUnauthorized {
		t.Fatalf("without a session: %d", status)
	}
	// time played comes in without a session, but only as JSON
	today := time.Now().UTC().Format(time.DateOnly)
	if status := post(browser(), "text/plain", `{}`); status != http.StatusUnsupportedMediaType {
		t.Fatalf("as text: %d", status)
	}
	if status := post(browser(), "application/json", `{"device":"x","entries":[]}`); status != http.StatusBadRequest {
		t.Fatalf("bad device: %d", status)
	}
	if status := post(browser(), "application/json", `{"device":"bbbbbbbb-bbbb","entries":[{"day":"`+today+`","game":"hive","seconds":60}]}`); status != http.StatusNoContent {
		t.Fatalf("anonymous play time: %d", status)
	}
	w.signIn(t, w.client, "google", "return=/", map[string]any{"iss": w.ends["google"].Issuer, "aud": "g-id", "sub": "g-1"}, nil)
	if status := post(w.client, "application/json", `{"device":"aaaaaaaa-aaaa","entries":[{"day":"`+today+`","game":"crates","seconds":600}]}`); status != http.StatusNoContent {
		t.Fatalf("play time: %d", status)
	}
	if status, _ := get(w.client, "/api/admin/stats"); status != http.StatusForbidden {
		t.Fatalf("not an admin: %d", status)
	}
	status, mine := get(w.client, "/api/account/stats?today="+today)
	if status != http.StatusOK || mine["seconds"] != 600.0 || mine["streak"] != 1.0 {
		t.Fatalf("own stats: %d %v", status, mine)
	}
	if _, acc := get(w.client, "/api/account"); acc["admin"] != nil {
		t.Fatalf("account says admin: %v", acc)
	}
	w.db.Exec(`UPDATE users SET username = 'Boss', username_key = 'boss'`)
	if err := accounts.SetAdmin(context.Background(), w.db, "BOSS", true); err != nil {
		t.Fatal(err)
	}
	if _, acc := get(w.client, "/api/account"); acc["admin"] != true {
		t.Fatalf("account does not say admin: %v", acc)
	}
	status, report := get(w.client, "/api/admin/stats")
	if status != http.StatusOK || report["overview"].(map[string]any)["devices"] != 2.0 || report["overview"].(map[string]any)["accounts"] != 1.0 {
		t.Fatalf("report: %d %v", status, report["overview"])
	}
	// anyone may send play time, but not without end, nor a huge body
	many := `{"device":"cccccccc-cccc","entries":[` + strings.Repeat(`{"day":"`+today+`","game":"hive","seconds":1},`, 399) + `{"day":"` + today + `","game":"hive","seconds":1}]}`
	last := 0
	for range 5 {
		last = post(browser(), "application/json", many)
	}
	if last != http.StatusTooManyRequests {
		t.Fatalf("play time without end: %d", last)
	}
	if status := post(browser(), "application/json", `{"device":"`+strings.Repeat("x", 1<<17)+`"}`); status != http.StatusRequestEntityTooLarge {
		t.Fatalf("a huge body: %d", status)
	}
	if err := accounts.SetAdmin(context.Background(), w.db, "nobody", true); err != accounts.ErrNoSuchPlayer {
		t.Fatalf("unknown player: %v", err)
	}
}

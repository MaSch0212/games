// Package feedback turns what players report into issues on GitHub, posted by a GitHub App.
package feedback

import (
	"bytes"
	"context"
	"crypto"
	"crypto/rand"
	"crypto/rsa"
	"crypto/sha256"
	"crypto/x509"
	"encoding/base64"
	"encoding/json"
	"encoding/pem"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"regexp"
	"strings"
	"sync"
	"time"
)

const defaultRepo = "MaSch0212/games"

// Client posts issues to one repository as a GitHub App. The app's private key does not expire; with it the client gets
// itself a token whenever it needs one (GitHub's last an hour).
type Client struct {
	Repo string // owner/name

	appID string
	key   *rsa.PrivateKey
	base  string // the API's address
	http  *http.Client

	mu    sync.Mutex
	token string
	until time.Time
	slug  string // the app's name in addresses, known with the first token

	statesMu   sync.Mutex
	states     map[int]string
	statesTill time.Time
}

// FromEnv reads the settings; nil without an app. Half-set is an error, so a typo does not silently switch feedback off.
func FromEnv(getenv func(string) string) (*Client, error) {
	get := func(name string) string { return strings.TrimSpace(getenv(name)) }
	id, file, repo := get("FEEDBACK_GITHUB_APP_ID"), get("FEEDBACK_GITHUB_PRIVATE_KEY_FILE"), get("FEEDBACK_GITHUB_REPO")
	if id == "" && file == "" && repo == "" {
		return nil, nil
	}
	var missing []string
	if id == "" {
		missing = append(missing, "FEEDBACK_GITHUB_APP_ID")
	}
	if file == "" {
		missing = append(missing, "FEEDBACK_GITHUB_PRIVATE_KEY_FILE")
	}
	if len(missing) > 0 {
		return nil, fmt.Errorf("feedback: %s missing", strings.Join(missing, ", "))
	}
	if repo == "" {
		repo = defaultRepo
	}
	if !regexp.MustCompile(`^[A-Za-z0-9-]+/[A-Za-z0-9._-]+$`).MatchString(repo) {
		return nil, fmt.Errorf("feedback: FEEDBACK_GITHUB_REPO must be like owner/name (got %q)", repo)
	}
	key, err := readKey(file)
	if err != nil {
		return nil, fmt.Errorf("feedback: FEEDBACK_GITHUB_PRIVATE_KEY_FILE: %w", err)
	}
	return New("https://api.github.com", repo, id, key), nil
}

// New makes a client of the API at base (another one in tests).
func New(base, repo, appID string, key *rsa.PrivateKey) *Client {
	return &Client{Repo: repo, appID: appID, key: key, base: base, http: &http.Client{Timeout: 15 * time.Second}}
}

func readKey(path string) (*rsa.PrivateKey, error) {
	raw, err := os.ReadFile(path)
	if err != nil {
		return nil, err
	}
	block, _ := pem.Decode(raw)
	if block == nil {
		return nil, fmt.Errorf("%s is not the .pem file from GitHub", path)
	}
	if key, err := x509.ParsePKCS1PrivateKey(block.Bytes); err == nil {
		return key, nil
	}
	key, err := x509.ParsePKCS8PrivateKey(block.Bytes)
	if err != nil {
		return nil, fmt.Errorf("%s does not hold a private key: %w", path, err)
	}
	k, ok := key.(*rsa.PrivateKey)
	if !ok {
		return nil, fmt.Errorf("%s does not hold an RSA key", path)
	}
	return k, nil
}

// jwt says who the app is, for a few minutes.
func (c *Client) jwt(now time.Time) (string, error) {
	enc := base64.RawURLEncoding
	claims, err := json.Marshal(map[string]any{"iss": c.appID, "iat": now.Add(-time.Minute).Unix(), "exp": now.Add(8 * time.Minute).Unix()}) // (GitHub allows ten minutes; the clocks may differ)
	if err != nil {
		return "", err
	}
	input := enc.EncodeToString([]byte(`{"alg":"RS256","typ":"JWT"}`)) + "." + enc.EncodeToString(claims)
	sum := sha256.Sum256([]byte(input))
	sig, err := rsa.SignPKCS1v15(rand.Reader, c.key, crypto.SHA256, sum[:])
	if err != nil {
		return "", err
	}
	return input + "." + enc.EncodeToString(sig), nil
}

// statusError is GitHub's answer when it is not a yes.
type statusError struct {
	status  int
	what    string
	message string
}

func (e *statusError) Error() string {
	return fmt.Sprintf("%s: GitHub answered %d: %s", e.what, e.status, e.message)
}

func (c *Client) call(ctx context.Context, method, path, bearer string, in, out any) error {
	var body io.Reader
	if in != nil {
		raw, err := json.Marshal(in)
		if err != nil {
			return err
		}
		body = bytes.NewReader(raw)
	}
	req, err := http.NewRequestWithContext(ctx, method, c.base+path, body)
	if err != nil {
		return err
	}
	req.Header.Set("Accept", "application/vnd.github+json")
	req.Header.Set("Authorization", "Bearer "+bearer)
	req.Header.Set("User-Agent", "games-server")
	req.Header.Set("X-GitHub-Api-Version", "2022-11-28")
	if in != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	res, err := c.http.Do(req)
	if err != nil {
		return err
	}
	defer res.Body.Close()
	if res.StatusCode/100 != 2 {
		var said struct{ Message string }
		json.NewDecoder(io.LimitReader(res.Body, 64<<10)).Decode(&said)
		return &statusError{res.StatusCode, method + " " + req.URL.Path, said.Message}
	}
	return json.NewDecoder(io.LimitReader(res.Body, 32<<20)).Decode(out)
}

// access gives a token that may write issues in the repository, a new one shortly before the last one ends.
func (c *Client) access(ctx context.Context) (string, error) {
	c.mu.Lock()
	defer c.mu.Unlock()
	now := time.Now()
	if c.token != "" && now.Before(c.until) {
		return c.token, nil
	}
	jwt, err := c.jwt(now)
	if err != nil {
		return "", err
	}
	var at struct {
		ID   int64  `json:"id"`
		Slug string `json:"app_slug"`
	}
	if err := c.call(ctx, http.MethodGet, "/repos/"+c.Repo+"/installation", jwt, nil, &at); err != nil {
		return "", err
	}
	var got struct {
		Token   string    `json:"token"`
		Expires time.Time `json:"expires_at"`
	}
	_, name, _ := strings.Cut(c.Repo, "/")
	ask := map[string]any{"repositories": []string{name}, "permissions": map[string]string{"issues": "write"}}
	if err := c.call(ctx, http.MethodPost, fmt.Sprintf("/app/installations/%d/access_tokens", at.ID), jwt, ask, &got); err != nil {
		return "", err
	}
	if got.Token == "" {
		return "", errors.New("GitHub gave no token")
	}
	c.token, c.until, c.slug = got.Token, got.Expires.Add(-5*time.Minute), at.Slug
	return c.token, nil
}

// as calls the API with a token; one that GitHub no longer takes (the app was installed anew) is replaced once.
func (c *Client) as(ctx context.Context, method, path string, in, out any) error {
	for again := false; ; again = true {
		token, err := c.access(ctx)
		if err != nil {
			return err
		}
		err = c.call(ctx, method, path, token, in, out)
		var said *statusError
		if again || !errors.As(err, &said) || said.status != http.StatusUnauthorized {
			return err
		}
		c.mu.Lock()
		if c.token == token {
			c.token = ""
		}
		c.mu.Unlock()
	}
}

// Check finds out whether the app is set up: known to GitHub, installed on the repository, allowed to write issues.
func (c *Client) Check(ctx context.Context) error {
	_, err := c.access(ctx)
	return err
}

// Issue is what became of a report.
type Issue struct {
	Number int    `json:"number"`
	URL    string `json:"html_url"`
}

// Post opens the issue.
func (c *Client) Post(ctx context.Context, r Report) (Issue, error) {
	var made Issue
	err := c.as(ctx, http.MethodPost, "/repos/"+c.Repo+"/issues", map[string]any{"title": r.issueTitle(), "body": r.body(), "labels": []string{labels[r.Kind]}}, &made)
	if err != nil {
		return Issue{}, err
	}
	c.statesMu.Lock()
	if c.states != nil {
		c.states[made.Number] = "open"
	}
	c.statesMu.Unlock()
	return made, nil
}

const (
	statesFor   = 10 * time.Minute // how long the answer is given out again
	statesRetry = time.Minute      // the same after GitHub could not be asked
	statesPages = 10               // of 100 issues: the newest thousand
)

// States tells of the issues the app has opened whether they are "open", "done" or "closed" (not planned). When GitHub
// cannot be asked, the last answer counts (nil: there was none).
func (c *Client) States(ctx context.Context) (map[int]string, error) {
	c.statesMu.Lock()
	defer c.statesMu.Unlock()
	var err error
	if now := time.Now(); now.After(c.statesTill) {
		var fresh map[int]string
		if fresh, err = c.fetchStates(ctx); err == nil {
			c.states, c.statesTill = fresh, now.Add(statesFor)
		} else {
			c.statesTill = now.Add(statesRetry)
		}
	}
	out := make(map[int]string, len(c.states))
	for n, s := range c.states {
		out[n] = s
	}
	return out, err
}

func (c *Client) fetchStates(ctx context.Context) (map[int]string, error) {
	if _, err := c.access(ctx); err != nil {
		return nil, err
	}
	c.mu.Lock()
	creator := c.slug + "[bot]"
	c.mu.Unlock()
	all := map[int]string{}
	for page := 1; page <= statesPages; page++ {
		var list []struct {
			Number int    `json:"number"`
			State  string `json:"state"`
			Reason string `json:"state_reason"`
		}
		q := url.Values{"creator": {creator}, "state": {"all"}, "per_page": {"100"}, "page": {fmt.Sprint(page)}}
		if err := c.as(ctx, http.MethodGet, "/repos/"+c.Repo+"/issues?"+q.Encode(), nil, &list); err != nil {
			return nil, err
		}
		for _, i := range list {
			switch {
			case i.State == "open":
				all[i.Number] = "open"
			case i.Reason == "" || i.Reason == "completed":
				all[i.Number] = "done"
			default:
				all[i.Number] = "closed"
			}
		}
		if len(list) < 100 {
			break
		}
	}
	return all, nil
}

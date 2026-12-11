package auth

import (
	"context"
	"crypto/ecdsa"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"time"

	"github.com/MaSch0212/games/server/internal/accounts"
	"github.com/coreos/go-oidc/v3/oidc"
	"golang.org/x/oauth2"
)

// endpoints of a provider. Fixed, so the server starts without reaching the providers; tests point them elsewhere.
type endpoints struct {
	Auth, Token, Keys, Issuer, User string
}

func defaultEndpoints(tenant string) map[string]endpoints {
	ms := "https://login.microsoftonline.com/" + url.PathEscape(tenant)
	return map[string]endpoints{
		"google": {Auth: "https://accounts.google.com/o/oauth2/v2/auth", Token: "https://oauth2.googleapis.com/token",
			Keys: "https://www.googleapis.com/oauth2/v3/certs", Issuer: "https://accounts.google.com"},
		// the issuer names the player's tenant, which "common" does not know in advance
		"microsoft": {Auth: ms + "/oauth2/v2.0/authorize", Token: ms + "/oauth2/v2.0/token",
			Keys: ms + "/discovery/v2.0/keys", Issuer: "https://login.microsoftonline.com/{tenantid}/v2.0"},
		"apple": {Auth: "https://appleid.apple.com/auth/authorize", Token: "https://appleid.apple.com/auth/token",
			Keys: "https://appleid.apple.com/auth/keys", Issuer: "https://appleid.apple.com"},
		"github": {Auth: "https://github.com/login/oauth/authorize", Token: "https://github.com/login/oauth/access_token",
			User: "https://api.github.com/user"},
	}
}

type provider struct {
	name     string
	oauth    oauth2.Config
	pkce     bool
	options  []oauth2.AuthCodeOption
	verifier *oidc.IDTokenVerifier // nil for GitHub, which is not OpenID Connect
	issuer   string
	userURL  string
	apple    *AppleClient
	client   *http.Client
}

func newProviders(c Config, ends map[string]endpoints, client *http.Client) map[string]*provider {
	all := map[string]*provider{}
	add := func(name string, id, secret string, scopes []string) *provider {
		e := ends[name]
		p := &provider{
			name: name, pkce: true, issuer: e.Issuer, userURL: e.User, client: client,
			oauth: oauth2.Config{ClientID: id, ClientSecret: secret, Scopes: scopes,
				RedirectURL: c.PublicURL + "/api/auth/" + name + "/callback",
				Endpoint:    oauth2.Endpoint{AuthURL: e.Auth, TokenURL: e.Token, AuthStyle: oauth2.AuthStyleInParams}},
		}
		if e.Keys != "" {
			ctx := oidc.ClientContext(context.Background(), client)
			p.verifier = oidc.NewVerifier(e.Issuer, oidc.NewRemoteKeySet(ctx, e.Keys),
				&oidc.Config{ClientID: id, SkipIssuerCheck: strings.Contains(e.Issuer, "{tenantid}")})
		}
		all[name] = p
		return p
	}
	if c.Google.ID != "" {
		add("google", c.Google.ID, c.Google.Secret, []string{oidc.ScopeOpenID, "email", "profile"})
	}
	if c.Microsoft.ID != "" {
		add("microsoft", c.Microsoft.ID, c.Microsoft.Secret, []string{oidc.ScopeOpenID, "email", "profile"})
	}
	if c.Apple.ID != "" {
		p := add("apple", c.Apple.ID, "", []string{"name", "email"})
		apple := c.Apple
		p.apple = &apple
		// Apple sends the name only as a form post, and does not take PKCE
		p.pkce = false
		p.options = []oauth2.AuthCodeOption{oauth2.SetAuthURLParam("response_mode", "form_post")}
	}
	if c.GitHub.ID != "" {
		add("github", c.GitHub.ID, c.GitHub.Secret, nil) // no scope: the public profile is enough
	}
	return all
}

func (p *provider) authURL(f accounts.Flow) string {
	opts := append([]oauth2.AuthCodeOption{}, p.options...)
	if p.verifier != nil {
		opts = append(opts, oidc.Nonce(f.Nonce))
	}
	if p.pkce {
		opts = append(opts, oauth2.S256ChallengeOption(f.Verifier))
	}
	return p.oauth.AuthCodeURL(f.State, opts...)
}

func clip(s string) string {
	s = strings.TrimSpace(s)
	if len(s) > 200 {
		s = s[:200]
	}
	return s
}

// identity redeems the code the provider sent back and returns who signed in.
func (p *provider) identity(ctx context.Context, code string, f accounts.Flow, form url.Values) (accounts.Identity, error) {
	ctx = context.WithValue(ctx, oauth2.HTTPClient, p.client)
	conf := p.oauth
	var opts []oauth2.AuthCodeOption
	if p.pkce {
		opts = append(opts, oauth2.VerifierOption(f.Verifier))
	}
	if p.apple != nil {
		secret, err := p.apple.secret(p.issuer)
		if err != nil {
			return accounts.Identity{}, err
		}
		conf.ClientSecret = secret
	}
	token, err := conf.Exchange(ctx, code, opts...)
	if err != nil {
		return accounts.Identity{}, fmt.Errorf("code exchange: %w", err)
	}
	if p.verifier == nil {
		return p.githubUser(ctx, token)
	}
	raw, _ := token.Extra("id_token").(string)
	if raw == "" {
		return accounts.Identity{}, errors.New("no id_token")
	}
	idToken, err := p.verifier.Verify(ctx, raw)
	if err != nil {
		return accounts.Identity{}, err
	}
	if idToken.Nonce != f.Nonce {
		return accounts.Identity{}, errors.New("nonce does not match")
	}
	var claims struct {
		Email    string `json:"email"`
		Name     string `json:"name"`
		Username string `json:"preferred_username"`
		Tenant   string `json:"tid"`
	}
	if err := idToken.Claims(&claims); err != nil {
		return accounts.Identity{}, err
	}
	if strings.Contains(p.issuer, "{tenantid}") {
		if claims.Tenant == "" || idToken.Issuer != strings.Replace(p.issuer, "{tenantid}", claims.Tenant, 1) {
			return accounts.Identity{}, fmt.Errorf("unexpected issuer %q", idToken.Issuer)
		}
	}
	id := accounts.Identity{Provider: p.name, Subject: idToken.Subject, Name: clip(claims.Name), Email: clip(claims.Email)}
	if id.Email == "" && strings.Contains(claims.Username, "@") {
		id.Email = clip(claims.Username)
	}
	if p.apple != nil {
		// only on the first sign-in: {"name":{"firstName":"…","lastName":"…"},"email":"…"}
		var user struct {
			Name struct{ FirstName, LastName string } `json:"name"`
		}
		if json.Unmarshal([]byte(form.Get("user")), &user) == nil {
			id.Name = clip(user.Name.FirstName + " " + user.Name.LastName)
		}
	}
	if id.Subject == "" {
		return accounts.Identity{}, errors.New("no subject")
	}
	return id, nil
}

func (p *provider) githubUser(ctx context.Context, token *oauth2.Token) (accounts.Identity, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, p.userURL, nil)
	if err != nil {
		return accounts.Identity{}, err
	}
	req.Header.Set("Accept", "application/vnd.github+json")
	req.Header.Set("Authorization", "Bearer "+token.AccessToken)
	res, err := p.client.Do(req)
	if err != nil {
		return accounts.Identity{}, err
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		return accounts.Identity{}, fmt.Errorf("github user: %s", res.Status)
	}
	var user struct {
		ID    int64  `json:"id"`
		Login string `json:"login"`
		Name  string `json:"name"`
		Email string `json:"email"`
	}
	if err := json.NewDecoder(io.LimitReader(res.Body, 1<<20)).Decode(&user); err != nil {
		return accounts.Identity{}, err
	}
	if user.ID == 0 {
		return accounts.Identity{}, errors.New("github user without id")
	}
	name := user.Name
	if name == "" {
		name = user.Login
	} else if user.Login != "" {
		name += " (@" + user.Login + ")"
	}
	return accounts.Identity{Provider: p.name, Subject: strconv.FormatInt(user.ID, 10), Name: clip(name), Email: clip(user.Email)}, nil
}

// secret is Apple's client secret: a short-lived JWT signed with the key from the developer account.
func (a *AppleClient) secret(audience string) (string, error) {
	enc := base64.RawURLEncoding
	header, _ := json.Marshal(map[string]string{"alg": "ES256", "kid": a.KeyID})
	t := time.Now().Unix()
	claims, _ := json.Marshal(map[string]any{"iss": a.TeamID, "iat": t, "exp": t + 300, "aud": audience, "sub": a.ID})
	input := enc.EncodeToString(header) + "." + enc.EncodeToString(claims)
	sum := sha256.Sum256([]byte(input))
	r, s, err := ecdsa.Sign(rand.Reader, a.Key, sum[:])
	if err != nil {
		return "", err
	}
	sig := make([]byte, 64)
	r.FillBytes(sig[:32])
	s.FillBytes(sig[32:])
	return input + "." + enc.EncodeToString(sig), nil
}

// Package auth signs players in with Google, Microsoft, Apple or GitHub and serves their account and synced progress.
package auth

import (
	"crypto/ecdsa"
	"crypto/x509"
	"encoding/pem"
	"fmt"
	"net/url"
	"os"
	"strings"
)

// Order in which the app shows the providers.
var Names = []string{"google", "microsoft", "apple", "github"}

// Config is read from the environment. A provider is on when its variables are set; with none, sign-in is off.
type Config struct {
	PublicURL string // where players reach the server, e.g. https://games.example.com

	Google, Microsoft, GitHub Client
	MicrosoftTenant           string // common (default), consumers, organizations or a tenant id

	Apple AppleClient

	// Dev adds the provider "dev" (local development only, server -dev): it signs in at once as a test player, with no
	// provider to ask.
	Dev bool
}

// Client is an OAuth client registered at a provider.
type Client struct{ ID, Secret string }

// AppleClient signs its own client secret with a key from the Apple developer account.
type AppleClient struct {
	ID, TeamID, KeyID string
	Key               *ecdsa.PrivateKey
}

// Enabled lists the providers that are set up, in display order.
func (c Config) Enabled() []string {
	on := map[string]bool{"google": c.Google.ID != "", "microsoft": c.Microsoft.ID != "", "apple": c.Apple.ID != "", "github": c.GitHub.ID != ""}
	names := []string{}
	for _, n := range Names {
		if on[n] {
			names = append(names, n)
		}
	}
	if c.Dev {
		names = append(names, "dev")
	}
	return names
}

// FromEnv reads the settings. Half-set providers are an error, so a typo does not silently switch one off.
func FromEnv(getenv func(string) string) (Config, error) {
	var c Config
	var missing []string
	group := func(names ...string) []string {
		values, set := make([]string, len(names)), 0
		for i, n := range names {
			values[i] = strings.TrimSpace(getenv(n))
			if values[i] != "" {
				set++
			}
		}
		if set > 0 && set < len(names) {
			for i, n := range names {
				if values[i] == "" {
					missing = append(missing, n)
				}
			}
		}
		if set < len(names) {
			return make([]string, len(names))
		}
		return values
	}
	g := group("GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET")
	c.Google = Client{g[0], g[1]}
	m := group("MICROSOFT_CLIENT_ID", "MICROSOFT_CLIENT_SECRET")
	c.Microsoft = Client{m[0], m[1]}
	c.MicrosoftTenant = strings.TrimSpace(getenv("MICROSOFT_TENANT"))
	if c.MicrosoftTenant == "" {
		c.MicrosoftTenant = "common"
	}
	gh := group("GITHUB_CLIENT_ID", "GITHUB_CLIENT_SECRET")
	c.GitHub = Client{gh[0], gh[1]}
	a := group("APPLE_CLIENT_ID", "APPLE_TEAM_ID", "APPLE_KEY_ID", "APPLE_PRIVATE_KEY_FILE")
	if len(missing) > 0 {
		return Config{}, fmt.Errorf("sign-in: %s missing (set all of a provider's variables, or none)", strings.Join(missing, ", "))
	}
	if a[0] != "" {
		key, err := readAppleKey(a[3])
		if err != nil {
			return Config{}, fmt.Errorf("sign-in: APPLE_PRIVATE_KEY_FILE: %w", err)
		}
		c.Apple = AppleClient{ID: a[0], TeamID: a[1], KeyID: a[2], Key: key}
	}
	if len(c.Enabled()) == 0 {
		return c, nil
	}
	public := strings.TrimRight(strings.TrimSpace(getenv("PUBLIC_URL")), "/")
	u, err := url.Parse(public)
	if public == "" || err != nil || (u.Scheme != "https" && u.Scheme != "http") || u.Host == "" || u.Path != "" || u.RawQuery != "" {
		return Config{}, fmt.Errorf("sign-in: PUBLIC_URL must be the address players use, like https://games.example.com (got %q)", public)
	}
	c.PublicURL = public
	return c, nil
}

func readAppleKey(path string) (*ecdsa.PrivateKey, error) {
	raw, err := os.ReadFile(path)
	if err != nil {
		return nil, err
	}
	block, _ := pem.Decode(raw)
	if block == nil {
		return nil, fmt.Errorf("%s is not the .p8 file from Apple", path)
	}
	key, err := x509.ParsePKCS8PrivateKey(block.Bytes)
	if err != nil {
		return nil, err
	}
	ec, ok := key.(*ecdsa.PrivateKey)
	if !ok {
		return nil, fmt.Errorf("%s does not hold an EC key", path)
	}
	return ec, nil
}

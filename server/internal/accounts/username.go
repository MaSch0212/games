package accounts

import (
	"context"
	"database/sql"
	"errors"
	"strings"
	"unicode"
	"unicode/utf8"
)

var (
	ErrUsernameInvalid = errors.New("a username has 3 to 20 letters, digits, spaces, dots, dashes or underscores")
	ErrUsernameTaken   = errors.New("the username is taken")
)

const (
	minUsername = 3
	maxUsername = 20
)

// Profile is what the leaderboard knows of a player: the username they chose, or none. Skipped: they said they want
// none, so the app does not ask again.
type Profile struct {
	Username string `json:"username"`
	Skipped  bool   `json:"usernameSkipped"`
	// Admin: the player may see the statistics page (users.admin, set by the server's owner).
	Admin bool `json:"admin,omitempty"`
}

// CleanUsername trims a username and joins runs of spaces. ok is false when it does not make a valid one.
func CleanUsername(s string) (string, bool) {
	s = strings.Join(strings.Fields(s), " ")
	n := utf8.RuneCountInString(s)
	if n < minUsername || n > maxUsername {
		return s, false
	}
	for i, r := range s {
		switch {
		case unicode.IsLetter(r) || unicode.IsDigit(r):
		case i > 0 && (r == ' ' || r == '.' || r == '-' || r == '_'):
		default:
			return s, false
		}
	}
	return s, true
}

// usernameKey is what two names must not share: "Ann" and "ann" are one name.
func usernameKey(s string) string { return strings.ToLower(strings.ToUpper(s)) }

// GetProfile returns a user's username.
func GetProfile(ctx context.Context, d *sql.DB, user int64) (Profile, error) {
	var p Profile
	var name sql.NullString
	err := d.QueryRowContext(ctx, `SELECT username, username_skipped, admin FROM users WHERE id = ?`, user).Scan(&name, &p.Skipped, &p.Admin)
	p.Username = name.String
	return p, err
}

// SetUsername gives a user a username; an empty one removes it (the player then leaves the leaderboard) and, with
// skip, remembers that they want none.
func SetUsername(ctx context.Context, d *sql.DB, user int64, name string, skip bool) (Profile, error) {
	var value, key any
	if strings.TrimSpace(name) != "" {
		clean, ok := CleanUsername(name)
		if !ok {
			return Profile{}, ErrUsernameInvalid
		}
		value, key, skip = clean, usernameKey(clean), false
	}
	_, err := d.ExecContext(ctx, `UPDATE users SET username = ?, username_key = ?, username_skipped = ? WHERE id = ?`, value, key, skip, user)
	if err != nil && strings.Contains(err.Error(), "UNIQUE") {
		return Profile{}, ErrUsernameTaken
	}
	if err != nil {
		return Profile{}, err
	}
	return GetProfile(ctx, d, user)
}

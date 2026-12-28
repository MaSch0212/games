// Package accounts stores the players who signed in: their linked sign-in accounts, sessions and synced progress.
package accounts

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"database/sql"
	"encoding/base64"
	"errors"
	"time"

	"github.com/MaSch0212/games/server/internal/achievements"
	"github.com/MaSch0212/games/server/internal/scores"
)

var (
	ErrNoSession    = errors.New("not signed in")
	ErrNoFlow       = errors.New("sign-in expired or started in another browser")
	ErrLastIdentity = errors.New("the only sign-in account cannot be removed")
	ErrNotLinked    = errors.New("no such sign-in account")
)

// SessionLife is how long a session lasts without use; every day of use extends it.
const SessionLife = 365 * 24 * time.Hour

const flowLife = 10 * time.Minute

// Identity is a sign-in account at a provider.
type Identity struct {
	Provider string `json:"provider"`
	Subject  string `json:"-"`
	Name     string `json:"name"`
	Email    string `json:"email"`
}

// Account is what the settings show.
type Account struct {
	Identities []Identity `json:"identities"`
	Profile
}

func now() time.Time { return time.Now().UTC() }

func stamp(t time.Time) string { return t.Format(time.RFC3339) }

func hash(token string) []byte {
	h := sha256.Sum256([]byte(token))
	return h[:]
}

// Token is a random, URL-safe secret.
func Token() string {
	b := make([]byte, 32)
	rand.Read(b)
	return base64.RawURLEncoding.EncodeToString(b)
}

// SignIn finds or creates the user of a sign-in account. With linkTo set (a signed-in player adding an account), the
// account joins that user; if it already belonged to another user, that user is merged into linkTo: the player has
// just proven they own both.
func SignIn(ctx context.Context, d *sql.DB, id Identity, linkTo int64) (int64, error) {
	tx, err := d.BeginTx(ctx, nil)
	if err != nil {
		return 0, err
	}
	defer tx.Rollback()
	t := stamp(now())

	var owner int64
	err = tx.QueryRowContext(ctx, `SELECT user_id FROM identities WHERE provider = ? AND subject = ?`, id.Provider, id.Subject).Scan(&owner)
	switch {
	case errors.Is(err, sql.ErrNoRows):
		owner = linkTo
		if owner == 0 {
			res, err := tx.ExecContext(ctx, `INSERT INTO users (created_at) VALUES (?)`, t)
			if err != nil {
				return 0, err
			}
			if owner, err = res.LastInsertId(); err != nil {
				return 0, err
			}
		}
		if _, err := tx.ExecContext(ctx, `INSERT INTO identities (provider, subject, user_id, name, email, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
			id.Provider, id.Subject, owner, id.Name, id.Email, t); err != nil {
			return 0, err
		}
	case err != nil:
		return 0, err
	default:
		// Apple sends the name only the first time: keep what is known
		if _, err := tx.ExecContext(ctx, `UPDATE identities SET name = COALESCE(NULLIF(?, ''), name), email = COALESCE(NULLIF(?, ''), email)
			WHERE provider = ? AND subject = ?`, id.Name, id.Email, id.Provider, id.Subject); err != nil {
			return 0, err
		}
		if linkTo != 0 && owner != linkTo {
			if err := merge(ctx, tx, owner, linkTo); err != nil {
				return 0, err
			}
			owner = linkTo
		}
	}
	return owner, tx.Commit()
}

func merge(ctx context.Context, tx *sql.Tx, from, into int64) error {
	// the username of the account that is kept wins; without one it takes the other's (cleared first, as names are unique)
	var name, key sql.NullString
	var skipped bool
	if err := tx.QueryRowContext(ctx, `SELECT username, username_key, username_skipped FROM users WHERE id = ?`, from).Scan(&name, &key, &skipped); err != nil {
		return err
	}
	if _, err := tx.ExecContext(ctx, `UPDATE users SET username = NULL, username_key = NULL WHERE id = ?`, from); err != nil {
		return err
	}
	if _, err := tx.ExecContext(ctx, `UPDATE users SET username = COALESCE(username, ?), username_key = COALESCE(username_key, ?),
		username_skipped = CASE WHEN COALESCE(username, ?) IS NULL THEN MAX(username_skipped, ?) ELSE 0 END WHERE id = ?`,
		name, key, name, skipped, into); err != nil {
		return err
	}
	if err := achievements.MergeUsers(ctx, tx, from, into); err != nil {
		return err
	}
	if err := scores.MergeUsers(ctx, tx, from, into); err != nil {
		return err
	}
	for _, q := range []string{
		`INSERT INTO progress (user_id, level_id, best, score, flawless, optimal, assisted, on_time, seconds, updated_at)
			SELECT ?2, level_id, best, score, flawless, optimal, assisted, on_time, seconds, updated_at FROM progress WHERE user_id = ?1
			ON CONFLICT (user_id, level_id) DO UPDATE SET updated_at = MAX(updated_at, excluded.updated_at),` + mergeProgress,
		`INSERT OR IGNORE INTO seen (user_id, feature) SELECT ?2, feature FROM seen WHERE user_id = ?1`,
		`UPDATE user_levels SET user_id = ?2 WHERE user_id = ?1`,
		// the lists edited later, with their owner; the other row goes with its user
		`INSERT INTO my_games (user_id, owner, favorites, hidden, edited_at)
			SELECT ?2, owner, favorites, hidden, edited_at FROM my_games WHERE user_id = ?1
			ON CONFLICT (user_id) DO UPDATE SET owner = excluded.owner, favorites = excluded.favorites, hidden = excluded.hidden,
				edited_at = excluded.edited_at WHERE excluded.edited_at > edited_at`,
		`UPDATE identities SET user_id = ?2 WHERE user_id = ?1`,
		`UPDATE sessions SET user_id = ?2 WHERE user_id = ?1`,
		`UPDATE play_time SET user_id = ?2 WHERE user_id = ?1`,
		`UPDATE feedback SET user_id = ?2 WHERE user_id = ?1`,
		`UPDATE users SET admin = MAX(admin, (SELECT admin FROM users WHERE id = ?1)) WHERE id = ?2`,
		`DELETE FROM users WHERE id = ?1`,
	} {
		if _, err := tx.ExecContext(ctx, q, from, into); err != nil {
			return err
		}
	}
	return nil
}

// Get returns a user's sign-in accounts.
func Get(ctx context.Context, d *sql.DB, user int64) (Account, error) {
	profile, err := GetProfile(ctx, d, user) // before the rows: the database has one connection
	if err != nil {
		return Account{}, err
	}
	rows, err := d.QueryContext(ctx, `SELECT provider, subject, name, email FROM identities WHERE user_id = ? ORDER BY created_at, provider`, user)
	if err != nil {
		return Account{}, err
	}
	defer rows.Close()
	a := Account{Identities: []Identity{}, Profile: profile}
	for rows.Next() {
		var id Identity
		if err := rows.Scan(&id.Provider, &id.Subject, &id.Name, &id.Email); err != nil {
			return Account{}, err
		}
		a.Identities = append(a.Identities, id)
	}
	return a, rows.Err()
}

// Unlink removes one of a user's sign-in accounts; the last one stays.
func Unlink(ctx context.Context, d *sql.DB, user int64, provider string) error {
	tx, err := d.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	var count, here int
	if err := tx.QueryRowContext(ctx, `SELECT COUNT(*), COUNT(*) FILTER (WHERE provider = ?) FROM identities WHERE user_id = ?`, provider, user).Scan(&count, &here); err != nil {
		return err
	}
	if here == 0 {
		return ErrNotLinked
	}
	if count == here {
		return ErrLastIdentity
	}
	if _, err := tx.ExecContext(ctx, `DELETE FROM identities WHERE user_id = ? AND provider = ?`, user, provider); err != nil {
		return err
	}
	return tx.Commit()
}

// Delete removes a user with everything stored about them, their published levels included.
func Delete(ctx context.Context, d *sql.DB, user int64) error {
	tx, err := d.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	// the level rows stay (progress and ratings point at them), but nobody is offered them any more
	if _, err := tx.ExecContext(ctx, `UPDATE levels SET active = 0 WHERE collection IN ('community', 'bubbles-community', 'hive-community', 'jewels-community', 'escape-community', 'marbles-community')
		AND id IN (SELECT id FROM user_levels WHERE user_id = ?)`, user); err != nil {
		return err
	}
	if _, err := tx.ExecContext(ctx, `DELETE FROM users WHERE id = ?`, user); err != nil {
		return err
	}
	return tx.Commit()
}

// NewSession starts a session and returns its token, for the cookie.
func NewSession(ctx context.Context, d *sql.DB, user int64) (string, error) {
	token, t := Token(), now()
	if _, err := d.ExecContext(ctx, `DELETE FROM sessions WHERE expires_at < ?`, stamp(t)); err != nil {
		return "", err
	}
	_, err := d.ExecContext(ctx, `INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)`,
		hash(token), user, stamp(t), stamp(t.Add(SessionLife)))
	return token, err
}

// Session returns the session's user. renewed tells that the session was extended, so the cookie should be too.
func Session(ctx context.Context, d *sql.DB, token string) (user int64, renewed bool, err error) {
	if token == "" {
		return 0, false, ErrNoSession
	}
	var expires string
	err = d.QueryRowContext(ctx, `SELECT user_id, expires_at FROM sessions WHERE token_hash = ?`, hash(token)).Scan(&user, &expires)
	if errors.Is(err, sql.ErrNoRows) {
		return 0, false, ErrNoSession
	}
	if err != nil {
		return 0, false, err
	}
	end, err := time.Parse(time.RFC3339, expires)
	t := now()
	if err != nil || !end.After(t) {
		return 0, false, ErrNoSession
	}
	if end.Before(t.Add(SessionLife - 24*time.Hour)) {
		if _, err := d.ExecContext(ctx, `UPDATE sessions SET expires_at = ? WHERE token_hash = ?`, stamp(t.Add(SessionLife)), hash(token)); err != nil {
			return 0, false, err
		}
		renewed = true
	}
	return user, renewed, nil
}

// EndSession signs one device out.
func EndSession(ctx context.Context, d *sql.DB, token string) error {
	_, err := d.ExecContext(ctx, `DELETE FROM sessions WHERE token_hash = ?`, hash(token))
	return err
}

// Flow is a sign-in on its way through the provider.
type Flow struct {
	State, Provider, Nonce, Verifier, ReturnTo string
	LinkUser                                   int64
}

// StartFlow remembers a sign-in for a few minutes, tied to the browser that holds the browser token.
func StartFlow(ctx context.Context, d *sql.DB, browser string, f Flow) error {
	t := now()
	if _, err := d.ExecContext(ctx, `DELETE FROM auth_flows WHERE expires_at < ?`, stamp(t)); err != nil {
		return err
	}
	var link any
	if f.LinkUser != 0 {
		link = f.LinkUser
	}
	_, err := d.ExecContext(ctx, `INSERT INTO auth_flows (state, browser_hash, provider, nonce, verifier, return_to, link_user, expires_at)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?)`, f.State, hash(browser), f.Provider, f.Nonce, f.Verifier, f.ReturnTo, link, stamp(t.Add(flowLife)))
	return err
}

// TakeFlow returns a sign-in once; it must come back to the browser that started it.
func TakeFlow(ctx context.Context, d *sql.DB, state, browser string) (Flow, error) {
	f := Flow{State: state}
	var browserHash []byte
	var expires string
	var link sql.NullInt64
	err := d.QueryRowContext(ctx, `DELETE FROM auth_flows WHERE state = ?
		RETURNING browser_hash, provider, nonce, verifier, return_to, link_user, expires_at`, state).
		Scan(&browserHash, &f.Provider, &f.Nonce, &f.Verifier, &f.ReturnTo, &link, &expires)
	if errors.Is(err, sql.ErrNoRows) {
		return Flow{}, ErrNoFlow
	}
	if err != nil {
		return Flow{}, err
	}
	end, err := time.Parse(time.RFC3339, expires)
	if err != nil || !end.After(now()) || subtle.ConstantTimeCompare(browserHash, hash(browser)) != 1 {
		return Flow{}, ErrNoFlow
	}
	f.LinkUser = link.Int64
	return f, nil
}

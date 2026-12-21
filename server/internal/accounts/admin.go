package accounts

import (
	"context"
	"database/sql"
	"errors"
	"strings"
)

// IsAdmin tells whether a user may see the statistics (users.admin).
func IsAdmin(ctx context.Context, d *sql.DB, user int64) (bool, error) {
	var admin bool
	err := d.QueryRowContext(ctx, `SELECT admin FROM users WHERE id = ?`, user).Scan(&admin)
	if errors.Is(err, sql.ErrNoRows) {
		return false, nil
	}
	return admin, err
}

// ErrNoSuchPlayer: no player has that username.
var ErrNoSuchPlayer = errors.New("no player has that username")

// SetAdmin makes the player with that username (in any case) an admin, or no longer one.
func SetAdmin(ctx context.Context, d *sql.DB, username string, admin bool) error {
	res, err := d.ExecContext(ctx, `UPDATE users SET admin = ? WHERE username_key = ?`, admin, usernameKey(strings.Join(strings.Fields(username), " ")))
	if err != nil {
		return err
	}
	if n, _ := res.RowsAffected(); n == 0 {
		return ErrNoSuchPlayer
	}
	return nil
}

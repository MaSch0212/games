package accounts

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
)

// MyGames are a player's favorite and hidden games, as the app keeps and sends them.
type MyGames struct {
	Favorites []string `json:"favorites"` // in the order they were chosen
	Hidden    []string `json:"hidden"`
	At        int64    `json:"at"` // the time of the last edit in ms; 0: never edited
	// Owner is the random key of the account's row. A device sends back the one it got, so the lists of one player
	// never reach another's account; "" for lists that belong to nobody yet.
	Owner string `json:"owner"`
}

var ErrMyGamesInvalid = errors.New("invalid list of games")

const (
	maxMyGames = 200
	maxGameID  = 40
)

// LoadMyGames returns a user's lists.
func LoadMyGames(ctx context.Context, d *sql.DB, user int64) (MyGames, error) {
	tx, err := d.BeginTx(ctx, nil)
	if err != nil {
		return MyGames{}, err
	}
	defer tx.Rollback()
	m, err := myGames(ctx, tx, user)
	if err != nil {
		return MyGames{}, err
	}
	return m, tx.Commit()
}

// SyncMyGames takes a device's lists if they were edited later than the account's and are not another account's, and
// answers with what counts now. They are taken as a whole: merging them would bring back what a player had removed.
// The ids are not checked against the games here: a newer app may know more of them.
func SyncMyGames(ctx context.Context, d *sql.DB, user int64, m MyGames) (MyGames, error) {
	favorites, err := gameIDs(m.Favorites)
	if err != nil {
		return MyGames{}, err
	}
	hidden, err := gameIDs(m.Hidden)
	if err != nil {
		return MyGames{}, err
	}
	at := min(m.At, now().UnixMilli()) // a clock ahead must not win over every later edit

	tx, err := d.BeginTx(ctx, nil)
	if err != nil {
		return MyGames{}, err
	}
	defer tx.Rollback()
	kept, err := myGames(ctx, tx, user)
	if err != nil {
		return MyGames{}, err
	}
	if at > kept.At && (m.Owner == "" || m.Owner == kept.Owner) {
		kept.Favorites, kept.Hidden, kept.At = favorites, hidden, at
		f, err := json.Marshal(favorites)
		if err != nil {
			return MyGames{}, err
		}
		h, err := json.Marshal(hidden)
		if err != nil {
			return MyGames{}, err
		}
		if _, err := tx.ExecContext(ctx, `UPDATE my_games SET favorites = ?, hidden = ?, edited_at = ? WHERE user_id = ?`,
			string(f), string(h), at, user); err != nil {
			return MyGames{}, err
		}
	}
	return kept, tx.Commit()
}

// myGames reads a user's row and makes it first if it is missing, so there is always an owner.
func myGames(ctx context.Context, tx *sql.Tx, user int64) (MyGames, error) {
	if _, err := tx.ExecContext(ctx, `INSERT OR IGNORE INTO my_games (user_id, owner) VALUES (?, ?)`, user, Token()); err != nil {
		return MyGames{}, err
	}
	var m MyGames
	var favorites, hidden string
	if err := tx.QueryRowContext(ctx, `SELECT owner, favorites, hidden, edited_at FROM my_games WHERE user_id = ?`, user).
		Scan(&m.Owner, &favorites, &hidden, &m.At); err != nil {
		return MyGames{}, err
	}
	if err := json.Unmarshal([]byte(favorites), &m.Favorites); err != nil {
		return MyGames{}, err
	}
	return m, json.Unmarshal([]byte(hidden), &m.Hidden)
}

// gameIDs checks a list a device sent and keeps each id once. The answer is never nil: the app expects a list.
func gameIDs(ids []string) ([]string, error) {
	if len(ids) > maxMyGames {
		return nil, ErrMyGamesInvalid
	}
	kept, seen := []string{}, map[string]bool{}
	for _, id := range ids {
		if id == "" || len(id) > maxGameID {
			return nil, ErrMyGamesInvalid
		}
		if !seen[id] {
			seen[id] = true
			kept = append(kept, id)
		}
	}
	return kept, nil
}

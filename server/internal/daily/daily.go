// Package daily makes the levels that are the same for everyone: the daily challenges, one generated level per day,
// and the holiday levels (holiday.go). The generators are the app's own (web/src/crates/core/daily.js and
// holidays.js), bundled into gen.js by tools/build-daily.mjs, embedded here and run with Node (the node on the PATH; the
// container image has one). They have no clock in them, so a date always gives the same level.
//
// The levels are stored in the levels table (collection 'daily', id "daily-YYYY-MM-DD"), so progress, ratings and the
// leaderboard treat them like other levels. A day is served once it has begun anywhere on Earth (UTC+14); the levels of
// this week and the next are generated ahead, in the background.
package daily

import (
	"bytes"
	"context"
	"crypto/sha256"
	"database/sql"
	_ "embed"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strings"
	"sync"
	"time"

	"github.com/MaSch0212/games/server/internal/catalog"
)

//go:embed gen.js
var script string

//go:embed bubbles.js
var bubblesScript string

//go:embed hive.js
var hiveScript string

//go:embed jewels.js
var jewelsScript string

//go:embed escape.js
var escapeScript string

//go:embed marbles.js
var marblesScript string

// Collection is the levels table's collection of the daily challenges.
const Collection = "daily"

// Level is a daily challenge, in the shape the app receives it.
type Level struct {
	ID    string   `json:"id"`
	Date  string   `json:"date"`
	Theme string   `json:"theme"`
	Rows  []string `json:"rows"`
	Par   int      `json:"par"`
	Score int      `json:"score"`
	Tier  int      `json:"tier"`
	Label string   `json:"label"`
	Mech  []string `json:"mech"`
}

var dateFormat = regexp.MustCompile(`^\d{4}-\d{2}-\d{2}$`)

// ID is the level id of a date's challenge.
func ID(date string) string { return "daily-" + date }

// ParseDate checks a date 'YYYY-MM-DD'.
func ParseDate(date string) (time.Time, bool) {
	if !dateFormat.MatchString(date) {
		return time.Time{}, false
	}
	t, err := time.Parse(time.DateOnly, date)
	return t, err == nil
}

// Today is the newest date that has begun somewhere: the last date served at the time now.
func Today(now time.Time) string {
	return now.UTC().Add(14 * time.Hour).Format(time.DateOnly)
}

func addDays(date string, n int) string {
	t, _ := time.Parse(time.DateOnly, date)
	return t.AddDate(0, 0, n).Format(time.DateOnly)
}

// monday is the Monday of date's week.
func monday(date string) string {
	t, _ := time.Parse(time.DateOnly, date)
	return addDays(date, -((int(t.Weekday()) + 6) % 7))
}

// ErrNoLevel means the generator found no level for the date.
var ErrNoLevel = errors.New("no level found")

var (
	setupOnce sync.Once
	nodePath  string
	paths     map[string]string // per game its generator's file
	setupErr  error
)

// setup finds Node and writes the embedded generators (every game's) to the temp folder, once. Node is asked for its own path: a
// "node" on the PATH may be a version manager's launcher (mise, nvm), and stopping a launcher would leave the real Node
// running on. The script file is named by its content, so servers of other versions on the same machine keep their own.
func setup() (node string, files map[string]string, err error) {
	setupOnce.Do(func() {
		out, err := exec.Command("node", "-p", "process.execPath").Output()
		if err != nil {
			setupErr = fmt.Errorf("node not found: %w", err)
			return
		}
		nodePath = strings.TrimSpace(string(out))
		write := func(name, code string) string {
			sum := sha256.Sum256([]byte(code))
			path := filepath.Join(os.TempDir(), name+"-"+hex.EncodeToString(sum[:8])+".js")
			if err := os.WriteFile(path, []byte(code), 0o644); err != nil && setupErr == nil {
				setupErr = err
			}
			return path
		}
		paths = map[string]string{"crates": write("games-daily", script), "bubbles": write("games-bubbles", bubblesScript),
			"hive": write("games-hive", hiveScript), "jewels": write("games-jewels", jewelsScript),
			"escape": write("games-escape", escapeScript), "marbles": write("games-marbles", marblesScript)}
	})
	return nodePath, paths, setupErr
}

// call runs the function name of gen.js with args in a Node process (`node gen.js <name> <args as JSON>...`, the
// result as JSON on stdout) and decodes its result into out. It returns ErrNoLevel when the function returns null, and
// stops the process when ctx ends.
func call(ctx context.Context, out any, name string, args ...any) error {
	return run(ctx, "crates", out, name, args...)
}

// callHive is call for Hive's generator (hive.js).
func callHive(ctx context.Context, out any, name string, args ...any) error {
	return run(ctx, "hive", out, name, args...)
}

// callEscape is call for Escape's generator (escape.js).
func callEscape(ctx context.Context, out any, name string, args ...any) error {
	return run(ctx, "escape", out, name, args...)
}

// callMarbles is call for Marbles' generator (marbles.js).
func callMarbles(ctx context.Context, out any, name string, args ...any) error {
	return run(ctx, "marbles", out, name, args...)
}

// run is call for the generator of any game.
func run(ctx context.Context, game string, out any, name string, args ...any) error {
	node, files, err := setup()
	if err != nil {
		return err
	}
	argv := []string{files[game], name}
	for _, a := range args {
		raw, err := json.Marshal(a)
		if err != nil {
			return err
		}
		argv = append(argv, string(raw))
	}
	cmd := exec.CommandContext(ctx, node, argv...)
	var stdout, stderr bytes.Buffer
	cmd.Stdout, cmd.Stderr = &stdout, &stderr
	cmd.WaitDelay = 5 * time.Second
	if err := cmd.Run(); err != nil {
		if ctx.Err() != nil {
			return ctx.Err()
		}
		return fmt.Errorf("node %s: %w: %s", name, err, strings.TrimSpace(stderr.String()))
	}
	if strings.TrimSpace(stdout.String()) == "null" {
		return ErrNoLevel
	}
	if err := json.Unmarshal(stdout.Bytes(), out); err != nil {
		return fmt.Errorf("node %s: %w", name, err)
	}
	return nil
}

// Generate runs the generator for a date. quick asks for a smaller search (see generateDaily). It stops when ctx ends.
func Generate(ctx context.Context, date string, quick bool) (Level, error) {
	if _, ok := ParseDate(date); !ok {
		return Level{}, fmt.Errorf("not a date: %q", date)
	}
	var out Level
	if err := call(ctx, &out, "generateDaily", date, map[string]any{"quick": quick}); err != nil {
		return Level{}, err
	}
	if len(out.Rows) == 0 || out.Par < 1 || out.Tier < 1 || out.Tier > 5 {
		return Level{}, fmt.Errorf("%s: the generator returned no valid level", date)
	}
	out.ID, out.Date = ID(date), date
	return out, nil
}

// Store keeps a generated level; a level already stored for the date is left as it is.
func Store(ctx context.Context, d *sql.DB, l Level) error {
	t, ok := ParseDate(l.Date)
	if !ok {
		return fmt.Errorf("not a date: %q", l.Date)
	}
	raw, err := json.Marshal(l)
	if err != nil {
		return err
	}
	_, err = d.ExecContext(ctx, `
		INSERT INTO levels (id, collection, set_key, position, rows, data, layout_hash, active)
		VALUES (?, ?, ?, ?, ?, ?, ?, 1)
		ON CONFLICT (id) DO NOTHING`,
		l.ID, Collection, monday(l.Date), t.Unix()/86400, strings.Join(l.Rows, "\n"), string(raw), catalog.LayoutHash(l.Rows))
	return err
}

// Released lists the challenges served at the time now, newest first.
func Released(ctx context.Context, d *sql.DB, now time.Time) ([]json.RawMessage, error) {
	return released(ctx, d, Collection, now)
}

func released(ctx context.Context, d *sql.DB, collection string, now time.Time) ([]json.RawMessage, error) {
	rows, err := d.QueryContext(ctx, `
		SELECT data FROM levels WHERE collection = ? AND active = 1 AND json_extract(data, '$.date') <= ?
		ORDER BY position DESC`, collection, Today(now))
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []json.RawMessage{}
	for rows.Next() {
		var data string
		if err := rows.Scan(&data); err != nil {
			return nil, err
		}
		out = append(out, json.RawMessage(data))
	}
	return out, rows.Err()
}

// IsReleased tells whether id is a daily challenge that is served at the time now.
func IsReleased(ctx context.Context, d *sql.DB, id string, now time.Time) (bool, error) {
	var n int
	err := d.QueryRowContext(ctx, `
		SELECT COUNT(*) FROM levels WHERE id = ? AND collection = ? AND active = 1 AND json_extract(data, '$.date') <= ?`,
		id, Collection, Today(now)).Scan(&n)
	return n > 0, err
}

// Wanted lists the dates to generate at the time now, most urgent first: today, then the rest of this week and the
// next. When the server was off for a while, the days missed since the newest stored level come too (up to 8 weeks).
func Wanted(ctx context.Context, d *sql.DB, now time.Time) ([]string, error) {
	return wanted(ctx, d, Collection, now)
}

func wanted(ctx context.Context, d *sql.DB, collection string, now time.Time) ([]string, error) {
	return wantedLike(ctx, d, collection, "%", now)
}

// wantedLike is wanted with only the levels whose id is like the pattern (SQL LIKE) counting as there.
func wantedLike(ctx context.Context, d *sql.DB, collection, like string, now time.Time) ([]string, error) {
	today := Today(now)
	from := monday(today)
	var newest sql.NullString
	if err := d.QueryRowContext(ctx, `SELECT MAX(json_extract(data, '$.date')) FROM levels WHERE collection = ? AND id LIKE ?`, collection, like).Scan(&newest); err != nil {
		return nil, err
	}
	if newest.Valid && newest.String < from {
		from = max(addDays(newest.String, 1), addDays(today, -56))
	}
	to := addDays(monday(today), 13)
	have := map[string]bool{}
	rows, err := d.QueryContext(ctx, `SELECT json_extract(data, '$.date') FROM levels WHERE collection = ? AND id LIKE ? AND json_extract(data, '$.date') >= ?`, collection, like, from)
	if err != nil {
		return nil, err
	}
	for rows.Next() {
		var date string
		if err := rows.Scan(&date); err != nil {
			rows.Close()
			return nil, err
		}
		have[date] = true
	}
	rows.Close()
	if err := rows.Err(); err != nil {
		return nil, err
	}
	var out []string
	if !have[today] {
		out = append(out, today)
	}
	for date := from; date <= to; date = addDays(date, 1) {
		if !have[date] && date != today {
			out = append(out, date)
		}
	}
	return out, nil
}

// Limits for one level: the full search, then a smaller one when that took too long.
var (
	FullTime  = 20 * time.Minute
	QuickTime = 10 * time.Minute
)

// Fill generates and stores the missing levels (see Wanted), one after the other. It returns when they are done or
// ctx ends.
func Fill(ctx context.Context, d *sql.DB, now func() time.Time) error {
	dates, err := Wanted(ctx, d, now())
	if err != nil {
		return err
	}
	for _, date := range dates {
		start := time.Now()
		l, err := generateWithin(ctx, date, false, FullTime)
		if errors.Is(err, context.DeadlineExceeded) && ctx.Err() == nil {
			log.Printf("daily %s: no level within %s, trying a smaller search", date, FullTime)
			l, err = generateWithin(ctx, date, true, QuickTime)
		}
		if ctx.Err() != nil {
			return ctx.Err()
		}
		if err != nil {
			log.Printf("daily %s: %v", date, err)
			continue
		}
		if err := Store(ctx, d, l); err != nil {
			return err
		}
		log.Printf("daily %s: %s %s level in %s", date, l.Theme, l.Label, time.Since(start).Round(time.Second))
	}
	return nil
}

func generateWithin(ctx context.Context, date string, quick bool, limit time.Duration) (Level, error) {
	ctx, cancel := context.WithTimeout(ctx, limit)
	defer cancel()
	return Generate(ctx, date, quick)
}

// Run keeps the levels generated ahead: now, then every hour, until ctx ends.
func Run(ctx context.Context, d *sql.DB) {
	for {
		if err := Fill(ctx, d, time.Now); err != nil && ctx.Err() == nil {
			log.Printf("daily: %v", err)
		}
		select {
		case <-ctx.Done():
			return
		case <-time.After(time.Hour):
		}
	}
}

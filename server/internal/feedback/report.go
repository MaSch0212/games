package feedback

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"regexp"
	"strings"
	"unicode"
	"unicode/utf8"

	"github.com/MaSch0212/games/server/internal/games"
)

// Report is what a player sends, and who they are.
type Report struct {
	Kind  string `json:"kind"`  // "bug" or "change"
	Title string `json:"title"` // one line
	Text  string `json:"text"`
	// Game is the game's name, in front of the title; "" on the home page.
	Game string `json:"game"`
	// Details are what the app tells about where it was sent from: name and value.
	Details [][2]string `json:"details"`
	// State is the level and what was played of it, as the game gives it.
	State json.RawMessage `json:"state"`

	Username string `json:"-"` // from the session; "" for a player without one
}

// What a report may hold, in characters. The app has the first two too (web/src/shared/feedback.ts). Together, with
// every character escaped, they stay below the 65536 GitHub takes.
const (
	maxTitle   = 100
	maxText    = 4000
	maxGame    = 30
	maxDetails = 20
	maxName    = 30
	maxValue   = 200
	maxState   = 30000
)

var ErrInvalid = errors.New("invalid feedback")

var labels = map[string]string{"bug": "bug", "change": "enhancement"}

// labels are the kind's and the game's, its id. GitHub makes a label it does not have yet, so only a game there is
// gets one: what is sent must not make up labels.
func (r Report) labels() []string {
	all := []string{labels[r.Kind]}
	if g, ok := games.ByID(strings.ToLower(r.Game)); ok {
		all = append(all, g.ID)
	}
	return all
}

// Clean trims the report and refuses one that cannot be posted.
func (r *Report) Clean() error {
	r.Title = strings.Join(strings.Fields(visible(r.Title)), " ")
	r.Text = strings.TrimSpace(visible(strings.ReplaceAll(r.Text, "\r\n", "\n")))
	r.Game = strings.Join(strings.Fields(visible(r.Game)), " ")
	long := func(s string, most int) bool { return utf8.RuneCountInString(s) > most }
	if labels[r.Kind] == "" || r.Title == "" || long(r.Title, maxTitle) || long(r.Text, maxText) || long(r.Game, maxGame) || len(r.Details) > maxDetails {
		return ErrInvalid
	}
	for i, d := range r.Details {
		r.Details[i] = [2]string{cut(d[0], maxName), cut(d[1], maxValue)}
	}
	return nil
}

func cut(s string, most int) string {
	s = strings.Join(strings.Fields(visible(s)), " ")
	if all := []rune(s); len(all) > most {
		return string(all[:most-1]) + "…"
	}
	return s
}

// visible drops what cannot be seen but changes how the rest is read: control characters and marks of direction.
func visible(s string) string {
	return strings.Map(func(r rune) rune {
		if r == '\n' || r == '\t' {
			return r
		}
		if unicode.IsControl(r) || unicode.Is(unicode.Bidi_Control, r) || r == utf8.RuneError {
			return -1
		}
		return r
	}, s)
}

// gap has no width. GitHub looks for mentions, issues and addresses in the finished text, so escaping does not keep it
// from finding them; a gap after their sign does.
const gap = "\u200b"

var linking = regexp.MustCompile(`(?i)[@#]|\bgh-|://|\bwww\.`)

func unlinked(s string) string {
	return linking.ReplaceAllStringFunc(s, func(m string) string { return m + gap })
}

// plain writes a player's text so that GitHub shows just that: no formatting, HTML, links, mentions or references.
func plain(s string) string {
	var b strings.Builder
	for i, line := range strings.Split(unlinked(s), "\n") {
		if i > 0 {
			b.WriteByte('\n')
		}
		for _, r := range strings.TrimLeft(line, " \t") { // (four spaces would begin a code block)
			if r < utf8.RuneSelf && (unicode.IsPunct(r) || unicode.IsSymbol(r)) {
				b.WriteByte('\\')
			}
			b.WriteRune(r)
		}
	}
	return b.String()
}

func (r Report) issueTitle() string {
	title := unlinked(r.Title)
	if r.Game != "" {
		title = unlinked(r.Game) + ": " + title
	}
	return title
}

func (r Report) body() string {
	var b strings.Builder
	if r.Text != "" {
		b.WriteString(plain(r.Text) + "\n\n---\n\n")
	}
	by := "Anonymous"
	if r.Username != "" {
		by = plain(r.Username)
	}
	fmt.Fprintf(&b, "Sent from the app by **%s**\n\n", by)
	if len(r.Details) > 0 {
		b.WriteString("| | |\n|---|---|\n")
		for _, d := range r.Details {
			fmt.Fprintf(&b, "| %s | %s |\n", plain(d[0]), plain(d[1]))
		}
	}
	if len(r.State) > 0 && string(r.State) != "null" {
		// on one line, so nothing in it can end the code block
		var line bytes.Buffer
		b.WriteString("\n<details><summary>Level and what was played</summary>\n\n")
		if err := json.Compact(&line, r.State); err != nil {
			b.WriteString("(not readable)\n")
		} else if n := utf8.RuneCount(line.Bytes()); n > maxState {
			fmt.Fprintf(&b, "(left out: %d characters are too long for an issue)\n", n)
		} else {
			b.WriteString("```json\n" + line.String() + "\n```\n")
		}
		b.WriteString("\n</details>\n")
	}
	return b.String()
}

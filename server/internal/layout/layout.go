// Package layout checks Sokoban level layouts sent by the app: the rows of tile characters of web/src/sokoban/core/engine.js.
package layout

import (
	"regexp"
	"strings"
)

// MaxSize is the most rows, and the most tiles in a row, a layout may have.
const MaxSize = 32

// every tile character the engine knows
var row = regexp.MustCompile(`^[# @+$.*ABCabcO~^v<>xyzXYZIJKEFG123456=_UDLRpqrkH%nswe/\\:fghm]+$`)

// Valid tells whether rows is a plausible layout: 3 to MaxSize rows of 1 to MaxSize known tiles, with exactly one
// player. Whether it can be solved is not checked.
func Valid(rows []string) bool {
	if len(rows) < 3 || len(rows) > MaxSize {
		return false
	}
	players := 0
	for _, r := range rows {
		if len(r) > MaxSize || !row.MatchString(r) {
			return false
		}
		players += strings.Count(r, "@") + strings.Count(r, "+")
	}
	return players == 1
}

// HasTarget tells whether the layout has somewhere to put a box.
func HasTarget(rows []string) bool {
	for _, r := range rows {
		if strings.ContainsAny(r, ".abc*+_") {
			return true
		}
	}
	return false
}

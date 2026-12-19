// Package games lists the games whose levels the server keeps, and which collections of the levels table belong to
// each. Every game with levels has the same frame (see docs/game-frame.md): a campaign shipped with the app, a daily
// challenge and holiday levels made by the server, progress synced with the account, a result board per daily challenge
// and a leaderboard of its own that adds up into the overall one.
package games

// Game is one game with levels on the server.
type Game struct {
	ID       string
	Campaign string   // the levels shipped with the app (catalog)
	Daily    string   // one level a day (daily)
	Holiday  string   // the holiday levels (daily)
	Other    []string // further collections whose progress is kept (the players' own levels)
	// Scored: a result is points, the more the better (Bubbles); otherwise moves, the fewer the better (Sokoban).
	Scored bool
	// Mistakes: a result is the mistakes made, the fewer the better, and 0 is a result (Hive); a game of moves needs 1.
	Mistakes bool
	// Swift: the second badge is Swift (no mistake within the par time, Hive), sent as "swift" rather than "optimal".
	// The server keeps it where it keeps Optimal.
	Swift bool
	// SeenPrefix goes in front of the help cards a player has seen, so the games' cards never mix.
	SeenPrefix string
}

var (
	Sokoban = Game{ID: "sokoban", Campaign: "campaign", Daily: "daily", Holiday: "holiday", Other: []string{"community"}}
	Bubbles = Game{ID: "bubbles", Campaign: "bubbles-campaign", Daily: "bubbles-daily", Holiday: "bubbles-holiday", Other: []string{"bubbles-community"}, Scored: true, SeenPrefix: "bubbles-"}
	Hive    = Game{ID: "hive", Campaign: "hive-campaign", Daily: "hive-daily", Holiday: "hive-holiday", Other: []string{"hive-community"}, Mistakes: true, Swift: true, SeenPrefix: "hive-"}
	// All, in the order the app shows them.
	All = []Game{Sokoban, Bubbles, Hive}
)

// MinBest is the smallest result of a win: 0 mistakes, or 1 move or point.
func (g Game) MinBest() int {
	if g.Mistakes {
		return 0
	}
	return 1
}

// Collections are those whose progress is kept.
func (g Game) Collections() []string {
	return append([]string{g.Campaign, g.Daily, g.Holiday}, g.Other...)
}

// ByID finds a game.
func ByID(id string) (Game, bool) {
	for _, g := range All {
		if g.ID == id {
			return g, true
		}
	}
	return Game{}, false
}

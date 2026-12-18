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
	// SeenPrefix goes in front of the help cards a player has seen, so the games' cards never mix.
	SeenPrefix string
}

var (
	Sokoban = Game{ID: "sokoban", Campaign: "campaign", Daily: "daily", Holiday: "holiday", Other: []string{"community"}}
	Bubbles = Game{ID: "bubbles", Campaign: "bubbles-campaign", Daily: "bubbles-daily", Holiday: "bubbles-holiday", Other: []string{"bubbles-community"}, Scored: true, SeenPrefix: "bubbles-"}
	// All, in the order the app shows them.
	All = []Game{Sokoban, Bubbles}
)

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

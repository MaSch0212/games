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
	// Legacy: the campaign, the daily challenges and the holiday levels, in this order: the collections of the levels the game had before a rework (Hive). They keep their ids, so the results on
	// them stay and progress on them is kept like on the others; they have a leaderboard of their own and count nowhere
	// else.
	Legacy []string
	// Scored: a result is points, the more the better (Bubbles, Jewels); otherwise moves, the fewer the better (Crates, Escape) or marbles on the belt, the fewer the better too (Marbles).
	Scored bool
	// Mistakes: a result is the mistakes made, the fewer the better, and 0 is a result (Hive); a game of moves needs 1.
	Mistakes bool
	// Swift: the second badge is Swift (no mistake within the par time, Hive), sent as "swift" rather than "optimal".
	// The server keeps it where it keeps Optimal.
	Swift bool
	// SeenPrefix goes in front of the help cards a player has seen, so the games' cards never mix.
	SeenPrefix string
}

// HiveLegacy names the collections of Hive's Legacy levels: the campaign, the daily challenges and the holiday levels
// from before the difficulty was reworked (docs/hive-difficulty.md), each still under the id it had. It is no game of
// its own (not in All): it has a game's shape so that what goes by a game's three collections, like a leaderboard, can
// go by these.
var HiveLegacy = Game{ID: "hive-legacy", Campaign: "hive-legacy", Daily: "hive-legacy-daily", Holiday: "hive-legacy-holiday", Mistakes: true, Swift: true}

var (
	Crates  = Game{ID: "crates", Campaign: "campaign", Daily: "daily", Holiday: "holiday", Other: []string{"community"}}
	Bubbles = Game{ID: "bubbles", Campaign: "bubbles-campaign", Daily: "bubbles-daily", Holiday: "bubbles-holiday", Other: []string{"bubbles-community"}, Scored: true, SeenPrefix: "bubbles-"}
	Hive    = Game{ID: "hive", Campaign: "hive-campaign", Daily: "hive-daily", Holiday: "hive-holiday", Other: []string{"hive-community"},
		Legacy: []string{HiveLegacy.Campaign, HiveLegacy.Daily, HiveLegacy.Holiday}, Mistakes: true, Swift: true, SeenPrefix: "hive-"}
	Jewels = Game{ID: "jewels", Campaign: "jewels-campaign", Daily: "jewels-daily", Holiday: "jewels-holiday", Other: []string{"jewels-community"}, Scored: true, SeenPrefix: "jewels-"}
	Escape = Game{ID: "escape", Campaign: "escape-campaign", Daily: "escape-daily", Holiday: "escape-holiday", Other: []string{"escape-community"}, SeenPrefix: "escape-"}
	// Marbles' result is how full the belt ever was, treated as moves everywhere
	Marbles = Game{ID: "marbles", Campaign: "marbles-campaign", Daily: "marbles-daily", Holiday: "marbles-holiday", Other: []string{"marbles-community"}, SeenPrefix: "marbles-"}
	// All, in the order the app shows them.
	All = []Game{Crates, Bubbles, Hive, Jewels, Escape, Marbles}
)

// MinBest is the smallest result of a win: 0 mistakes, or 1 move or point.
func (g Game) MinBest() int {
	if g.Mistakes {
		return 0
	}
	return 1
}

// Collections are those whose progress is kept, the legacy ones too.
func (g Game) Collections() []string {
	return append(append([]string{g.Campaign, g.Daily, g.Holiday}, g.Other...), g.Legacy...)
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

package auth

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"log"
	"mime"
	"net/http"
	"net/url"
	"strings"
	"sync"
	"time"

	"github.com/MaSch0212/games/server/internal/accounts"
	"github.com/MaSch0212/games/server/internal/achievements"
	"github.com/MaSch0212/games/server/internal/community"
	"github.com/MaSch0212/games/server/internal/daily"
	"github.com/MaSch0212/games/server/internal/feedback"
	"github.com/MaSch0212/games/server/internal/games"
	"github.com/MaSch0212/games/server/internal/leaderboard"
	"github.com/MaSch0212/games/server/internal/scores"
	"github.com/MaSch0212/games/server/internal/stats"
)

const (
	sessionCookie = "games_session"
	flowCookie    = "games_flow"
	maxBody       = 2 << 20 // progress with every endless level of a device fits
	maxActivity   = 1 << 16 // play time: as many days and games as stats.Record takes at once fit
)

// Service serves sign-in, the account and the synced progress.
type Service struct {
	db        *sql.DB
	secure    bool
	providers map[string]*provider
	enabled   []string
	dev       bool

	// play time comes without a session: each address may send a device's 40 days for some devices at once, and
	// enough for hundreds of players behind it after that
	activityLimit *limiter

	// Feedback posts what players report as GitHub issues; nil: there is no feedback. Set before Routes (feedback.go).
	Feedback                      *feedback.Client
	feedbackLimit, feedbackPerDay *limiter

	// the admins' statistics as last made (adminStats)
	statsMu   sync.Mutex
	stats     *stats.Report
	statsTill time.Time
}

// New sets the service up. With no provider configured only GET /api/auth/providers exists, and it lists none.
func New(d *sql.DB, c Config) *Service {
	return newService(d, c, defaultEndpoints(c.MicrosoftTenant), &http.Client{Timeout: 15 * time.Second})
}

func newService(d *sql.DB, c Config, ends map[string]endpoints, client *http.Client) *Service {
	return &Service{db: d, secure: strings.HasPrefix(c.PublicURL, "https://"), providers: newProviders(c, ends, client), enabled: c.Enabled(), dev: c.Dev, activityLimit: newLimiter(2000, 5),
		feedbackLimit: newLimiter(5, 5.0/3600), feedbackPerDay: newLimiter(50, 50.0/86400)}
}

// Enabled lists the configured providers.
func (s *Service) Enabled() []string { return s.enabled }

// Routes adds the endpoints to mux.
func (s *Service) Routes(mux *http.ServeMux) {
	mux.HandleFunc("GET /api/auth/providers", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-cache")
		writeJSON(w, http.StatusOK, map[string][]string{"providers": s.enabled})
	})
	// time played comes from every device, signed in or not (internal/stats)
	mux.HandleFunc("POST /api/activity", s.activity)
	s.feedbackRoutes(mux)
	if len(s.enabled) == 0 {
		return
	}
	if s.dev {
		mux.HandleFunc("GET /api/auth/dev/login", s.devLogin)
	}
	mux.HandleFunc("GET /api/auth/{provider}/login", s.login)
	mux.HandleFunc("GET /api/auth/{provider}/callback", s.callback)
	mux.HandleFunc("POST /api/auth/{provider}/callback", s.callback) // Apple posts the answer
	mux.HandleFunc("GET /api/account", s.signedIn(s.account))
	mux.HandleFunc("POST /api/account/logout", s.logout)
	mux.HandleFunc("POST /api/account/unlink", s.signedIn(s.unlink))
	mux.HandleFunc("POST /api/account/delete", s.signedIn(s.delete))
	mux.HandleFunc("POST /api/account/username", s.signedIn(s.username))
	mux.HandleFunc("GET /api/leaderboard", s.leaderboard)
	// Crates, the first game, has its addresses right below /api, every other game below /api/<game>; the results of any
	// level are below /api/<game> for all of them
	for _, g := range games.All {
		base := "/api/" + g.ID
		mux.HandleFunc("GET "+base+"/levels/{id}/results", s.levelResults(g))
		if g.ID == games.Crates.ID {
			base = "/api"
		}
		mux.HandleFunc("GET "+base+"/daily/{date}/results", s.dailyResults(g))
		mux.HandleFunc("GET "+base+"/daily/{date}/players", s.dailyPlayers(g))
		mux.HandleFunc("GET "+base+"/progress", s.signedIn(s.getProgress(g)))
		mux.HandleFunc("POST "+base+"/progress", s.signedIn(s.syncProgress(g)))
	}
	mux.HandleFunc("POST /api/scores", s.signedIn(s.submitScore))
	mux.HandleFunc("GET /api/scores", s.signedIn(s.myScores))
	mux.HandleFunc("GET /api/levels/mine", s.signedIn(s.getLevels))
	mux.HandleFunc("POST /api/levels/mine", s.signedIn(s.syncLevels))
	mux.HandleFunc("POST /api/levels/publish", s.signedIn(s.publishLevel))
	mux.HandleFunc("GET /api/bubbles/levels/mine", s.signedIn(getOwnLevels(s, community.MineBubbles)))
	mux.HandleFunc("POST /api/bubbles/levels/mine", s.signedIn(syncOwnLevels(s, community.SyncBubbles)))
	mux.HandleFunc("POST /api/bubbles/levels/publish", s.signedIn(publishOwnLevel(s, community.PublishBubbles)))
	mux.HandleFunc("GET /api/hive/levels/mine", s.signedIn(getOwnLevels(s, community.MineHive)))
	mux.HandleFunc("POST /api/hive/levels/mine", s.signedIn(syncOwnLevels(s, community.SyncHive)))
	mux.HandleFunc("POST /api/hive/levels/publish", s.signedIn(publishOwnLevel(s, community.PublishHive)))
	mux.HandleFunc("GET /api/jewels/levels/mine", s.signedIn(getOwnLevels(s, community.MineJewels)))
	mux.HandleFunc("POST /api/jewels/levels/mine", s.signedIn(syncOwnLevels(s, community.SyncJewels)))
	mux.HandleFunc("POST /api/jewels/levels/publish", s.signedIn(publishOwnLevel(s, community.PublishJewels)))
	mux.HandleFunc("GET /api/escape/levels/mine", s.signedIn(getOwnLevels(s, community.MineEscape)))
	mux.HandleFunc("POST /api/escape/levels/mine", s.signedIn(syncOwnLevels(s, community.SyncEscape)))
	mux.HandleFunc("POST /api/escape/levels/publish", s.signedIn(publishOwnLevel(s, community.PublishEscape)))
	mux.HandleFunc("GET /api/marbles/levels/mine", s.signedIn(getOwnLevels(s, community.MineMarbles)))
	mux.HandleFunc("POST /api/marbles/levels/mine", s.signedIn(syncOwnLevels(s, community.SyncMarbles)))
	mux.HandleFunc("POST /api/marbles/levels/publish", s.signedIn(publishOwnLevel(s, community.PublishMarbles)))
	mux.HandleFunc("GET /api/account/games", s.signedIn(s.getMyGames))
	mux.HandleFunc("POST /api/account/games", s.signedIn(s.syncMyGames))
	mux.HandleFunc("GET /api/achievements", s.signedIn(s.getAchievements))
	mux.HandleFunc("POST /api/achievements", s.signedIn(s.syncAchievements))
	mux.HandleFunc("GET /api/achievements/stats", s.achievementStats)
	mux.HandleFunc("GET /api/achievements/players", s.achievementPlayers())
	mux.HandleFunc("GET /api/account/stats", s.signedIn(s.myStats))
	mux.HandleFunc("GET /api/admin/stats", s.admin(s.adminStats))
}

func writeJSON(w http.ResponseWriter, status int, body any) {
	raw, _ := json.Marshal(body)
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	w.Write(raw)
}

func writeError(w http.ResponseWriter, status int, message string) {
	writeJSON(w, status, map[string]string{"error": message})
}

func (s *Service) setCookie(w http.ResponseWriter, name, value, path string, age time.Duration, crossSite bool) {
	c := &http.Cookie{Name: name, Value: value, Path: path, HttpOnly: true, Secure: s.secure, SameSite: http.SameSiteLaxMode, MaxAge: int(age.Seconds())}
	if age <= 0 {
		c.MaxAge = -1
	}
	// Apple's answer comes as a post from its own site, which a Lax cookie does not go along with
	if crossSite && s.secure {
		c.SameSite = http.SameSiteNoneMode
	}
	http.SetCookie(w, c)
}

func cookie(r *http.Request, name string) string {
	c, err := r.Cookie(name)
	if err != nil {
		return ""
	}
	return c.Value
}

func (s *Service) currentUser(w http.ResponseWriter, r *http.Request) (int64, error) {
	token := cookie(r, sessionCookie)
	user, renewed, err := accounts.Session(r.Context(), s.db, token)
	if errors.Is(err, accounts.ErrNoSession) && token != "" {
		s.setCookie(w, sessionCookie, "", "/api", 0, false)
	}
	if err == nil && renewed {
		s.setCookie(w, sessionCookie, token, "/api", accounts.SessionLife, false)
	}
	return user, err
}

type userHandler func(w http.ResponseWriter, r *http.Request, user int64)

// signedIn answers 401 without a session. Changes must come as JSON: browsers ask before another site may send that.
func (s *Service) signedIn(next userHandler) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		if r.Method != http.MethodGet && !isJSON(r) {
			writeError(w, http.StatusUnsupportedMediaType, "send application/json")
			return
		}
		user, err := s.currentUser(w, r)
		if errors.Is(err, accounts.ErrNoSession) {
			writeError(w, http.StatusUnauthorized, "not signed in")
			return
		}
		if err != nil {
			log.Printf("session: %v", err)
			writeError(w, http.StatusInternalServerError, "could not read the session")
			return
		}
		next(w, r, user)
	}
}

// admin lets only admins (users.admin) through: 401 without a session, 403 for everyone else.
func (s *Service) admin(next userHandler) http.HandlerFunc {
	return s.signedIn(func(w http.ResponseWriter, r *http.Request, user int64) {
		ok, err := accounts.IsAdmin(r.Context(), s.db, user)
		if err != nil {
			log.Printf("admin: %v", err)
			writeError(w, http.StatusInternalServerError, "could not read the account")
			return
		}
		if !ok {
			writeError(w, http.StatusForbidden, "admins only")
			return
		}
		next(w, r, user)
	})
}

func isJSON(r *http.Request) bool {
	kind, _, _ := mime.ParseMediaType(r.Header.Get("Content-Type"))
	return kind == "application/json"
}

func decode(w http.ResponseWriter, r *http.Request, v any) bool { return decodeUpTo(w, r, v, maxBody) }

func decodeUpTo(w http.ResponseWriter, r *http.Request, v any, limit int64) bool {
	err := json.NewDecoder(http.MaxBytesReader(w, r.Body, limit)).Decode(v)
	var tooLarge *http.MaxBytesError
	switch {
	case errors.As(err, &tooLarge):
		writeError(w, http.StatusRequestEntityTooLarge, "too large")
	case err != nil:
		writeError(w, http.StatusBadRequest, "invalid request")
	default:
		return true
	}
	return false
}

// safeReturn keeps a sign-in on this site: only a path is taken.
func safeReturn(v string) string {
	if !strings.HasPrefix(v, "/") || strings.HasPrefix(v, "//") || len(v) > 512 || strings.ContainsAny(v, "\\") {
		return "/"
	}
	for _, c := range v {
		if c < 0x20 || c == 0x7f {
			return "/"
		}
	}
	return v
}

// withResult adds ?signin=<result> for the app to show.
func withResult(path, result string) string {
	u, err := url.Parse(path)
	if err != nil {
		return "/?signin=" + result
	}
	q := u.Query()
	q.Set("signin", result)
	u.RawQuery = q.Encode()
	return u.String()
}

func (s *Service) login(w http.ResponseWriter, r *http.Request) {
	p := s.providers[r.PathValue("provider")]
	if p == nil {
		writeError(w, http.StatusNotFound, "unknown provider")
		return
	}
	w.Header().Set("Cache-Control", "no-store")
	back := safeReturn(r.URL.Query().Get("return"))
	var link int64
	if r.URL.Query().Get("link") == "1" {
		user, err := s.currentUser(w, r)
		if err != nil {
			http.Redirect(w, r, withResult(back, "failed"), http.StatusFound)
			return
		}
		link = user
	}
	browser := cookie(r, flowCookie)
	if len(browser) < 32 {
		browser = accounts.Token()
	}
	f := accounts.Flow{State: accounts.Token(), Provider: p.name, Nonce: accounts.Token(), Verifier: accounts.Token() + accounts.Token(),
		ReturnTo: back, LinkUser: link}
	if err := accounts.StartFlow(r.Context(), s.db, browser, f); err != nil {
		log.Printf("sign-in %s: %v", p.name, err)
		http.Redirect(w, r, withResult(back, "failed"), http.StatusFound)
		return
	}
	s.setCookie(w, flowCookie, browser, "/api/auth/", 10*time.Minute, true)
	http.Redirect(w, r, p.authURL(f), http.StatusFound)
}

func (s *Service) callback(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	r.Body = http.MaxBytesReader(w, r.Body, 64<<10)
	if err := r.ParseForm(); err != nil {
		http.Redirect(w, r, withResult("/", "failed"), http.StatusSeeOther)
		return
	}
	name := r.PathValue("provider")
	p := s.providers[name]
	f, err := accounts.TakeFlow(r.Context(), s.db, r.Form.Get("state"), cookie(r, flowCookie))
	if p == nil || err != nil || f.Provider != name {
		if err != nil && !errors.Is(err, accounts.ErrNoFlow) {
			log.Printf("sign-in %s: %v", name, err)
		}
		http.Redirect(w, r, withResult("/", "failed"), http.StatusSeeOther)
		return
	}
	if e := r.Form.Get("error"); e != "" {
		result := "failed"
		if e == "access_denied" || e == "user_cancelled_authorize" {
			result = "cancelled"
		}
		http.Redirect(w, r, withResult(f.ReturnTo, result), http.StatusSeeOther)
		return
	}
	id, err := p.identity(r.Context(), r.Form.Get("code"), f, r.Form)
	if err != nil {
		log.Printf("sign-in %s: %v", name, err)
		http.Redirect(w, r, withResult(f.ReturnTo, "failed"), http.StatusSeeOther)
		return
	}
	user, err := accounts.SignIn(r.Context(), s.db, id, f.LinkUser)
	if err == nil && f.LinkUser == 0 {
		var token string
		if token, err = accounts.NewSession(r.Context(), s.db, user); err == nil {
			if old := cookie(r, sessionCookie); old != "" {
				accounts.EndSession(r.Context(), s.db, old)
			}
			s.setCookie(w, sessionCookie, token, "/api", accounts.SessionLife, false)
		}
	}
	if err != nil {
		log.Printf("sign-in %s: %v", name, err)
		http.Redirect(w, r, withResult(f.ReturnTo, "failed"), http.StatusSeeOther)
		return
	}
	http.Redirect(w, r, withResult(f.ReturnTo, "ok"), http.StatusSeeOther)
}

func (s *Service) account(w http.ResponseWriter, r *http.Request, user int64) {
	a, err := accounts.Get(r.Context(), s.db, user)
	if err != nil {
		log.Printf("account: %v", err)
		writeError(w, http.StatusInternalServerError, "could not read the account")
		return
	}
	writeJSON(w, http.StatusOK, a)
}

// username sets the name shown in the leaderboard, removes it (empty), or remembers that the player wants none (skip).
func (s *Service) username(w http.ResponseWriter, r *http.Request, user int64) {
	var body struct {
		Username string `json:"username"`
		Skip     bool   `json:"skip"`
	}
	if !decode(w, r, &body) {
		return
	}
	p, err := accounts.SetUsername(r.Context(), s.db, user, body.Username, body.Skip)
	switch {
	case errors.Is(err, accounts.ErrUsernameInvalid):
		writeError(w, http.StatusBadRequest, err.Error())
	case errors.Is(err, accounts.ErrUsernameTaken):
		writeError(w, http.StatusConflict, err.Error())
	case err != nil:
		log.Printf("username: %v", err)
		writeError(w, http.StatusInternalServerError, "could not store the username")
	default:
		writeJSON(w, http.StatusOK, p)
	}
}

// leaderboard is open to everyone; a signed-in player's own entry is marked.
func (s *Service) leaderboard(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	user, err := s.currentUser(w, r)
	if err != nil && !errors.Is(err, accounts.ErrNoSession) {
		log.Printf("session: %v", err)
	}
	boards, err := leaderboard.Compute(r.Context(), s.db, user)
	if err != nil {
		log.Printf("leaderboard: %v", err)
		writeError(w, http.StatusInternalServerError, "could not read the leaderboard")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"boards": boards})
}

// dailyResults lists how the players with a username solved a daily challenge.
func (s *Service) dailyResults(g games.Game) http.HandlerFunc {
	return s.results("no such daily challenge", func(r *http.Request, user int64) (any, error) {
		date := r.PathValue("date")
		if _, ok := daily.ParseDate(date); !ok {
			return nil, sql.ErrNoRows
		}
		return leaderboard.Daily(r.Context(), s.db, g, date, user, time.Now())
	})
}

// dailyPlayers lists who solved a daily challenge and whose days in a row wait for it.
func (s *Service) dailyPlayers(g games.Game) http.HandlerFunc {
	return s.results("no such daily challenge", func(r *http.Request, user int64) (any, error) {
		date := r.PathValue("date")
		if _, ok := daily.ParseDate(date); !ok {
			return nil, sql.ErrNoRows
		}
		return leaderboard.Players(r.Context(), s.db, g, date, user, time.Now())
	})
}

// levelResults lists how the players with a username solved one of a game's own levels.
func (s *Service) levelResults(g games.Game) http.HandlerFunc {
	return s.results("no such level", func(r *http.Request, user int64) (any, error) {
		return leaderboard.Results(r.Context(), s.db, g, r.PathValue("id"), user, time.Now())
	})
}

// results answers with what read finds for the asking player (0: not signed in); missing is the answer to sql.ErrNoRows.
func (s *Service) results(missing string, read func(r *http.Request, user int64) (any, error)) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		user, err := s.currentUser(w, r)
		if err != nil && !errors.Is(err, accounts.ErrNoSession) {
			log.Printf("session: %v", err)
		}
		results, err := read(r, user)
		if errors.Is(err, sql.ErrNoRows) {
			writeError(w, http.StatusNotFound, missing)
			return
		}
		if err != nil {
			log.Printf("results: %v", err)
			writeError(w, http.StatusInternalServerError, "could not read the results")
			return
		}
		writeJSON(w, http.StatusOK, results)
	}
}

func (s *Service) logout(w http.ResponseWriter, r *http.Request) {
	if !isJSON(r) {
		writeError(w, http.StatusUnsupportedMediaType, "send application/json")
		return
	}
	if token := cookie(r, sessionCookie); token != "" {
		if err := accounts.EndSession(r.Context(), s.db, token); err != nil {
			log.Printf("logout: %v", err)
		}
	}
	s.setCookie(w, sessionCookie, "", "/api", 0, false)
	w.WriteHeader(http.StatusNoContent)
}

func (s *Service) unlink(w http.ResponseWriter, r *http.Request, user int64) {
	var body struct {
		Provider string `json:"provider"`
	}
	if !decode(w, r, &body) {
		return
	}
	switch err := accounts.Unlink(r.Context(), s.db, user, body.Provider); {
	case errors.Is(err, accounts.ErrNotLinked):
		writeError(w, http.StatusNotFound, err.Error())
	case errors.Is(err, accounts.ErrLastIdentity):
		writeError(w, http.StatusConflict, err.Error())
	case err != nil:
		log.Printf("unlink: %v", err)
		writeError(w, http.StatusInternalServerError, "could not remove the sign-in account")
	default:
		w.WriteHeader(http.StatusNoContent)
	}
}

func (s *Service) delete(w http.ResponseWriter, r *http.Request, user int64) {
	if err := accounts.Delete(r.Context(), s.db, user); err != nil {
		log.Printf("delete account: %v", err)
		writeError(w, http.StatusInternalServerError, "could not delete the account")
		return
	}
	s.setCookie(w, sessionCookie, "", "/api", 0, false)
	w.WriteHeader(http.StatusNoContent)
}

func (s *Service) getProgress(g games.Game) func(w http.ResponseWriter, r *http.Request, user int64) {
	return func(w http.ResponseWriter, r *http.Request, user int64) {
		p, err := accounts.LoadGame(r.Context(), s.db, user, g)
		if err != nil {
			log.Printf("progress: %v", err)
			writeError(w, http.StatusInternalServerError, "could not read the progress")
			return
		}
		writeJSON(w, http.StatusOK, p)
	}
}

// syncProgress merges a device's progress in a game into the account's and answers with the result.
func (s *Service) syncProgress(g games.Game) func(w http.ResponseWriter, r *http.Request, user int64) {
	return func(w http.ResponseWriter, r *http.Request, user int64) {
		var p accounts.Progress
		if !decode(w, r, &p) {
			return
		}
		merged, err := accounts.MergeGame(r.Context(), s.db, user, g, p)
		if errors.Is(err, accounts.ErrTooMuch) {
			writeError(w, http.StatusRequestEntityTooLarge, err.Error())
			return
		}
		if err != nil {
			log.Printf("progress: %v", err)
			writeError(w, http.StatusInternalServerError, "could not store the progress")
			return
		}
		writeJSON(w, http.StatusOK, merged)
	}
}

// myScores lists the player's own results of the score-based modes, every day.
func (s *Service) myScores(w http.ResponseWriter, r *http.Request, user int64) {
	days, err := scores.Mine(r.Context(), s.db, user)
	if err != nil {
		log.Printf("scores: %v", err)
		writeError(w, http.StatusInternalServerError, "could not read the scores")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"scores": days})
}

// submitScore keeps a day's result of a score-based mode (scores.Modes), unless a larger one is stored.
func (s *Service) submitScore(w http.ResponseWriter, r *http.Request, user int64) {
	var body struct {
		Game  string `json:"game"`
		Mode  string `json:"mode"`
		Day   string `json:"day"`
		Value int64  `json:"value"`
	}
	if !decode(w, r, &body) {
		return
	}
	err := scores.Submit(r.Context(), s.db, user, body.Game, body.Mode, body.Day, body.Value)
	switch {
	case errors.Is(err, scores.ErrInvalid):
		writeError(w, http.StatusBadRequest, err.Error())
	case err != nil:
		log.Printf("scores: %v", err)
		writeError(w, http.StatusInternalServerError, "could not store the score")
	default:
		w.WriteHeader(http.StatusNoContent)
	}
}

// Each game with an editor has its own levels at its own address: /api/levels/... for Crates,
// /api/<game>/levels/... for the others. The handlers are alike; the community package checks and stores the levels of each.

func (s *Service) getLevels(w http.ResponseWriter, r *http.Request, user int64) {
	getOwnLevels(s, community.Mine)(w, r, user)
}

func (s *Service) syncLevels(w http.ResponseWriter, r *http.Request, user int64) {
	syncOwnLevels(s, community.Sync)(w, r, user)
}

func (s *Service) publishLevel(w http.ResponseWriter, r *http.Request, user int64) {
	publishOwnLevel(s, community.Publish)(w, r, user)
}

// getOwnLevels answers with the player's own levels of a game.
func getOwnLevels[L any](s *Service, mine func(context.Context, *sql.DB, int64) ([]L, error)) func(http.ResponseWriter, *http.Request, int64) {
	return func(w http.ResponseWriter, r *http.Request, user int64) {
		all, err := mine(r.Context(), s.db, user)
		if err != nil {
			log.Printf("levels: %v", err)
			writeError(w, http.StatusInternalServerError, "could not read the levels")
			return
		}
		writeJSON(w, http.StatusOK, map[string]any{"levels": all})
	}
}

// syncOwnLevels takes in a device's own levels of a game and answers with all of the player's.
func syncOwnLevels[L any](s *Service, sync func(context.Context, *sql.DB, int64, []L) ([]L, error)) func(http.ResponseWriter, *http.Request, int64) {
	return func(w http.ResponseWriter, r *http.Request, user int64) {
		var body struct {
			Levels []L `json:"levels"`
		}
		if !decode(w, r, &body) {
			return
		}
		all, err := sync(r.Context(), s.db, user, body.Levels)
		if errors.Is(err, community.ErrTooMany) {
			writeError(w, http.StatusRequestEntityTooLarge, err.Error())
			return
		}
		if err != nil {
			log.Printf("levels: %v", err)
			writeError(w, http.StatusInternalServerError, "could not store the levels")
			return
		}
		writeJSON(w, http.StatusOK, map[string]any{"levels": all})
	}
}

// publishOwnLevel shares one of the player's levels of a game with everyone, for good.
func publishOwnLevel[L any](s *Service, publish func(context.Context, *sql.DB, int64, L) (L, error)) func(http.ResponseWriter, *http.Request, int64) {
	return func(w http.ResponseWriter, r *http.Request, user int64) {
		var l L
		if !decode(w, r, &l) {
			return
		}
		published, err := publish(r.Context(), s.db, user, l)
		switch {
		case errors.Is(err, community.ErrInvalid), errors.Is(err, community.ErrUnchecked):
			writeError(w, http.StatusBadRequest, err.Error())
		case errors.Is(err, community.ErrNotYours), errors.Is(err, community.ErrPublished):
			writeError(w, http.StatusConflict, err.Error())
		case errors.Is(err, community.ErrTooMany):
			writeError(w, http.StatusRequestEntityTooLarge, err.Error())
		case err != nil:
			log.Printf("publish: %v", err)
			writeError(w, http.StatusInternalServerError, "could not publish the level")
		default:
			writeJSON(w, http.StatusOK, published)
		}
	}
}

func (s *Service) getMyGames(w http.ResponseWriter, r *http.Request, user int64) {
	m, err := accounts.LoadMyGames(r.Context(), s.db, user)
	if err != nil {
		log.Printf("my games: %v", err)
		writeError(w, http.StatusInternalServerError, "could not read the games")
		return
	}
	writeJSON(w, http.StatusOK, m)
}

// syncMyGames takes in a device's favorite and hidden games and answers with what counts now.
func (s *Service) syncMyGames(w http.ResponseWriter, r *http.Request, user int64) {
	var body accounts.MyGames
	if !decode(w, r, &body) {
		return
	}
	m, err := accounts.SyncMyGames(r.Context(), s.db, user, body)
	if errors.Is(err, accounts.ErrMyGamesInvalid) {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}
	if err != nil {
		log.Printf("my games: %v", err)
		writeError(w, http.StatusInternalServerError, "could not store the games")
		return
	}
	writeJSON(w, http.StatusOK, m)
}

func (s *Service) getAchievements(w http.ResponseWriter, r *http.Request, user int64) {
	st, err := achievements.Load(r.Context(), s.db, user)
	if err != nil {
		log.Printf("achievements: %v", err)
		writeError(w, http.StatusInternalServerError, "could not read the achievements")
		return
	}
	writeJSON(w, http.StatusOK, st)
}

// syncAchievements merges a device's achievements and counters into the account's and answers with the result.
func (s *Service) syncAchievements(w http.ResponseWriter, r *http.Request, user int64) {
	var body achievements.Sync
	if !decode(w, r, &body) {
		return
	}
	st, err := achievements.Merge(r.Context(), s.db, user, body)
	if errors.Is(err, achievements.ErrTooMuch) {
		writeError(w, http.StatusRequestEntityTooLarge, err.Error())
		return
	}
	if err != nil {
		log.Printf("achievements: %v", err)
		writeError(w, http.StatusInternalServerError, "could not store the achievements")
		return
	}
	writeJSON(w, http.StatusOK, st)
}

// achievementPlayers lists the players with a username by how many achievements they earned; open to everyone.
func (s *Service) achievementPlayers() http.HandlerFunc {
	return s.results("no such list", func(r *http.Request, user int64) (any, error) {
		return achievements.Players(r.Context(), s.db, user)
	})
}

// achievementStats tells everyone how many players hold each achievement; nothing about who.
func (s *Service) achievementStats(w http.ResponseWriter, r *http.Request) {
	st, err := achievements.Count(r.Context(), s.db)
	if err != nil {
		log.Printf("achievement stats: %v", err)
		writeError(w, http.StatusInternalServerError, "could not count the achievements")
		return
	}
	w.Header().Set("Cache-Control", "no-cache")
	writeJSON(w, http.StatusOK, st)
}

// activity records a device's time played (stats.Record). Signed in, the time counts for the account too.
func (s *Service) activity(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	if !isJSON(r) {
		writeError(w, http.StatusUnsupportedMediaType, "send application/json")
		return
	}
	var body struct {
		Device  string        `json:"device"`
		Entries []stats.Entry `json:"entries"`
	}
	if !decodeUpTo(w, r, &body, maxActivity) {
		return
	}
	if len(body.Entries) > stats.MaxEntries {
		writeError(w, http.StatusBadRequest, "invalid play time")
		return
	}
	// (refused time waits on the device and comes with the next send)
	if !s.activityLimit.take(clientAddr(r), float64(max(1, len(body.Entries))), time.Now()) {
		writeError(w, http.StatusTooManyRequests, "too much at once")
		return
	}
	var user int64
	if len(s.enabled) > 0 {
		user, _ = s.currentUser(w, r) // without a session the time is the device's alone
	}
	err := stats.Record(r.Context(), s.db, body.Device, user, body.Entries, time.Now())
	if errors.Is(err, stats.ErrInvalid) {
		writeError(w, http.StatusBadRequest, "invalid play time")
		return
	}
	if err != nil {
		log.Printf("activity: %v", err)
		writeError(w, http.StatusInternalServerError, "could not keep the play time")
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// myStats: the player's own numbers. ?today= is the player's date (their time zone); without it, the server's (UTC).
func (s *Service) myStats(w http.ResponseWriter, r *http.Request, user int64) {
	today := r.URL.Query().Get("today")
	if !stats.ValidDay(today) {
		today = time.Now().UTC().Format(time.DateOnly)
	}
	m, err := stats.MyStats(r.Context(), s.db, user, today)
	if err != nil {
		log.Printf("my stats: %v", err)
		writeError(w, http.StatusInternalServerError, "could not read the statistics")
		return
	}
	writeJSON(w, http.StatusOK, m)
}

// adminStats: every player's numbers. With much play time counting them takes seconds, during which nothing else reads
// the database, so a report is given out again for ten times as long as it took to make (a quick one is made anew).
func (s *Service) adminStats(w http.ResponseWriter, r *http.Request, user int64) {
	report, err := s.report(r.Context())
	if err != nil {
		log.Printf("admin stats: %v", err)
		writeError(w, http.StatusInternalServerError, "could not make the statistics")
		return
	}
	writeJSON(w, http.StatusOK, report)
}

func (s *Service) report(ctx context.Context) (*stats.Report, error) {
	s.statsMu.Lock()
	defer s.statsMu.Unlock()
	start := time.Now()
	if s.stats != nil && start.Before(s.statsTill) {
		return s.stats, nil
	}
	made, err := stats.Make(ctx, s.db, start)
	if err != nil {
		return nil, err
	}
	end := time.Now()
	s.stats, s.statsTill = &made, end.Add(10*end.Sub(start))
	return s.stats, nil
}

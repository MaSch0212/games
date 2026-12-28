package auth

import (
	"context"
	"log"
	"net/http"
	"time"

	"github.com/MaSch0212/games/server/internal/accounts"
	"github.com/MaSch0212/games/server/internal/feedback"
)

const maxFeedback = 256 << 10

// feedbackRoutes: whether there is feedback is always told; the rest is only there with a GitHub App.
func (s *Service) feedbackRoutes(mux *http.ServeMux) {
	mux.HandleFunc("GET /api/feedback", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-cache")
		writeJSON(w, http.StatusOK, map[string]bool{"enabled": s.Feedback != nil})
	})
	if s.Feedback == nil {
		return
	}
	mux.HandleFunc("POST /api/feedback", s.sendFeedback)
	mux.HandleFunc("GET /api/feedback/states", s.feedbackStates)
	if len(s.enabled) > 0 {
		mux.HandleFunc("GET /api/feedback/mine", s.signedIn(s.myFeedback))
	}
}

// sendFeedback opens a public issue with a player's report, signed in or not. The answer says which issue, and whether
// the account keeps it ("kept"; otherwise the app does).
func (s *Service) sendFeedback(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	if !isJSON(r) {
		writeError(w, http.StatusUnsupportedMediaType, "send application/json")
		return
	}
	var report feedback.Report
	if !decodeUpTo(w, r, &report, maxFeedback) {
		return
	}
	if report.Clean() != nil {
		writeError(w, http.StatusBadRequest, "invalid feedback")
		return
	}
	var user int64
	if len(s.enabled) > 0 {
		if id, err := s.currentUser(w, r); err == nil {
			p, err := accounts.GetProfile(r.Context(), s.db, id)
			if err != nil {
				log.Printf("feedback: %v", err)
				writeError(w, http.StatusInternalServerError, "could not read the account")
				return
			}
			user, report.Username = id, p.Username
		}
	}
	now, from := time.Now(), clientAddr(r)
	if !s.feedbackLimit.take(from, 1, now) {
		writeError(w, http.StatusTooManyRequests, "too much feedback at once")
		return
	}
	if !s.feedbackPerDay.take("", 1, now) {
		s.feedbackLimit.take(from, -1, now)
		log.Printf("feedback: no more today, too much was sent")
		writeError(w, http.StatusTooManyRequests, "too much feedback today")
		return
	}
	// a player who leaves meanwhile has still sent it
	ctx, cancel := context.WithTimeout(context.WithoutCancel(r.Context()), 40*time.Second)
	defer cancel()
	made, err := s.Feedback.Post(ctx, report)
	if err != nil {
		s.feedbackLimit.take(from, -1, now) // nothing came of it: it does not count
		s.feedbackPerDay.take("", -1, now)
		log.Printf("feedback: %v", err)
		writeError(w, http.StatusBadGateway, "could not reach GitHub")
		return
	}
	kept := false
	if user != 0 {
		if _, err := s.Feedback.Keep(ctx, s.db, user, report, made); err != nil {
			log.Printf("feedback: issue %d is not kept with the account: %v", made.Number, err)
		} else {
			kept = true
		}
	}
	writeJSON(w, http.StatusCreated, map[string]any{"number": made.Number, "url": made.URL, "kept": kept})
}

// myFeedback lists what the player sent while signed in.
func (s *Service) myFeedback(w http.ResponseWriter, r *http.Request, user int64) {
	all, err := s.Feedback.Mine(r.Context(), s.db, user)
	if err != nil {
		log.Printf("my feedback: %v", err)
		writeError(w, http.StatusInternalServerError, "could not read the feedback")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"sent": all})
}

// feedbackStates tells of every issue that came from the app whether it is open, by its number (they are public).
func (s *Service) feedbackStates(w http.ResponseWriter, r *http.Request) {
	ctx, cancel := context.WithTimeout(context.WithoutCancel(r.Context()), 40*time.Second)
	defer cancel()
	states, err := s.Feedback.States(ctx)
	if err != nil {
		log.Printf("feedback states: %v", err)
	}
	w.Header().Set("Cache-Control", "no-cache")
	writeJSON(w, http.StatusOK, map[string]any{"states": states})
}

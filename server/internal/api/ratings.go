package api

import (
	"crypto/sha256"
	"crypto/subtle"
	"database/sql"
	"encoding/csv"
	"encoding/json"
	"errors"
	"log"
	"mime"
	"net/http"
	"strconv"
	"strings"

	"github.com/MaSch0212/games/server/internal/ratings"
)

const maxBody = 4 << 10

func submitRating(d *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// a JSON content type makes browsers ask before letting another site post here
		if kind, _, _ := mime.ParseMediaType(r.Header.Get("Content-Type")); kind != "application/json" {
			writeError(w, http.StatusUnsupportedMediaType, "send application/json")
			return
		}
		var s ratings.Submission
		dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, maxBody))
		dec.DisallowUnknownFields()
		if err := dec.Decode(&s); err != nil {
			var tooLarge *http.MaxBytesError
			if errors.As(err, &tooLarge) {
				writeError(w, http.StatusRequestEntityTooLarge, "too large")
				return
			}
			writeError(w, http.StatusBadRequest, "invalid rating")
			return
		}
		switch err := ratings.Add(r.Context(), d, s); {
		case errors.Is(err, ratings.ErrInvalid):
			writeError(w, http.StatusBadRequest, err.Error())
		case errors.Is(err, ratings.ErrUnknownLevel):
			writeError(w, http.StatusNotFound, err.Error())
		case err != nil:
			log.Printf("rating: %v", err)
			writeError(w, http.StatusInternalServerError, "could not store the rating")
		default:
			w.WriteHeader(http.StatusNoContent)
		}
	}
}

// exportRatings is the owner's download. Without a token it does not exist.
func exportRatings(d *sql.DB, token string) http.HandlerFunc {
	want := sha256.Sum256([]byte("Bearer " + token))
	return func(w http.ResponseWriter, r *http.Request) {
		if token == "" {
			writeError(w, http.StatusNotFound, "not found")
			return
		}
		got := sha256.Sum256([]byte(r.Header.Get("Authorization")))
		if subtle.ConstantTimeCompare(got[:], want[:]) != 1 {
			writeError(w, http.StatusUnauthorized, "wrong token")
			return
		}
		all, err := ratings.List(r.Context(), d)
		if err != nil {
			log.Printf("export: %v", err)
			writeError(w, http.StatusInternalServerError, "could not read the ratings")
			return
		}
		w.Header().Set("Cache-Control", "no-store")
		if r.URL.Query().Get("format") != "csv" {
			writeJSON(w, http.StatusOK, all)
			return
		}
		w.Header().Set("Content-Type", "text/csv; charset=utf-8")
		w.Header().Set("Content-Disposition", `attachment; filename="ratings.csv"`)
		out := csv.NewWriter(w)
		out.Write([]string{"id", "level", "collection", "number", "name", "stars", "appVersion", "createdAt", "layoutHash", "rows"})
		for _, x := range all {
			out.Write([]string{strconv.FormatInt(x.ID, 10), x.Level, x.Collection, strconv.Itoa(x.Number), x.Name,
				strconv.Itoa(x.Stars), x.AppVersion, x.CreatedAt, x.LayoutHash, "|" + strings.Join(x.Rows, "|") + "|"})
		}
		out.Flush()
	}
}

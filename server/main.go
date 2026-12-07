// The games server: imports the embedded levels into SQLite and serves the API and the web app.
package main

import (
	"context"
	"errors"
	"flag"
	"log"
	"net"
	"net/http"
	"os"
	"os/signal"
	"path/filepath"
	"syscall"
	"time"

	"github.com/MaSch0212/games/server/internal/api"
	"github.com/MaSch0212/games/server/internal/catalog"
	"github.com/MaSch0212/games/server/internal/db"
)

func env(name, fallback string) string {
	if v := os.Getenv(name); v != "" {
		return v
	}
	return fallback
}

func main() {
	healthcheck := flag.Bool("healthcheck", false, "ask the running server for its health and exit")
	flag.Parse()
	port := env("PORT", "8080")
	if *healthcheck {
		client := http.Client{Timeout: 3 * time.Second}
		res, err := client.Get("http://127.0.0.1:" + port + "/api/health")
		if err != nil || res.StatusCode != http.StatusOK {
			os.Exit(1)
		}
		return
	}
	if err := run(port); err != nil {
		log.Fatal(err)
	}
}

func run(port string) error {
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	database, err := db.Open(filepath.Join(env("DATA_DIR", "/data"), "games.db"))
	if err != nil {
		return err
	}
	defer database.Close()
	if err := catalog.Import(ctx, database, catalog.Embedded); err != nil {
		return err
	}
	doc, body, err := catalog.Load(ctx, database)
	if err != nil {
		return err
	}

	server := &http.Server{
		Addr:              net.JoinHostPort("", port),
		Handler:           api.New(database, doc, body, os.DirFS(env("WEB_DIR", "web"))),
		ReadHeaderTimeout: 10 * time.Second,
		ReadTimeout:       30 * time.Second,
		WriteTimeout:      60 * time.Second,
		IdleTimeout:       120 * time.Second,
	}
	go func() {
		<-ctx.Done()
		shutdown, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		defer cancel()
		server.Shutdown(shutdown)
	}()
	log.Printf("serving on :%s, %d campaign levels, catalog %.12s", port, len(doc.Campaign), doc.Version)
	if err := server.ListenAndServe(); !errors.Is(err, http.ErrServerClosed) {
		return err
	}
	return nil
}

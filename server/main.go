// The games server: imports the embedded levels into SQLite and serves the API and the web app.
package main

import (
	"cmp"
	"context"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"log"
	"net"
	"net/http"
	"os"
	"os/signal"
	"path/filepath"
	"strings"
	"syscall"
	"time"

	"github.com/MaSch0212/games/server/internal/accounts"
	"github.com/MaSch0212/games/server/internal/api"
	"github.com/MaSch0212/games/server/internal/auth"
	"github.com/MaSch0212/games/server/internal/catalog"
	"github.com/MaSch0212/games/server/internal/daily"
	"github.com/MaSch0212/games/server/internal/db"
	"github.com/MaSch0212/games/server/internal/devseed"
	"github.com/MaSch0212/games/server/internal/feedback"
	"github.com/MaSch0212/games/server/internal/versions"
)

// version is the app's version (package.json), set by the Docker build: -ldflags "-X main.version=1.7.0". Empty in a
// build without it; with -dev it is read from ../package.json.
var version string

func env(name, fallback string) string {
	if v := os.Getenv(name); v != "" {
		return v
	}
	return fallback
}

func main() {
	healthcheck := flag.Bool("healthcheck", false, "ask the running server for its health and exit")
	dev := flag.Bool("dev", false, "local development from server/: database in ../.data, web app from ../dist")
	grant := flag.String("admin", "", "make the player with this username an admin (the statistics page) and exit")
	revoke := flag.String("revoke-admin", "", "take the admin rights of the player with this username and exit")
	flag.Parse()
	port := env("PORT", "8080")
	dataDir, webDir := "/data", "web"
	if *dev {
		dataDir, webDir = "../.data", "../dist"
	}
	dataDir, webDir = env("DATA_DIR", dataDir), env("WEB_DIR", webDir)
	if *healthcheck {
		client := http.Client{Timeout: 3 * time.Second}
		res, err := client.Get("http://127.0.0.1:" + port + "/api/health")
		if err != nil || res.StatusCode != http.StatusOK {
			os.Exit(1)
		}
		return
	}
	if *grant != "" || *revoke != "" {
		if err := setAdmin(filepath.Join(dataDir, "games.db"), *grant, *revoke); err != nil {
			log.Fatal(err)
		}
		return
	}
	if err := run(port, dataDir, webDir, *dev); err != nil {
		log.Fatal(err)
	}
}

func run(port, dataDir, webDir string, dev bool) error {
	signIn, err := auth.FromEnv(os.Getenv)
	if err != nil {
		return err
	}
	signIn.Dev = dev // a test sign-in, with no provider to set up
	reports, err := feedback.FromEnv(os.Getenv)
	if err != nil {
		return err
	}
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	database, err := db.Open(filepath.Join(dataDir, "games.db"))
	if err != nil {
		return err
	}
	defer database.Close()
	if version == "" && dev {
		version = devVersion("../package.json")
	}
	versions.Current = version
	if err := versions.Record(ctx, database, version, time.Now()); err != nil {
		return err
	}
	if err := catalog.Import(ctx, database, catalog.Embedded); err != nil {
		return err
	}
	doc, body, err := catalog.Load(ctx, database)
	if err != nil {
		return err
	}
	if dev {
		// test players with progress and scores, so the leaderboards have something to show
		if n, err := devseed.Seed(ctx, database); err != nil {
			return err
		} else if n > 0 {
			log.Printf("dev: added %d test players to the leaderboards", n)
		}
	}
	go daily.Run(ctx, database)         // generates the daily challenges ahead, in the background
	go daily.RunHolidays(ctx, database) // and the holiday levels, a month ahead
	go daily.RunBubbles(ctx, database)  // Bubbles' challenges and holiday levels
	go daily.RunHive(ctx, database)     // Hive's
	go daily.RunJewels(ctx, database)   // Jewels'
	go daily.RunEscape(ctx, database)   // Escape's
	go daily.RunMarbles(ctx, database)  // Marbles'
	accounts := auth.New(database, signIn)
	if names := accounts.Enabled(); len(names) > 0 {
		log.Printf("sign-in with %s at %s", strings.Join(names, ", "), cmp.Or(signIn.PublicURL, "this address (test sign-in)"))
	} else {
		log.Printf("sign-in off: no provider configured")
	}
	accounts.Feedback = reports
	if reports != nil {
		go func() { // GitHub may be out of reach just now: players find out when they send something, the log says it here
			if err := reports.Check(ctx); err != nil {
				log.Printf("feedback: the GitHub App cannot post to %s: %v", reports.Repo, err)
			} else {
				log.Printf("feedback goes to github.com/%s", reports.Repo)
			}
		}()
	} else {
		log.Printf("feedback off: no GitHub App configured")
	}

	server := &http.Server{
		Addr:              net.JoinHostPort("", port),
		Handler:           api.New(database, doc, body, os.DirFS(webDir), os.Getenv("ADMIN_TOKEN"), accounts),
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
	log.Printf("serving version %s on :%s, %d campaign levels, catalog %.12s", cmp.Or(version, "(none)"), port, len(doc.Campaign), doc.Version)
	if err := server.ListenAndServe(); !errors.Is(err, http.ErrServerClosed) {
		return err
	}
	return nil
}

// setAdmin gives or takes a player's admin rights, in the database the server uses (it may be running meanwhile).
func setAdmin(path, grant, revoke string) error {
	database, err := db.Open(path)
	if err != nil {
		return err
	}
	defer database.Close()
	for name, admin := range map[string]bool{grant: true, revoke: false} {
		if name == "" {
			continue
		}
		if err := accounts.SetAdmin(context.Background(), database, name, admin); err != nil {
			return fmt.Errorf("%s: %w", name, err)
		}
		log.Printf("%s is an admin now: %t", name, admin)
	}
	return nil
}

// devVersion reads the version from package.json, for a local server without one built in ("" if it cannot).
func devVersion(path string) string {
	b, err := os.ReadFile(path)
	if err != nil {
		return ""
	}
	var pkg struct{ Version string }
	if json.Unmarshal(b, &pkg) != nil {
		return ""
	}
	return pkg.Version
}

# Games

A collection of small browser games, built as one [SolidJS](https://www.solidjs.com) app with Vite.

## Games

| Game | Folder |
|------|--------|
| Crates | `web/src/crates/` |
| Bubbles | `web/src/bubbles/` |
| Hive | `web/src/hive/` |
| Jewels | `web/src/jewels/` |
| Escape | `web/src/escape/` |
| Marbles | `web/src/marbles/` |

Crates had another name before, a trademark that is not ours to use. The old name is kept only where it leads to the
new one: the redirect from its former addresses (`FormerAddress` in `web/src/App.tsx`), the move of the data saved on
the device (`web/src/shared/renamed.ts`), the server's migration `0017_crates.sql` (with the released migrations before
it, which never change) and the achievement ids an app from before the rename still sends (`achievements.go`).

## Running locally

Node and pnpm as pinned in `mise.toml` (`mise install`).

```powershell
pnpm install
pnpm server     # the Go server on :8080, database in .data/, serves dist/ if built
pnpm dev        # http://localhost:5173, passes /api to the server
pnpm check      # typecheck, tests, level checks, Go tests, build
```

Testing mode: open the app with `?test` (e.g. `http://localhost:5173/crates?test`) to open every campaign level and get
unlimited tips on every level; `?test=0` or "Switch off" on the Crates page ends it. It is remembered on the device and
works only on `localhost` or the dev server, never on the public site.

The local server (`-dev`, as `pnpm server` starts it) also offers a test sign-in, "Test sign-in (dev)", without any
provider: it asks for a name, and every name is a player of its own, so several can be signed in at once in different
browsers (`/api/auth/dev/login?as=<name>` skips the question; the main test player, `as=`, is an admin). It also fills the
database with about 20 test players with usernames, progress in the Crates campaign, daily challenges and holiday
levels, and Bubbles Zen and Rush scores, so the leaderboards have something to show (`server/internal/devseed`; each
start only adds what is missing, such as the results of new daily challenges). It also adds, once, daily and holiday
levels of Hive's first make (two weeks of challenges, last Halloween, in December this year's Advent calendar), which
the server then moves to Hive's Legacy levels as a released one does. Neither exists without `-dev`.

## Hosting

The Docker image `masch0212/games` (amd64 and arm64) holds the app and the server. As a Compose file:

```yaml
services:
  games:
    image: masch0212/games:latest
    restart: unless-stopped
    ports:
      - "8080:8080"
    volumes:
      - games-data:/data # the SQLite database: levels, ratings and accounts
    environment:
      ADMIN_TOKEN: ${ADMIN_TOKEN} # a long random text; leave empty to switch the export off
      # Sign-in to sync progress (optional, see "Sign-in and synced progress"): set all variables of a provider, or none
      # PUBLIC_URL: https://games.example.com
      # GOOGLE_CLIENT_ID: ${GOOGLE_CLIENT_ID}
      # GOOGLE_CLIENT_SECRET: ${GOOGLE_CLIENT_SECRET}
      # MICROSOFT_CLIENT_ID: ${MICROSOFT_CLIENT_ID}
      # MICROSOFT_CLIENT_SECRET: ${MICROSOFT_CLIENT_SECRET}
      # APPLE_CLIENT_ID: com.example.games.web
      # APPLE_TEAM_ID: ABCDE12345
      # APPLE_KEY_ID: FGHIJ67890
      # APPLE_PRIVATE_KEY_FILE: /data/apple-signin.p8
      # GITHUB_CLIENT_ID: ${GITHUB_CLIENT_ID}
      # GITHUB_CLIENT_SECRET: ${GITHUB_CLIENT_SECRET}
      # Feedback as GitHub issues (optional, see "Feedback")
      # FEEDBACK_GITHUB_APP_ID: "123456"
      # FEEDBACK_GITHUB_PRIVATE_KEY_FILE: /data/feedback-app.pem
      # FEEDBACK_GITHUB_REPO: MaSch0212/games
volumes:
  games-data:
```

- Serve it at the root of a host name (not in a sub-folder), behind HTTPS (see below).
- A named volume or a folder of the NAS mounted to `/data` works as is: the container runs as `root`.
- Back up by stopping the container and copying `/data`. Update with `docker compose pull` and `docker compose up -d`.
- Before an update changes the database (a new migration), the server copies it next to itself first:
  `/data/games.db.v<schema>-<UTC time>.bak`. To undo an update, stop the container, put that file in place of
  `games.db` (removing `games.db-wal` and `games.db-shm`) and start the older image. The copies are not removed
  automatically; delete old ones when they are no longer needed.
- `latest` is the newest release, `X.Y.Z` a particular one, `edge` the current state of `main`.

The levels are embedded in the server from `server/internal/catalog/data/` and imported at every start. Besides
`ADMIN_TOKEN` and the sign-in and feedback settings below, the server reads `PORT` (8080), `DATA_DIR` (`/data`) and `WEB_DIR`
(`web`, the built app).

### Ratings

After solving a level, players can give it one to five stars. The votes are anonymous: the server stores the level,
the layout that was played, the stars, the app version and the time. A vote given offline is sent later.

Set `ADMIN_TOKEN` to download them (without it the address does not exist). Add `?format=csv` for a spreadsheet:

```powershell
curl.exe -H "Authorization: Bearer $env:ADMIN_TOKEN" "https://games.example.com/api/admin/ratings?format=csv" -o ratings.csv
```

### Feedback

Players can report a bug or suggest a change in the app: at the bottom of the home page and in More of every game's overview
and play area. Each becomes an issue on GitHub, posted by a GitHub App of yours, so players need no account there and never leave the app.
**Without the app set up, players see nothing of it.**

1. On GitHub: **Settings** → **Developer settings** → **GitHub Apps** → **New GitHub App**. Any free name (issues come from
   `<name>[bot]`), any homepage address; untick **Webhook: Active**. Under *Repository permissions* set **Issues** to
   *Read and write*, nothing else. *Only on this account*. Create it.
2. The **App ID** on the app's page is `FEEDBACK_GITHUB_APP_ID`.
3. **Private keys** → **Generate a private key**: put the `.pem` file where the container can read it, e.g. into the
   `/data` volume, and set `FEEDBACK_GITHUB_PRIVATE_KEY_FILE` to its path. Keep it as secret as a password.
4. **Install App** → your account → *Only select repositories* → the one the issues go to. If it is not
   `MaSch0212/games`, set `FEEDBACK_GITHUB_REPO` (`owner/name`).

The key does not expire. The server gets itself a token with it whenever it needs one (GitHub's last an hour), and says in the
log at start whether that works. With only one of the two set, it stops at start and names the missing one.

- The issue holds what the player wrote, their username (or "Anonymous"), where they were, version, browser and screen, and from
  a play area the level and what was played as JSON. The dialog shows all of it, and that it is public, before it is sent. It gets the
  label `bug` or `enhancement`, and the game's (`crates`, `hive`, ...); GitHub makes those that are missing.
- What players write cannot mention anyone, link or format (`server/internal/feedback/report.go`). An address can send five an
  hour, all players together 50 a day; what is over that is refused, not kept.
- **Settings → Account** lists what a player sent and whether it is open, done or closed (asked of GitHub every ten minutes at most).
  With an account the list is kept there (table `feedback`), otherwise in the browser. Deleting the account deletes the list, not
  the issues.

In the app: `web/src/shared/feedback.ts` and `FeedbackDialog.tsx`; design: `docs/superpowers/specs/2026-12-28-feedback-design.md`.

### Sign-in and synced progress

Players can sign in with Google, Microsoft, Apple or GitHub to have their progress on all their devices. It is optional:
a card on the home page asks once (the answer is remembered), and the gear on the start page opens the settings, where players
(under Account) sign in, link further sign-ins, sign out or delete their account at any time. Progress made on a device before signing
in, or offline, is combined with the account's: per level the best result wins (Crates: the fewest moves, with and
without a tip apart; Bubbles: the highest score), a badge is kept once earned. Each game syncs on its own
(`docs/game-frame.md`).
Endless levels stay on the device that generated them.

**Without any provider set up, sign-in is off and players see nothing of it.** A provider shows up as soon as all of its
variables are set; one with only some of them set stops the server at start with a message naming what is missing.
`PUBLIC_URL` is needed as soon as one provider is set up: the address players open, without a path or a trailing slash.

Every provider needs the address it sends players back to. It is always

```
<PUBLIC_URL>/api/auth/<provider>/callback      e.g. https://games.example.com/api/auth/google/callback
```

with `google`, `microsoft`, `apple` or `github`, and it must match exactly (`https`, host name, no trailing slash). Only
basic sign-in permissions are asked for: no provider needs a review, and the app never gets access to mail, files,
repositories or anything else. Keep the secrets out of the Compose file, e.g. in an `.env` file next to it.

What the server stores per player: the provider and its id for the account, the name and email address the provider
gives (shown in the settings, so the player knows which account it is), the sessions (only a hash of each) and the best
result per campaign level and daily challenge (with and without a tip, and whether a challenge was solved on its
day), the levels built in the editor (with the name the player chose to
show with a shared one), their favorite and hidden games, the username they chose for the leaderboard and the achievements they earned (with the
counters behind them, per device). Ratings stay anonymous; nothing links them to an account. Deleting the account in the settings
removes all of it, shared levels included.

#### Time played and the statistics

Every device sends how long it played each game per day (`POST /api/activity`, table `play_time`): only while the app is
in front and the player did something in the last three minutes (`web/src/shared/playtime.ts`), with a random id the
app chose for the device and the day in the player's time zone, nothing else about the device. It works without
sign-in: everyone who plays counts. While signed in, the device's time (its earlier time too) counts for the account,
and the settings show the player their own statistics (`GET /api/account/stats`): all games together with the time per
game, or one game, picked at the top (`/settings#statistics-<id>`): time, days played, days in a row, the last 14 days
and the levels (signed in only). For that the answer has `streak`, `bestStreak` and `recent` per game too; an app talking
to a server without them leaves those cards out. Signed out, it is what the device itself played in the last 40 days
(`web/src/stats/mine.ts` answers in the same shape). Deleting the account keeps
the time, without the link to the account. Time that was an account's never goes to
another one that signs in on the same device; a day both played the same game there is the first one's.

Admins see the statistics of all players at `/admin/stats` (the settings link there): players per day, week and
month, how many come back (day 1, 7 and 30, and weekly cohorts), the hours played per game, day, month and day of the
week, how long a player plays on a day, and per game the campaign funnel, the daily challenges, tips, ratings and own
levels, plus achievements, sign-in providers and versions (`server/internal/stats`). A "player" there is a device;
accounts are counted apart. `GET /api/admin/stats` answers 401 without a session and 403 to anyone but an admin.

An admin is a player with `admin = 1` in the `users` table. Nothing in the app sets it; the player needs an account
with a username, then, on the server (the server can keep running):

```sh
docker compose exec games /app/games-server -admin "<username>"         # or -revoke-admin "<username>"
```

Locally, the test sign-in (`/api/auth/dev/login`) is an admin, and `-dev` adds the play time of the test players and
of devices that never signed in.

#### Leaderboard

With sign-in set up, the trophy on the start page opens the leaderboard (`/leaderboard`, open to everyone): one board
over all games and one per game, chosen with the game picker (`web/src/shared/ui/GamePicker.tsx`); a game with several
boards has a second button beside it for the board. After signing in, a card on the home page asks once for a username (3 to 20 letters, digits,
spaces, dots, dashes or underscores, unique regardless of case); "No username" is remembered, and the settings can set,
change or remove it at any time. Only players with a username and something solved appear, under that name alone: the
names and email addresses of the sign-in accounts are never shown to anyone else. The page (`web/src/leaderboard/`) starts
with the player's own place and how far it is to the next one, which the server names (`me.next` on each board of
`GET /api/leaderboard`), also below the 100 it lists. Who is not on it yet can sign in or choose a username right there.

Crates counts the campaign and holiday levels: 12 points per difficulty step for solving a level (half when it was only
solved with a tip), 6 per star and 12 for each badge (Flawless and Optimal). Bubbles counts the same way at a third of
that (4, 2 and 4): it is the casual game. Daily challenges earn half, also when solved later, so players who join later
can catch up. The overall score adds up the games' scores; the score-based modes (Bubbles Zen and Rush) have boards of
their own and do not count there. A new game adds its own scoring in `server/internal/leaderboard`.

#### Achievements

The medal on the start page opens the achievements (`/achievements`): an overview over all games (with a shelf of the
games, what is almost reached, and the players with the most) and a view per game, chosen on the shelf or with the game
picker, with bronze, silver and gold tiers. They work without an account, on the device. With sign-in set up, they are synced
like the progress and each tier shows the share of players who hold it: of the signed-in players who played that game
(solved one of its levels or earned one of its achievements). Which achievements somebody holds is never sent. Players with
a username are listed under **Top collectors** by how many achievements and medals they have, and nothing else
(`GET /api/achievements/players`); the achievements add nothing to the leaderboard's points.

- The app decides when one is earned and the server keeps it (it trusts the app, as with the progress). A tier is
  never taken away, and goals are fixed numbers ("700 levels", never "every level"), so new levels never make an earned
  achievement harder.
- Most of Crates' come from the saved progress, so players get what they already did at once (one toast for all of
  it); the rest are counted from then on (undos, teleports, wins in a row, ...). Those counters are kept per device on
  the server (`achievement_counters`) and the app adds the devices up.
- A new game registers a `Source` with `achievements.register` (`web/src/achievements/store.ts`, Crates' is
  `web/src/crates/achievements.ts`) with ids `<game>.<name>`; never change an id once shipped. The server counts a game's
  players by that prefix and, for Crates, by its progress (`server/internal/achievements`).
- An achievement that is added, taken away or gets another medal is changed in `server/internal/achievements/current.json`
  too: Top collectors counts only what stands there (`web/src/achievements/current.test.ts` checks it).
- In testing mode the achievements are kept apart, start empty (a button copies the real ones) and are never synced; the page
  offers to start over and to show a toast, to try the unlock animation.

#### Google

1. Open the [Google Cloud Console](https://console.cloud.google.com/), create a project (e.g. "Games") and go to
   **Google Auth Platform** (in older menus: APIs & Services → OAuth consent screen).
2. **Get started** / **Branding**: app name, a support email and a developer contact. **Audience**: *External*.
3. **Data access**: nothing to add. The app asks only for `openid`, `email` and `profile`, which Google lets any app use
   without verification.
4. **Audience**: press **Publish app** so the status reads *In production*. In *Testing* only the test users listed there
   (at most 100) can sign in.
5. **Clients** → **Create client** → type *Web application*. Under **Authorized redirect URIs** add
   `https://games.example.com/api/auth/google/callback`. Leave *Authorized JavaScript origins* empty.
6. Copy the **Client ID** to `GOOGLE_CLIENT_ID` and the **Client secret** to `GOOGLE_CLIENT_SECRET`. Google may show the
   secret only once: if it is lost, add a new secret to the client.

#### Microsoft

Works for personal Microsoft accounts (Outlook, Xbox, …) and for work or school accounts.

1. Open the [Microsoft Entra admin center](https://entra.microsoft.com/) → **App registrations** (under *Entra ID*, in
   older menus *Identity → Applications*) → **New registration**. If your Microsoft account has no directory yet, Microsoft asks you to
   create one (free).
2. Name: e.g. "Games". **Supported account types**: *Accounts in any organizational directory and personal Microsoft
   accounts*.
3. **Redirect URI**: platform *Web*, `https://games.example.com/api/auth/microsoft/callback`. Register.
4. Copy the **Application (client) ID** from the overview to `MICROSOFT_CLIENT_ID`.
5. **Certificates & secrets** → **New client secret**. Copy the **Value** (not the *Secret ID*) to
   `MICROSOFT_CLIENT_SECRET`. A secret lasts at most 24 months: note the expiry date and replace it before then, or
   Microsoft sign-in stops working.
6. **API permissions**: *Microsoft Graph* → delegated `openid`, `email` and `profile` are all the app needs. The
   `User.Read` permission that is added by default is not used and can be removed. No admin consent is needed.
7. Optional: `MICROSOFT_TENANT` limits who can sign in: `consumers` for personal accounts only, `organizations` for work
   and school accounts only, or a directory (tenant) id for one organization. It must fit the supported account types of
   step 2. Default: `common` (everyone).

Players see the app as *unverified* when it signs them in. That does not stop personal accounts; some organizations do
not let their members agree to unverified apps. Verifying the publisher (**Branding & properties**) needs a Microsoft
Partner Network account.

#### Apple

Needs a membership in the [Apple Developer Program](https://developer.apple.com/programs/) (paid, yearly) and HTTPS
on a real host name: Apple does not accept `localhost` or plain `http`. In
[Certificates, Identifiers & Profiles](https://developer.apple.com/account/resources/):

1. **Identifiers** → **+** → *App IDs* → *App*. Description e.g. "Games", Bundle ID e.g. `com.example.games`. Under
   *Capabilities* tick **Sign In with Apple**. Register.
2. **Identifiers** → **+** → *Services IDs*. Description e.g. "Games web", identifier e.g. `com.example.games.web`: this
   is `APPLE_CLIENT_ID`. Register, open it again, tick **Sign In with Apple** → **Configure**: *Primary App ID* from
   step 1, *Domains and Subdomains* `games.example.com`, *Return URLs*
   `https://games.example.com/api/auth/apple/callback`. Save.
3. **Keys** → **+**. Name e.g. "Games sign-in", tick **Sign In with Apple** → **Configure** → the App ID from step 1.
   Register and **download the `.p8` file: Apple offers it only once.** The **Key ID** shown is `APPLE_KEY_ID`.
4. Your **Team ID** is at the top right of the developer account (or under *Membership details*): `APPLE_TEAM_ID`.
5. Put the `.p8` file where the container can read it, e.g. into the `/data` volume, and set `APPLE_PRIVATE_KEY_FILE` to
   its path (`/data/apple-signin.p8`). The server makes Apple's short-lived client secret from it at every sign-in, so
   nothing expires. Keep a copy of the file somewhere safe.

The app asks Apple for the player's name and email address. Players can hide their address behind an Apple relay
address; the app sends no mail, so nothing needs to be set up for that.

#### GitHub

1. On GitHub: **Settings** → **Developer settings** → **OAuth Apps** → **New OAuth App** (an *OAuth App*, not a
   *GitHub App*). For an organization: the organization's settings → Developer settings → OAuth Apps.
2. Application name e.g. "Games", Homepage URL `https://games.example.com`, **Authorization callback URL**
   `https://games.example.com/api/auth/github/callback`. Leave *Enable Device Flow* off. Register.
3. Copy the **Client ID** to `GITHUB_CLIENT_ID`, then **Generate a new client secret** and copy it to
   `GITHUB_CLIENT_SECRET` (shown only once).

The app asks for no scopes: it only reads the player's public profile (id, login, name). An OAuth App takes one callback
URL, so make a second app for trying sign-in locally.

#### Trying it locally

Google, Microsoft and GitHub also accept `http://localhost` callbacks. Register
`http://localhost:5173/api/auth/<provider>/callback` (for GitHub in a second app), then start the server with
`PUBLIC_URL=http://localhost:5173` and the provider's variables, and the app with `pnpm dev`.

### Installing and offline play

The app can be put on the home screen (iOS: Share, then "Add to Home Screen") and then plays without a network. It
keeps the app and all levels on the device, looks for new levels when it starts or comes back to the front, and downloads a
new app version in the background: the overview then offers "Reload", and otherwise the next start uses it.

**This needs HTTPS.** Browsers run service workers only on HTTPS or `localhost`; over plain `http://nas:8080` the
game plays but cannot be used offline. Put a reverse proxy with a certificate (or Tailscale) in front of the server, and have
it pass the player's address in `X-Forwarded-For`: the limits on play time and feedback sent (`server/internal/auth/limit.go`) go by
it, and without it all players share one.

The icons in `web/public/` are drawn by `node tools/make-icons.mjs`.

## A game's help

Every game explains itself in the same viewer (`web/src/shared/HelpBook.tsx`, styles in `help-book.css` beside it): topics, each
with cards (a scene that plays, a line or numbered steps), in one or two groups with a choice between them. Opened by the player
(Help in a level, How to play on the overview) it has its contents: on a phone the whole screen, first the list of
topics and then one card at a time, with a way back to the list; on a tablet or desktop a dialog with the list at the
left and the card beside it. The reader lays itself out by its own size (container queries): the scene above the
words or beside them, a card's steps one at a time in a box or as a list in which the ones read stay. Opened by the
game (a first level, something new in a level) it shows only those cards, counted in the header, without list or
choice, and with Skip in the corner until the last card (skipped cards count as seen and are in Help). A level
outside the campaign (not one of the player's own) that brings three new things or more asks first whether to learn
them in the campaign (`shared/MuchNew.tsx`: "To the campaign" or "Play anyway"; each game counts what is new in its
own words). Next, the arrow keys and a swipe go through a card's steps, then the topic's cards, then the next topic. A game
only says what its help holds: `crates/game/TutorialDialog.tsx`, `bubbles/game/HelpDialog.tsx`,
`hive/game/HelpDialog.tsx` with `help-topics.tsx`, `jewels/game/HelpDialog.tsx`, `escape/game/HelpDialog.tsx`, `marbles/game/HelpDialog.tsx`. (The editors' few tips are cards of their
own: `shared/edit/HowTo.tsx`.)

The words are for someone who has never played such a game: short everyday sentences, one thought each, the same word for
the same thing everywhere, and only what the scene beside them shows at that moment. What is good to know but not needed
stands in small print under them. Where a rule says that something does not work, the scene shows it (a red cross in Crates, Jewels, Escape and Marbles,
the red rim in Hive).

## What's new and the release notes

After an update, a dialog shows what is new (`web/src/shared/WhatsNew.tsx`): the announcements of `NEWS` in
`web/src/shared/news.ts` that this browser has not seen, one card each, newest first, with Back and Next
when several have added up. Only the big things go there, such as a new game or mode; every change is in the release
notes, which the changesets make (`.changeset/README.md`) and which the home page links to on GitHub, next to the
code. A first visit marks every announcement as seen, so a new player is not shown news; a browser that already has
the app's data (its progress, the first start's sound setup) gets all it has not seen. The dialog shows only on the
home page and the games' overviews, after the sound setup and the beta notice.
To announce something, add an entry at the top of `NEWS` with an id that is never used again and `after` set to the
version in `package.json` now (`news.test.tsx` checks both languages). An announcement can be for some players only
(`when`: those it is not for never get it, e.g. Hive's news of its levels made anew is only for browsers that have
played Hive) and can offer a choice, a checkbox that is done when the dialog closes with it ticked (`option`: there,
to see Hive's tutorials again, `forgetSeen` in `hive/state/save.ts`, which every device of the account follows).
One can also wait (`waits`: neither shown nor seen for now, as feedback's while the server takes none).
One for everybody can have a line that only some players see (`note` with its own `when`, set off in blue: "Zen has moved").

An announcement's date is the day its release came out on the server it is played on. The Docker build puts the version
of `package.json` into the server (`-X main.version=…`); at each start the server records a version it has not run
before with the moment it first started, in UTC (`server/internal/versions`, table `app_versions`), and
`GET /api/versions` lists them with the version it runs now. An announcement written at version `after` came out with
the first version after it: the card shows that version's first start as a date in the player's time zone
(`web/src/shared/versions.ts`). Until it has started there (or offline) the card has no date. The release notes button
shows the version the server runs (offline: the app's own), so a player whose host is behind can see it and ask them
to update. `go run . -dev` takes the version from `package.json`.

## The home page

`web/src/home/`: at most one message (`Messages.tsx`), then Carry on (the game played last; on phones up to three) beside
today's challenges (how many are solved, and what to play next), then the games, favorites first: tiles on tablets and
desktops, app icons on phones. A tile opens the game, its lower line today's challenge. The games can be narrowed to
those still open today and, from nine games on, searched by name. A message is a card, never a dialog: how signing in
went, choose a username, sign in, a new version is ready, install the app (iPhone and iPad), in this order. Closing one
shows the next that is due. One that comes up while the page is open waits for the next visit, so nothing moves under a
finger. Closed questions stay closed; a new version put off is offered again when the app is next opened.

What is offered where is worked out apart from the page (`pick.ts`). Each game answers on its own: the page waits at most
two seconds for them, and from then on the order of the games and what it offers stay until it is opened again. "Played
last" is kept on the device only (`web/src/shared/last-played.ts`) and counts opening a level or a run, not a game's own
page or its editor.

**Favorites and hidden games.** Edit on the home page (`/#edit`) gives every game a star and an eye. A hidden game is
left out of the home page and of today's count; it keeps its progress and stays in the leaderboard, the achievements and
the statistics, where it comes last in the picker and on the shelf. The two lists are kept on the device
(`web/src/shared/my-games.ts`) and, signed in, with the account: `GET` and `POST /api/account/games`, one row per account
(table `my_games`). They are not merged as progress is: the later edit wins as a whole, and the lists of one account never
go into another's.

## Adding a game

A game with levels follows the frame Crates, Bubbles, Hive, Jewels, Escape and Marbles share (campaign, Challenges tab with daily and holiday levels
made by the server, synced progress, daily results, a leaderboard): `docs/game-frame.md` says what that takes.

1. Add the pages under `web/src/<name>/` and their routes in `web/src/App.tsx`.
2. Add an entry to `web/public/games.json`:
   ```json
   { "id": "name", "title": "Name", "description": "One line.", "short": "A few words.", "i18n": { "de": { "description": "Eine Zeile.", "short": "Ein paar Worte." } }, "path": "/name", "icon": "gamepad-2" }
   ```
   (`description` and `short` are shown nowhere at the moment.) It also brings two pictures, each drawn for its size (the icon is never a cut or shrunk cover), without text:
   - `"picture": "/game-icons/<name>.svg"`: its icon, for phones. One object that stands for the game, large on a plain ground in
     a colour no other game has, to be known at 42 px. An SVG drawn by hand, 256 × 256 and under 6 KB, without text, filters or fonts,
     square (the app rounds the corners). To look like the others: light from the upper left, a dark edge of 10 units, the object
     on 70 to 78 % of the square, ids that start with the game's.
   - `"cover": "/covers/<name>.webp"` and `"coverLight": "/covers/<name>-light.webp"` for the light look: 1200 × 675 (16:9),
     about 30 to 60 KB, to be known at 170 px. One moment of the game with two to four large things, on the ground of its icon (pale in
     the light one), calm in the upper left, where the Beta ribbon lies. What's new and the cards of the modes show them too.

   The covers are drawn with the games' own art by a script each, on what `scripts/cover-kit.cjs` gives them all (the ground, dark
   edges, sparkles). With `pnpm dev` running, for `crates`, `bubbles`, `hive`, `jewels`, `escape` and `marbles`:
   ```
   node scripts/<name>-cover.cjs web/public/covers/<name>.webp
   node scripts/<name>-cover.cjs web/public/covers/<name>-light.webp light
   ```
   They need Playwright with a Chromium, which is not a dependency of this project: `NODE_PATH=<folder>` finds a Playwright installed
   elsewhere, `CHROMIUM=<path>` picks a browser, `DEV_URL=<url>` another address of the dev server.

   `"beta": true` puts a Beta ribbon on the picture, for a game still in the works (the icons on phones have none).
3. Add `web/src/<name>/home.ts`, what the home page shows of it: the next level, how many are done, today's challenge and
   its streak. Made with `gameHome` (`web/src/home/game.ts`) from the game's own stores, found by the game's id. Each is
   loaded on its own: without the file, or when it fails, the game's tile or icon still leads to its page. The colour of
   the game's line icon beside the others' is `--ui-game-<id>` in `web/src/styles/tokens.css`.
4. Count its time played: the id in `GAMES` (`web/src/shared/playtime.ts`, which also makes it count for Carry on), its
   name `game.<id>` in `web/src/stats/mine.ts` and its entry in `server/internal/games`. The leaderboard's and the
   achievements' views show it once it has a board and achievements (`docs/game-frame.md`).
5. Announce it in What's new (above).

## Crates

Clicking Crates opens the overview (`/crates`) with four tabs:

- **Levels**: the next level to play on top, below it all levels as one grid in play order. A level can be played once the level before it is completed (or when it was completed itself), so levels added in the middle of the campaign never lock levels a player already reached. Each level shows its difficulty (Easy to Master) when you play it.
- **Challenges**: one level a day, the same for everyone (see "Daily challenges" below), and the holidays' levels (see
  "Holidays"). A card on Levels leads to today's.
- **Endless**: randomly generated levels in your browser (a web worker, `endless-worker.js`), newest first, loaded lazily so the list can grow long, with all generated levels kept for replaying. "New level" makes one of a difficulty within the range on the bar, as **Options** say: the sizes, and the features, either a random mix of those that may come ("Surprise me") or nothing but the ones picked ("Only my pick"). The same goes for "New level" after a win. The page and its Options are shared by the three games (`web/src/shared/hub/Endless.tsx`, `OptionsDialog.tsx`; a game fills them in `web/src/<game>/ui/endless.tsx`). Levels are stored in `localStorage` (the newest 1500 are kept); each one is solvable by construction and verified before you get it.
- **Workshop**: the player's own levels and the levels other players shared (see "Level editor" below).

The game itself is `/crates/level/<number>`, `/crates/endless/<id>`, `/crates/mine/<id>` (an
own level), `/crates/shared/<id>` (a shared one), `/crates/daily/<YYYY-MM-DD>` (a daily challenge) or `/crates/holiday/<id>` (a holiday level). `/crates/lab/<id>`, the address of a level of the former AI lab,
leads to that level in the campaign.

### Daily challenges

One generated level per day, Hard or Expert, the same for everyone. A week runs Monday to Sunday and has a theme: the
special tiles every level of the week uses, 0 to 3 of them ("Classic" without any), none of them played in the 4 weeks
before; the longer a tile has waited, the likelier it is drawn, so each comes back within about 5 months (coloured boxes
and sticky targets never together: a sticky target is never coloured). Monday to Thursday are Hard, Friday to Sunday
Expert, and Sunday has the biggest room. The Challenges tab (Daily) shows today's level, the player's streak (days in a
row solved on the day) and who else solved it, and one week at a time as seven crates, which stand on their goals when solved, each marked as
solved on the day or later (the view all three games share: `web/src/shared/hub/Daily.tsx`). Arrows and a list of every week with levels (dates, theme, progress) pick the week, so every
earlier day stays playable; days to come are locked. The app corrects a device's wrong clock by the time the server's answers carry
(`web/src/shared/clock.ts`), so the server's own clock must be right (time sync on).

- **Which level a date gets** is `core/daily.js`: theme, difficulty, room size and seed follow from the date alone, and
  the generator runs with a fixed number of rooms instead of a time limit, so a date gives the same level on any
  machine and in any JavaScript engine.
- **The server makes them** (`server/internal/daily`): it runs `core/daily.js`, bundled with the holiday levels'
  `core/holidays.js` (see "Holidays") into `server/internal/daily/gen.js` by `node tools/build-daily.mjs`, with Node: the container image has it, and a server
  run without the image needs `node` on its PATH. In the background it keeps this week's and next week's levels ready
  (today's first), stores each once in the database and serves a day (`GET /api/daily`) once it has begun anywhere on
  Earth (UTC+14). One level takes from seconds to a few minutes of one CPU core (a rare combination of tiles gets up to
  100 attempts before a tile is dropped); a level that takes over 20 minutes is searched again in a medium room.
  Sunday's room is the largest size, with 5 boxes. After a change to `web/src/crates/core/`, run `node
  tools/build-daily.mjs` (`pnpm test:daily` checks the bundle is current); levels already stored never change.
- **On time**: "today" is the date on the player's device. A win on the challenge's own date marks it as on time (kept
  once earned, synced like a badge); a later win counts as late.
- **Results**: with sign-in set up, the game shows how the players with a username solved a challenge
  (`GET /api/daily/<date>/results`): moves, stars, badges, tip and on time or late, under the username alone.

### Level editor

`/crates/editor` (a new level) and `/crates/editor/<id>` (`web/src/crates/editor/`). Players draw with every tile
of the game (the panel shows them drawn by the game's renderer), undo, redo and save. The room has no size to set
(`tiles.ts` `draw`): it grows where one draws outside it, its walls come by themselves, and it shrinks when its edge
becomes wall; 24 × 20 at most. Everything round the board is the frame the editors share (`web/src/shared/edit/`). After every change
the level is checked in a web worker (`core/check.js`, `workers/check-worker.js`): whether it is complete, whether it
can be solved, its best solution and its difficulty, rated like the shipped levels. "Solution" plays the one
with the fewest moves step by step, so authors can see whether there is a shorter way than the one they meant.

- A level is saved on the device (`state/mine.ts`) and, when signed in, synced with the account: per level the newer
  edit wins, and a deletion travels to the other devices.
- Only a level with a solution can be shared. Unsolvable or incomplete ones can still be saved, and the author can play
  any complete one (`/crates/mine/<id>`) to try things out: without a known solution there are no stuck warnings and
  no tips, only a notice, and nothing is recorded. The game's back link leads to the editor.
- Sharing needs an account. A shared level is listed for everyone (`/api/levels/shared`, kept on the device for offline
  play) and can never be changed or deleted again; its author can still edit a copy. Progress and ratings on shared
  levels work as on campaign levels.
- A level the player has solved (campaign, endless or shared) opens in the editor as a copy: "Edit a copy" under
  More in the game. Such a copy, and every copy of it, is marked as copied for good (`copied`, synced with the account), and
  the editor never shows its best solution: watching it would give away the original's. Only a level started from an
  empty room shows it. Copies made before the mark existed get it when they are opened while they still have the
  layout of a campaign, endless or shared level.
- "Generate" runs the endless-mode generator (`core/endless-gen.js`, through `generateRaw` in `state/endless.ts`) with a
  range of difficulties and the size and features of Endless's options (`state/editor-gen.ts`, kept apart from
  Endless's own). The level replaces the board as one undoable step.

The server trusts the app's check (it has no solver); it only checks that a layout is plausible (known tiles, one
player, at most 32 × 32).

Besides pushing boxes onto targets, levels can use special tiles:

| Tile | Behaviour |
|------|-----------|
| Coloured boxes and targets | A box only counts on a target of its own colour |
| Holes | Push a box in to fill it. You can't cross an open hole |
| Ice | You and pushed boxes slide until something blocks the way |
| One-way gates | Can only be entered and left in the arrow's direction, by you and by boxes (pushed or pulled) |
| Plates and doors | A door is open while a box or you stand on the plate of the same colour; shutting, it lifts what stands in it |
| Teleporters | Ending a move on one sends you to its twin |
| Fences | You can cross them, boxes cannot |
| Sticky targets | A box pushed onto one is glued there for good |
| Lasers | You cannot step into a beam; boxes and shut doors block it, open doors let it through, deflectors bend it |
| Inverted doors | Open only while nothing holds their plates |
| All-plate doors | Open only while every plate of their colour is held |
| Paint | A box pushed onto a paint splash takes its colour |
| Keys and locks | Walk onto a key to pick it up; a lock opens for good when you walk into it carrying a key |
| Exit | With all boxes home, walk onto the exit to finish |
| Conveyor belts | Whatever ends a move on a belt, you or a box, is carried along until it leaves the belt; whatever waits on a belt moves on as soon as its way is free; standing on one, you cannot step back to where it comes from, and a box cannot be pushed onto one against its direction |
| Deflectors | Whatever enters a deflector, you, a box or a laser beam, is turned 90° and moves on, until something blocks the way |
| Box teleporters | A box pushed onto one appears on the other pad of the pair, unless a box stands there; you walk over them |
| Crumbling floor | Holds you once: when you step off it, it becomes a hole, which a box can fill |
| Latching switches | A plate with a padlock: once you or a box have stood on it, it stays pressed for good and keeps its doors as if the plate were held |
| Magnets | Pick one up to pull a box once: with Pull on (or Shift held, or P pressed), stepping away from a box drags it one cell after you |

Stuck detection: after every move the game checks whether the level can still be solved (a short search right away, which settles most positions, otherwise a longer one in a web worker, `workers/stuck-worker.js`) and warns with an "Undo to safe point" button. It only warns when the search has proven there is no solution. A plain web worker needs no HTTPS.

Stars: 3 for finishing within about 20% of the optimal number of moves, 2 within about 60%, otherwise 1.
A level solved with 3 stars and without using undo (restarting is allowed) also earns a gold "Flawless" badge, and one
solved that way in the best possible number of moves a blue "Optimal" badge, stacked on top of it: Optimal never comes
without Flawless, so a run at the best possible number of moves that used undo earns neither. Both badges are stored per
level and kept once earned, on the device and in the account.

Tips: the light-bulb button (or T) shows the way to the next move that changes something (a push, a teleport, picking up
a key, opening a lock, or the last walk to an exit): a dashed line for the walk, a solid arrow for that move. It comes
from the solution with the fewest moves from the current position (`core/hint.js`, found in `workers/hint-worker.js`)
and stays until the boxes, keys or holes change. Tips are meant for the hard levels: Easy and Medium levels have none,
the others allow one per attempt, plus one for every 40 moves of the best solution, at most four. A restart is a fresh
attempt: the tips come back and the tips taken before no longer count. A win after a tip is kept apart: it shows silver
stars and a light bulb instead of gold, never earns a badge, and is replaced by the first win without a tip.
Every level shows a difficulty (Easy to Master) computed by the classifier.

### Campaign

The first 325 levels are designed by hand, chapter by chapter: Basics, Colours, Ice, Arrows, Teleporters, Holes, Doors, Fences, Sticky targets, Lasers, Door tricks, Paint, Keys and locks, Exits, Conveyor belts, Deflectors, Box teleporters, Crumbling floor, Latching switches, Magnets (each starts with a few easy levels that teach the new tile and ends on Hard to Expert) and a Finale that combines them, up to Master, with the 126 levels of the former AI lab (`tools/levels/extra.json`, Easy to Master, made with the older tiles) mixed in. They live in `tools/levels/`, one JSON file per chapter; `tools/levels/DESIGN.md` describes the format and what a good level looks like. A new feature is only introduced once its predecessor's chapter (10 to 14 levels) is done. After them come 259 generated levels, Hard to Master in mixed order; newly added ones are spread between those already shipped. No two levels are the same puzzle: `tools/similar.mjs` finds levels that repeat another one, also rotated or mirrored, or only differ in a few cells.

### Level pipeline

The rules live in `web/src/crates/core/engine.js`. Solver, classifier and generator live next to it (plain JavaScript) because the browser uses them too (stuck detection and endless mode); the `tools/*.mjs` scripts use the same modules in Node.

| File | What it does |
|------|--------------|
| `web/src/crates/core/fast.js` | Search core. Searches push by push instead of step by step, never stores positions that are provably lost (boxes that cannot reach a target, frozen boxes), and keeps positions in typed arrays |
| `web/src/crates/core/solver.js` | Entry points: fewest moves, fewest pushes, or "can this still be solved?" |
| `web/src/crates/core/analyze.js` | Verifier (`solve`: the shortest solution, stored as `par` and shown to players as "best possible"; every solution is replayed in the engine) and the measurements for the classifier (`measure`) |
| `web/src/crates/core/classify.js` | Classifier: score 0-100 from how long the plan is (box sessions, pushes), how many detour pushes it needs (parking boxes, moving them out of the way), how far a greedy player gets, how easy it is to lose without noticing, and the mechanics used. Not from the size of the search space |
| `web/src/crates/core/generator.js` | Generator: carves a room, places tiles and boxes, explores every position the boxes can be pushed into and puts the targets where the solution is long and tricky. Solvable by construction |
| `web/src/crates/core/endless-gen.js` | Generates a level for a wanted size, difficulty and feature set (endless mode and `tools/generate.mjs`) |
| `tools/lab.mjs` | Workbench for hand-made levels: checks a level file and proposes target or start positions for a room |
| `tools/generate.mjs` | Writes generated, rated levels to `tools/out/` |
| `tools/build-levels.mjs` | Builds `server/internal/catalog/data/levels.json`: the hand-built levels in order with the extra levels mixed into the finale, then the generated ones in mixed order (new ones that are too similar to another level are left out) |
| `tools/similar.mjs` | Lists levels that are the same as or very similar to another one (rotated, mirrored, letters swapped, a few cells changed); with a file, checks those levels against the campaign |
| `tools/verify.mjs` | Re-checks every level in `levels.json`, and that no two are too similar |
| `tools/test/solver.test.mjs` | Compares the fast solver with a simple reference solver on the shipped levels and on thousands of random ones |
| `tools/test/generate.test.mjs` | Compares the generator's shortcuts (`proposeGoals`, `generateLevel`) with the straightforward versions |
| `tools/bench.mjs` | Benchmark: times solving, classifying, stuck checks and generating on a fixed workload and prints a fingerprint of the results, which a speed-up must leave unchanged |

```powershell
node tools/lab.mjs check tools/levels/03-ice.json --show --solution   # check hand-built levels
node tools/generate.mjs --seed 1 --count 50    # writes tools/out/gen-1.json (about a minute; run several seeds; --only fence,laser for just those features)
node tools/similar.mjs tools/out/wip.json     # new levels against the campaign: same or 80% similar fails
node tools/build-levels.mjs                    # rebuilds server/internal/catalog/data/levels.json
node tools/verify.mjs                          # sanity check
node tools/test/solver.test.mjs                # after touching engine.js or fast.js
node tools/bench.mjs                           # before and after a change meant to make the core faster
```

Difficulty weights and thresholds are in `web/src/crates/core/classify.js`; after changing them, rerun `build-levels`.

The core stays plain JavaScript on purpose: a port of `fast.js` to Go compiled to WebAssembly gave the same results but ran about 1.8x slower than the JavaScript (see the commit "Experiment: the search core in Go, compiled to WebAssembly").

## Holidays

On holidays the app dresses up, from the device's own date (`web/src/shared/holiday.ts`; the calendar, Easter
included, is `web/src/crates/core/holidays.js`, which the server uses for the holiday levels too):

| Holiday | Days | Board | Pages |
|---------|------|-------|-------|
| Christmas | 1-26 December | Santa hat (with a scarf 24-26 December), presents, snow and fairy lights on the walls | snow, snow on the cards |
| New Year | 27 December - 9 January | party hat and horn, confetti on the floor, fireworks on a win | fireworks, countdown to midnight |
| Carnival | a week before Weiberfastnacht - Shrove Tuesday | jester cap and red nose, confetti | falling confetti |
| Valentine's Day | 14 February | heart cheeks and boppers, petals, hearts on a win | rising hearts |
| April Fools' Day | 1 April | joke glasses, googly eyes on the crates | - |
| Easter | Palm Sunday - the Sunday after Easter | bunny ears, painted eggs, grass and flowers | grass with eggs, a bunny |
| Halloween | 20 October - 2 November | witch hat, pumpkins, cobwebs, bats on a win | moon and bats |

Only the looks change: a box keeps its colour, the glow and check mark of a box at home, and every tile stays as it
is. The board's holiday art is in `web/src/crates/game/holiday-paint.js` (Bubbles, Hive, Jewels and Escape: their `game/festive.js`, Escape's and Marbles' `festive.ts`;
Jewels dresses up only the board's frame and Pim's ledge, never a jewel), the pages' in `web/src/shared/Festive.tsx`
(at most 30 frames a second, nothing drawn on days without a holiday, a still picture with reduced motion). Players
switch it all off in the settings ("Holiday decorations").

What only one game has stands in the settings under "Game settings", a card for each game (`web/src/settings/General.tsx`): Crates' arrow buttons,
Hive's swapped mouse buttons (`clicksSwapped` in `web/src/shared/prefs.ts`; also in Hive's help, with a mouse) and Hive's
Honey/Empty switch beside a mouse where the screen can be touched too (`touchSwitch`, on at first).

The settings also have "Shapes on colours" (off at first, `colourShapes` in `web/src/shared/prefs.ts`): a shape on every
colour of Bubbles, Escape and Marbles, for players who cannot tell the colours apart. A new game that needs colours follows it.

- **Holiday levels**: the big holidays (at least 14 days each) get 24 levels, Valentine's Day and April Fools' Day 4, a
  quarter each Medium, Hard, Expert and Master in that order (so everyone can solve at least half; the Advent calendar
  builds up to Christmas); the same for everyone, made by the server (`web/src/crates/core/holidays.js`, run with Node
  by `server/internal/daily/holiday.go`, in the background beside the daily challenges). They are generated from 30 days
  before the holiday's first day, Medium and Hard in medium rooms, Expert and Master in large ones, the tiles taking
  turns from a list that suits the holiday (Christmas ice, New Year lasers, Easter paint, ...; every third level any
  tiles). There is no time limit: each level makes up to 100 attempts until it has its difficulty (a Master level: three
  to choose from, keeping the hardest), about 20 seconds for Master and a second or two for the others, so a holiday's
  levels take a few minutes; after each level the server looks again at what is most urgent, and only a shutdown stops a
  search. Holidays that went by before the server made any of their levels are left out (a new or updated server starts
  with the holiday that is on); one it began but could not finish is finished afterwards. Each level is served from its
  day (`GET /api/holidays`, once the day has begun at UTC+14, like a daily): at Christmas level n from n December, an
  Advent calendar; at the other holidays all from the first day. They stay playable afterwards and count on the
  leaderboard like campaign levels. While the holiday is on, a card on the Levels tab leads to
  its board (`web/src/shared/hub/HolidayBoard.tsx`: Advent doors on a hinge, shut until solved (dimmer until their day)
  and open with a treat once solved; eggs hidden in a meadow that get painted, rockets in the night sky that go off, masks
  on garlands, a pumpkin patch, hearts, joke boxes). The Challenges tab has a Daily | Holidays switch: Holidays shows
  the holiday that is on and a list to pick any earlier one from (`#daily`, `#holidays`). A level is
  `/crates/holiday/<id>`.
- **Wardrobe**: winning a level on a holiday keeps its outfit (synced with the progress, as `outfit-*` entries of
  `seen`); the settings let players wear one every day. `web/src/crates/state/outfit.ts`.
- **Your year** (27 December - 7 January, a card on the Levels tab): wins, levels, moves and the best day of the year, counted on the device
  (`web/src/crates/state/year.ts`).

To try a holiday on a locally served app, add `?holiday=christmas` (or `newyear`, `easter`, `carnival`, `valentine`,
`halloween`, `aprilfools`), or `?today=2026-12-24` / `?today=2026-12-31T23:58` for a day and time. The shifted clock
is remembered on the device and runs on; `?holiday=0` goes back to the real date. In testing mode the settings also
offer a list of the holidays (and Christmas Eve) to pick from. Like testing mode it works only on `localhost` and the
dev server.

## Bubbles

A bubble shooter: aim the cannon, shoot, and three or more touching bubbles of one colour pop; what no longer hangs
from the ceiling falls. The aim line shows the whole flight, bounces off the side walls included. The player sees the
bubble in the cannon and the next one and may swap them for free. A level has a fixed number of shots; the board must
be cleared before they run out. The board is 11 bubbles wide (10 in the shifted rows); levels can be taller than the
screen: the view keeps the lowest bubble at a fixed row (11 rows of bubbles in full view, five rows of room above the
cannon), so the rows above only come into view as the bottom is cleared: the top of the screen stops a shot like the
ceiling, so the rows above are out of reach until then. A shot touches a bubble when their centres come closer than
`HIT` = 0.6 bubbles (`core/engine.js`): well under a bubble's width, so shots are lenient and slip through a one-bubble
gap (a casual game).

The overview has the four tabs of every game: **Levels** (the campaign), **Challenges** (the daily challenges and the
holiday levels: `docs/game-frame.md`; and **Rush**, `#rush`, `ui/Rush.tsx`), **Endless** (levels made on the spot in web
workers, of a chosen difficulty and with the special bubbles its Options allow, kept on the device: `core/endless-gen.js`, `state/endless.ts`; and **Zen**, `#zen`,
`ui/Zen.tsx`, which had a tab of its own until 1.10.0: `state/zen-moved.ts` tells those who played it before) and
**Workshop**. Zen and Rush play a
board without end (`core/arcade.js`): segments of rows come from above while the ceiling is still far off screen, each
of its own difficulty (Rush only up to Hard). Zen has no shot limit, counts points as the campaign does (without the
bonus for shots left) and keeps its board; Rush slides the board down from the first shot on, faster up to a top speed,
and the run ends when a bubble reaches the dashed line above the cannon; its score is the time survived. Both send their
scores per day (Zen: that day's points, Rush: that day's best run) to `POST /api/scores` (`web/src/shared/scores.ts`
keeps them until the player is signed in); the leaderboard adds Zen's days up and takes Rush's best
(`server/internal/scores`), so boards of a week or a month only need a date range.

**Points** reward few shots, drops over pops and big single shots (`core/engine.js`): a popped bubble scores 10, more in
a big group (+5 for each beyond the third, up to 50); a dropped bubble 30, and each further one of the same shot 15 more
(up to 200); every shot left when the board is clear scores 500. **Stars** come from points: every level stores the best
score known (`points`: the best of the solver and the generator's simulated players) and its own lines for two and
three stars (`stars: [two, three]`, set from how a simulated casual player scores on it, so three stars take a good
game on every difficulty); a win is one star. Three stars without undo earn Flawless, and no more shots than par with
three stars and without undo earns Optimal (the same badges and wording as Crates). Unlike Crates', par is the best
solution the solver found, not a proven minimum, so a player can beat it; the win dialog then says so. The colours come
from a seeded generator that draws only colours still on the board, so a level plays the same way for the same shots
and undo is exact.

Special bubbles and fixtures (`docs/bubbles-feature-ideas.md`): **stones** never pop and need not go (a level is won
when only stones are left); they only go when they fall. **Blast bubbles** go off when a shot lands next to them (a group
popping beside them does not set them off) and pop the six cells around them (in a chain with other blasts). **Row breakers** pop their whole row
when they pop. **Rainbow bubbles** (wild, W) count as every colour: they pop with the shot's colour, and then every other
colour group of two or more that touches them pops too (the rainbow combo). **Big bombs** (X) go off like a blast but
pop everything within three bubbles; one that is cut off flies back to the bubbles instead of falling. **Pegs** are bars
between the bubbles and the cannon that shots bounce off. Effects only reach the rows on screen. In a level's rows they
are letters beside the colour digits (S, B, a to f, W, X); pegs are fixed to the screen (`pegs`, in screen
coordinates). The first level with a feature explains it on a card (the Help button shows the cards of the level too).

The campaign has 2130 levels (`core/features.js` `campaignSlots`), three times Crates' 710 with three times its
tiers, so finishing every Bubbles level is worth as many leaderboard points as finishing every Crates level. First 17
chapters of 15 levels: **Basics** (no special bubbles at all), one chapter per special (**stones, blasts, big bombs,
row breakers, rainbows, pegs, clouds, turning breakers, countdowns, chameleons, ice, glass, paint, keys**), the
**fireflies** goal and the **power meter**. Each starts with three levels built by hand that teach it
(`tools/bubbles/levels/tutorials.json`, checked and finished by `tools/bubbles/hand.mjs`), then twelve generated ones
from Easy to Expert; the last four also hold a special of an earlier chapter, and two of a heavy special's levels have
lots of it. Then 75 waves of 25 levels with every special mixed: 0 to 3 specials per level (more towards the end), the
fireflies goal or the power meter now and then, heavy specials, and tall boards (up to twice the rows) more often the
further down. Each wave rises from easier to a hard end and starts and ends a little harder than the one before. Stones
appear after the stones' chapter as part of the look (stone chains, anchor ceilings), never before it.
`tools/bubbles/build-levels.mjs` builds it; the solutions are kept in `tools/bubbles/levels/solutions.json` (the
tests replay them), not shipped with the app.

`core/` is plain JavaScript like Crates' (`tools/bubbles/*.mjs` import it without a build):

| File | What it does |
|---|---|
| `engine.js` | Rules: shot tracing, pops, falls, special bubbles, the fireflies goal, power-ups and their meter, points, star lines, the view |
| `solver.js` | A beam search over the cells a shot can reach, with and without the swap; `solvePoints` finishes the layer of the first win and keeps its win worth the most points (one search gives par and a points reference) |
| `tiers.js` | One table per difficulty: what the composer, the structure pass and the judge use |
| `stamps.js`, `compose.js` | The composer: hand-drawn motifs hanging on chains, asymmetric full-width shapes, ceiling styles (full, gapped, stone hooks, split, none, a ceiling motif, anchors), symmetry as a setting, colours per part; tall levels are rooms |
| `structure.js` | The structure pass: anchor ceilings, braces for what hangs from one bubble, keystones and decoys from Hard up, a budget on what one colour group clears, the neck check (a dominator tree says what holds what) |
| `specials.js`, `mass.js` | Special bubbles placed by rules (a row breaker in a waist, a blast inside a mass, a rainbow where two colours meet, stones as shields, a bomb low down, pegs that the best shots bounce off, a cloud holding what a group cuts loose, a turning breaker where a line cuts bubbles loose, a countdown in a group, a chameleon between two colours, ice beside a group that melts it, a glass bubble between two colours, a paint bucket among three colours, locks holding a mass with their key near the surface, fireflies high up), the greedy first-shot check, unused specials back to colours, the special test |
| `judge.js` | Simulated players (greedy, points, casual), the solution's structure, the acceptance rules per tier, the shot limit and the star lines |
| `generator.js` | One candidate, end to end: compose, structure, specials, greedy, solve, prune and solve again, judge, special test |
| `features.js` | What a feature level asks for per tier, and the campaign's chapters |
| `endless-gen.js` | Endless: the light pipeline within a time budget (6 s, Master 10 s) with fallbacks; the next level is made in the background while one is played |
| `arcade.js` | Zen and Rush: segments composed with the budget only (no solver), now and then a blast, rainbow or bomb |

`node tools/bubbles/build-levels.mjs` builds `server/internal/catalog/data/bubbles.json`: a pool of accepted candidates per slot,
made in parallel (`tools/bubbles/pool.mjs`, worker threads), assembled in play order for variety
(`tools/bubbles/assemble.mjs`, `fingerprint.mjs`), each chosen level solved again with a wide beam (its par) and judged
in full, failures replaced. It keeps the levels already there whose solution still replays (`--fresh` starts over and
changes every level and its id; about a minute and a half on 20 cores). `node tools/bubbles/measure.mjs` measures the
generator and the shipped levels. How the generator works, what was measured and the checks to run after changing it:
`docs/bubbles-generator.md`. The tests in `web/src/bubbles/core/engine.test.ts` replay every level's stored solution.

The daily challenges and the holiday levels are made by the server, like Crates' (`core/server.js`, bundled by
`node tools/build-daily.mjs` into `server/internal/daily/bubbles.js`; `server/internal/daily/bubbles.go`), with
Endless's generator and a longer budget (30 s for Medium up to 90 s for Master). A week's theme is one special bubble or
plain bubbles, every theme once in a shuffled round; Monday and Tuesday are Medium, Wednesday and Thursday Hard, Friday
and Saturday Expert, Sunday Master. The holiday levels have Crates' holidays, counts, opening days and difficulties.
The campaign file lives with Crates' in `server/internal/catalog/data/` so the server knows its levels for the synced
progress and the leaderboard; the app bundles it.

**Workshop** (as Crates'): the player's own levels and those other players shared. The editor
(`/bubbles/editor`, `/bubbles/editor/<id>`, `web/src/bubbles/editor/`) stands in the frame of all editors
(`shared/edit/`) and draws the board with the game's renderer, as large as the screen allows (levels of up to 100 rows;
what does not fit scrolls with two fingers, from the walls or with the mouse wheel). The tools are the six colours, the
kinds of bubble that take the chosen colour and those without one (`editor/tools.ts`); the right mouse button erases, and
tapping a turning breaker, countdown or chameleon again changes its line, shots or other colour. "Shuffle shots" draws
another order of bubbles to shoot (the level's seed) and "Power meter" lets players earn power-ups; both are part of the
level, so Undo takes them back too. Fireflies make the level a fireflies level. Every change is checked in a web worker
(`core/check.js`, `workers/check-worker.js`): the rows must hang from the ceiling and every lock needs its key; the
solver gives par and the best points, the shot limit is fitted above par, the star lines come from simulated casual
games and the difficulty from par and how far casual play falls behind. Own levels are kept on the device
(`state/mine.ts`, synced through `/api/bubbles/levels/mine`); a level that can be cleared plays at `/bubbles/mine/<id>`
and can be shared for good (`POST /api/bubbles/levels/publish`; the server stores it in `levels` as collection
`bubbles-community`). Shared levels (`GET /api/bubbles/levels/shared`, `state/shared.ts`) play at `/bubbles/shared/<id>`;
their results sync like the campaign's but count on no leaderboard.

Ideas for what comes next (special bubbles, power-ups, goals; nothing decided): `docs/bubbles-feature-ideas.md`.

## Hive

A logic puzzle on a honeycomb: every capped cell hides honey or is empty, and the player opens each one by saying which.
Nothing is ever a guess: the open cells' numbers and the clues around the comb settle every cell, one deduction after
another. A wrong call is a mistake: it is counted, the cell stays capped, and the clues in view
that the call went against are rimmed in red, with a note saying what the cap holds and why (`core/tips.js` `explain`;
until the next move or until the note is closed). Stars come from mistakes: every level has
two lines (`stars: [two, three]`), a win at or under the second earns three stars, at or under the first two, else one.
Flawless is a win without a mistake, Swift one without a mistake within the level's par time (`core/par.js`: a good
player's time, simulated from the solver's steps). The board is drawn on a canvas (`game/renderer.js`) and can be
zoomed and dragged. With a mouse a left click says honey and a right click empty; on a touch screen a switch says what a
tap means (Space swaps it). On a keyboard the arrow keys move a white ring from cap to cap, H says honey and E empty
(`game/cap-step.ts`: by the middles of the cells, so octagons and blocks work alike; its test walks every campaign level).

The clues (`core/rules.js`, one help card each, `game/HelpDialog.tsx`): an open empty cell counts the honey among its
six neighbours; `{n}` says that honey lies in one run, `-n-` that it does not, `?` hides the count; an open honey cell
may count the honey within two steps; a **line clue** on the comb's edge counts the honey along its row of cells, with
`{n}` and `-n-` as well, and may stand at a hole inside the comb; a **patch** is a bordered group of cells whose badge
counts the honey inside it. The first level with a clue opens with its card: a small board told
in numbered steps, like the techniques below (`game/tutorial-scenes.js`; its test checks that a step opens only what the
clues it names settle, and that no sentence gets long). The sign
over Pim (the honey still capped) is a clue too: Easy and Medium levels never need it, and the first level that does
opens with its card.

On every level, **tips** charge with play time (one in about 60 % of the level's par, 30 seconds to 2 minutes, up to
three held, `core/tips.js`): a tip points at the next cell that can be worked out (chosen by what follows it: a cell a single clue follows,
of the easiest step or else of a harder one up to the level's grade, else one that makes a harder step possible; up to four
cells in one tip when only together they lead on: `findTip`; `tools/hive/tip-leads.mjs` measures it), rims the clues that settle it in
violet (the caps they count and the honey they have are lit, the rest dimmed) and says in a note at the board's edge which technique it is, in which
variation (a line per variation, seventeen: what to look for, never the working out) and
which kinds of clue it rests on. A tip nothing follows from says so and is not used up (`dead`). A press on any number, in the comb or beside it,
lights the cells it counts, the honey sign every cap (`hintKeyOf` in `game/input.ts`; Clear, there while any is lit, turns all off): no tip, it shows which cells touch. A win after a tip gets silver stars and no
badge, and is kept only while the level has no win without one. The **strategy guide** is the second tab of the help, "Solving techniques"
(`game/help-topics.tsx`; a tip's note opens the help there, at the example of the tip's own variation). Before a
level the game shows what it brings that the player has not seen: new clues, then the examples of the techniques
and variations the level asks for (`techniquesOf` in `core/tips.js`, worked out when the level opens; seen per
example, `tech.<technique>.<example>`), in one dialog. Help lists only the techniques taught so far and says how
many more there are. For the question before a level with much that is new (above), Hive counts kinds of clue
and techniques. The guide has the techniques easiest first, each
with a worked example per variation of it (`VARIANTS` and `tipVariant` in `core/tips.js`): a small board
(`game/guide-scenes.js`, found by `tools/hive/guide-scenes.mjs` or drawn by hand) told in numbered steps that Next
goes through, each step marking on the board what it speaks of (the clues rimmed, cells washed, arrows from a clue to
them, the cells it settles ringed and then opened), with a line on the technique and the difficulty whose levels
first ask for it. Only the guide works a step out like this: a tip shows where to look and names the technique, and
the player carries the idea over.

The overview has four tabs: **Levels** (the campaign), **Challenges** (the daily challenges and the holiday levels:
`docs/game-frame.md`; and **Legacy**, the levels from before the difficulty was reworked, below), **Endless** (levels made on the spot in a web worker, of a chosen difficulty, with the
cells, the sizes and the clues its Options allow: `core/endless.js`) and **Workshop**. Its difficulty bar ends in
**Extreme**, a difficulty above Master that only Endless has (out of the range until it is pulled there): a level rated Master with more harder steps
than a Master (three of the hardest grade at least), which may follow each other directly, always with every kind of
clue (`EXTREME` in `core/classify.js`).

**Legacy** (`core/legacy.js`, `state/legacy.ts`, `ui/Legacy.tsx`): the campaign of the last release before the
difficulty was reworked (`server/internal/catalog/data/hive-legacy.json`, 710 levels, loaded when the view opens) and
the daily and holiday levels the server had made until then (it moves them to collections of their own,
`MoveHiveLegacy` in `server/internal/daily/hive.go`, and serves them at `/api/hive/legacy`). Every level keeps the id
it had, so the results on it stay; all are open; they have their own leaderboard (Legacy, under Hive's tab) and count
in no other. Their rating is today's (`rerated`; `pnpm exec vitest run web/src/hive/core/legacy.test.ts` says when the
file needs `node tools/hive/build-legacy.mjs`), with two marks beyond Master, both rated Master: **Unfair** needs a
trial, which no level made today does, and **Extreme** holds what an Extreme of Endless holds. A level that needs a
trial shows the guide's card on it ("Trial") before it starts; only then does Help list that technique.

The campaign (`core/campaign.js` `campaignSlots`, 710 levels, as many as Crates) is an introduction and a main
part. The **introduction** (65 levels, never Hard) has a chapter per clue in play order: **Basics**, then **radius
counts, line clues, together, apart, hidden counts, lines together and apart, lines in holes, patches**, each two
small lessons that use only its clue and then a few Easy and Medium levels with every clue met so far; right after
the basics come the techniques Medium asks for (one inside another, the honey left, counting the rest), two lessons
each; at its end octagons and blocks, a chapter each. The **main part** starts from Easy again with every clue mixed:
Hard after a short warm-up, Expert from about 40 % of the campaign, Master only in its last 15 % and about one level
in eight there, every sixth level a breather, octagons and blocks one level in ten each and a difficulty lower.
That plan comes round every 30 levels, so the main part is played in an order of its own: within stretches of at most
12 levels they change places (`mixed`); a slot's key, and so its level and the players' results, stay as they are.
Two lessons per technique stand right before the first level of the difficulty that asks for it (Hard: shared caps,
one holds two; Expert: three clues). A lesson's level is picked from generated ones: it asks for its technique, in
the variation wanted where one is found, and for none taught later (`lessonOff` in `tools/hive/build-levels.mjs`).
The overview marks a lesson's tile with a violet corner and draws a line where the introduction ends.

`core/` is plain JavaScript like the other games' (`tools/hive/*.mjs` import it without a build):

| File | What it does |
|---|---|
| `grid.js` | The board's geometry: flat-topped hexagons in columns, odd columns half a cell lower; at most 33 × 17 |
| `rules.js` | The level format, what each clue means, and a level's errors |
| `shapes.js` | The outline of a comb: twelve families (hexagon, lobes, ring, bean, flower, blob, columns, islands, hourglass, diamond, triangle, and wild: fractal noise with lakes), each drawn whole as large as it fits and centred; noise, symmetry, holes for line clues and `air` (gaps anywhere, bays, now and then a rift that splits the comb) |
| `solver.js` | Deduces like a player, on a ladder of graded steps: one clue alone, two clues one inside the other, two that overlap, three together, clues with the honey left; no trial; only from what the player can see |
| `classify.js` | The difficulty: the hardest grade of step a level asks for and how often (Easy one clue at a time, Master three clues that are hard to hold together; no tier asks for a trial), what a level lacks of its tier and whether its harder steps lie apart |
| `generator.js` | One level: a comb, honey, clues grown until the solver settles every cell at the asked tier, then thinned; patches grown, trimmed and dropped when idle; the best of many tries |
| `features.js`, `campaign.js` | The features a level can use, and the campaign's slots |
| `par.js`, `tips.js`, `game.js` | Par time, tips, and a level in play |
| `check.js` | The editor's check and its Generate (in web workers) |
| `endless.js`, `server.js` | Endless, and the daily and holiday levels the server makes |

`node tools/hive/build-levels.mjs` builds `server/internal/catalog/data/hive.json`: a generated level per slot, kept by
its key, so a run keeps the levels already there (`--redo <key prefix>` makes those slots anew,
`--fresh` starts over and changes every level and its id).
`tools/hive/build-legacy.mjs` rates the legacy campaign anew. `tools/hive/texts.mjs` writes one page with every text of the help, the tips and the notes in both languages, for a
read-through. `tools/hive/sample.mjs` makes a batch of levels for a review, `show.mjs` draws them, `bench.mjs` measures the
generator's speed, `pack.mjs` makes the test pack (levels to judge the difficulty by, of several sizes and every tiling, played at `/hive/try` in
dev with a verdict to give on each). How the generator works, what was measured and the review rounds: `docs/hive-generator.md`.
Where the work on the difficulty stands, the owner's verdicts per round and the decisions still open: `docs/hive-difficulty.md`.

The daily challenges and the holiday levels are made by the server (`core/server.js`, bundled by
`node tools/build-daily.mjs` into `server/internal/daily/hive.js`; `server/internal/daily/hive.go`). A week's theme is
its cells: hexagons, and about one week in five octagons or blocks. Every daily and holiday level has nearly every clue
(a mix per level: all of them in half the levels, one or two left out in the rest; `clueMix` in `core/features.js`), as
do the campaign's challenge and tail. A level whose clues are drawn carries what its tier can (`featuresFor` there): an
Easy one counts and one simple kind of clue, a Medium one three kinds at most (Endless, Medium holiday levels). As Crates', Monday to Thursday are Hard and Friday to Sunday Expert, on boards
that grow through the week. The holiday levels have Crates' holidays, counts, opening days and difficulties. A daily level's par stays within 10 minutes, a
holiday level's within 20 (a longer one is made again on a smaller board). Daily results rank by fewest
mistakes, wins without a tip first, then the fastest.

**Workshop** (as the other games'): the player's own levels and those other players shared. The editor
(`/hive/editor`, `web/src/hive/editor/`) stands in the editors' shared frame (`web/src/shared/edit/`): it draws a comb cell by cell (honey, empty, gaps), sets each cell's clue, line
clues on the edge (tap again to turn one) and patches (drag over cells), or generates a level into the comb drawn, of a
chosen difficulty and clues (`state/fill.ts`). Every change is checked in a web worker (`core/check.js`): a level that can be solved
without a guess gets its difficulty, star lines and par time, and can be played and shared for good
(`/api/hive/levels/…`, collection `hive-community`). Own levels are kept on the device and synced with the account
(`state/mine.ts`); shared levels count on no leaderboard.

## Jewels

A match-three game: the player swaps two neighbours, three or more alike in a line are cleared, what lies above falls
and new jewels come from the top, which can go on in a cascade. Four in a line leave an **Ember** (clears its
surroundings), an L, T or cross a **Thunder** (its row and column), five in a line a **Prism** (every jewel of the colour it is swapped with; where
blocks are turned, it goes off when turned and takes the commonest colour; set off by another special jewel, that one's colour),
six or more an **Aurora**; two of them swapped with each other work together. The jewels, their names, the art and the levels are our own; the
design and its reasons: `docs/superpowers/specs/2026-12-25-jewels-design.md`.

A level has a number of moves and one goal or more: points, jewels of a colour, frost to melt, keys to bring to the
bottom, lanterns to catch before they rise out of the board, treasures to crack out of their stones. Chains hold a jewel in place, stones have to be cracked, a fuse has to be cleared before it runs out. In some levels a 2 × 2 block is **turned** instead of two jewels swapped.
In a **puzzle** nothing new falls in and the whole board has to be cleared. A level goes on after its goal until the moves are used up; the points give the stars, and once nothing more can be earned it can be finished early (a solved puzzle always has three; the
generator drops a puzzle that swaps made without a thought often solve).

**Modes** (`core/arcade.js`, `game/Arcade.tsx`, `state/arcade.ts`): Classic (until no move is left; a board stuck in the first 30 moves is shuffled), Zen (never ends; its points
add up), Rush (one minute, time jewels add to it and get rarer, quick lines raise the multiplier), Whirl (blocks are turned,
fuses fall in), Lanterns (they light up at the bottom, ever more of them, and rise a cell with every move; one that gets away at the top ends the
run) and Dig (stones lie at the bottom; once they are low enough the board goes a row deeper, which gives more moves). Each has a board on the leaderboard. Every run but Rush's waits on the device until it is over.
A move in a mode is worked out bit by bit as it is shown (`joinRun`, `stepRun`), so one made while jewels at rest lie beside falling ones joins
the cascade; nothing is skipped. In a level a move is shown to its end first. Why: "Moves during a cascade" in the design.

**How it fits together.** `core/` is plain JavaScript like the other games' (no DOM, no clock, every chance from a seed):

- `cells.js` what stands in a cell, and the two characters it is in a level's rows; `engine.js` the rules: `play(L, state, move)` works out a whole
  move at once and returns it as steps, which `game/renderer.js` shows (`game/blasts.js` works out when each jewel of a step goes and
  how the blast pushes the others, `game/blast-art.js` draws fire, lightning and sunbeams). For a phone's battery it draws as little
  as the other games' boards: see the top of `renderer.js`;
- `solver.js` a search that sees the jewels to come (solutions), `stroll`, a player who does not: a keen one who
  looks at every move, or a casual one who overlooks half of them, and `tip`, the move that looks best for the goal;
- `generator.js` draws a level and lets such players play it. It is a casual game: the moves and the star lines come from how the casual ones
  did, so that about nine of ten games or more are won. The quickest keen one's game goes along as the solution, so every level can be won. `puzzles.js` makes puzzles backwards, with an exact par;
- `campaign.js` the plan of the 240 levels, `server.js` the daily challenges and holiday levels (bundled by
  `node tools/build-daily.mjs` into `server/internal/daily/jewels.js`), `endless.js` levels on demand in a worker,
  `check.js` the editor's check.

`node tools/jewels/build-levels.mjs` makes `server/internal/catalog/data/jewels.json` and keeps every level whose slot is the
same and whose solution still wins (`--fresh` makes all anew: needed for a change to the difficulty, which it does not notice).
`node tools/jewels/measure.mjs` shows how often both players win and get their stars. The jewels are drawn by `game/jewel-art.js`, for the board, the goals, the help and the
cover alike.

**Workshop** (as the other games'): own levels (`state/mine.ts`) and shared ones (`/api/jewels/levels/…`, collection `jewels-community`).
The editor (`/jewels/editor`, `web/src/jewels/editor/`) checks every change in a web worker (`core/check.js`).

## Escape

A block puzzle: drag every coloured block off the field through an exit of its own colour. A block goes along any free
way, round corners too, and stays where it is let go; one drag is one move, however long. There is no clock, and undo is
free and unlimited. Stars and badges are Crates' (three stars within 20 % of par, two within 60 %; Flawless, Optimal);
par is the fewest moves there are, proven by the solver. The frame and the floor are drawn as Crates' walls and floor
(`game/paint.ts`). On a holiday the board of a level in play wears a little of it (`game/festive.ts`: snow on the frame,
pale confetti, a cobweb), pale and still, as a strong colour in the wall is an exit. The rules of every extra and why the
game is as it is: `docs/superpowers/specs/2026-12-25-escape-design.md`.

`core/` is plain JavaScript like the other games' (`tools/escape/*.mjs` import it without a build):

| File | What it does |
|---|---|
| `board.js` | The level format (in its header), what makes a level broken, a level made ready for play and search |
| `play.js` | The rules: where a block can go, which exits take it, what a move changes. The game, the solver and the generator all use these |
| `solver.js` | The fewest moves: every block needs one move per layer to leave, so the search counts only the moves besides |
| `classify.js` | The difficulty as one score: the moves that make room, how many positions somebody looks at who searches for the nearest exit each time, whether that leads into a dead end, and how much there is to watch |
| `fields.js`, `generator.js` | One level: a field, exits and blocks packed in, changed little by little and solved each time until the score is right; every extra must matter |
| `features.js`, `campaign.js` | The extras in the order they come, and the campaign's slots: a chapter per extra (three small lessons, then nine levels), then waves that rise |
| `level.js`, `endless.js`, `server.js` | A level by tier and extras, Endless, and the daily and holiday levels the server makes |
| `seeded.js`, `seeds.js` | Endless' Masters: very hard boards with several knots, grown beforehand (`node tools/escape/build-seeds.mjs`, which adds what is missing), that the device turns, recolours and changes into a new level in a second or two |
| `check.js`, `tips.js` | The editor's check and its Generate, and the next move of a shortest way from here (in web workers) |

`node tools/escape/build-levels.mjs` builds `server/internal/catalog/data/escape.json`: a generated level per slot, kept
by its key (Masters are grown until they have several knots, `tools/escape/grow.mjs`), so a run keeps the levels already there (`--redo <key prefix>` makes those slots anew, `--rerate` rates the
kept ones after a change to the difficulty, `--fresh` starts over and changes every level and its id).

The board is drawn on a canvas (`game/paint.ts`, `game/renderer.ts`). Each colour has a sign of its own on its blocks,
exits, carpets and paint, so nothing depends on telling colours apart. The held block follows the pointer along free
ways (`game/drag.ts`). On a keyboard Q and E choose a block, the arrow keys move it and Enter lets go. After every move a
worker looks whether the level can still be won (`game/stuck.ts`); when not, Undo goes back to the last point from which it can.

Pim works the gates (`game/pim.ts`): he walks on the field's frame (`game/walk.ts`), runs to the gate that takes the block
in hand, pulls it out, points at a tip's block, and starts at a refusal or a bomb. He stops beside gates, never on one. A
new extra that he should notice gets its reaction there. He has a small canvas of his own, so the board rests while he breathes.

The daily challenges and the holiday levels are made by the server (`core/server.js`, bundled by `node
tools/build-daily.mjs` into `server/internal/daily/escape.js`; `server/internal/daily/escape.go`). A week's theme is one
extra, or plain blocks; days, tiers and holidays are Crates'.

**Workshop** (as the other games'): the editor (`/escape/editor`, `web/src/escape/editor/`) draws floor, blocks, exits,
carpets and paint with drags and puts the extras on with taps, or generates a level into the field drawn. A level that
can be won gets its par and difficulty and can be played and shared for good (`/api/escape/levels/…`, collection
`escape-community`).

## Marbles

A sorting puzzle: tap a box, and its nine marbles roll through the funnel onto the belt. The first tray of each lane below takes three
marbles of its colour, then makes room for the next one. What finds no tray stays on the belt, and when more is left than it
has room for, the level is lost. A box can only be opened once its way down is free. There is no clock, and undo is
free and unlimited. A level's result is the most marbles that lay on the belt after a tap; par is the fewest the solver found. Three stars
reach two thirds of the way from par to a full belt, two stars mean it was never full (`core/stars.js`, and `marblesStars` on the server). A bar in the belt's
middle starts full and gets shorter the fuller the belt was at its fullest (`gaugeOf` in `game/paint.ts`): a win has the stars it still reaches. A tap on the lanes (or V) shows every tray to come (`game/TraysDialog.tsx`). The badges are Flawless and
Optimal (par itself), as in Crates. The rules of every extra and why the game is as it is:
`docs/superpowers/specs/2026-12-28-marbles-design.md`.

`core/` is plain JavaScript like the other games' (`tools/marbles/*.mjs` import it without a build):

| File | What it does |
|---|---|
| `board.js` | The level format (in its header), what makes a level broken, a level made ready for play and search |
| `play.js` | The rules: which boxes can be opened, what opening one does. The game, the solver and the generator all use these |
| `solver.js` | A way through with as few marbles on the belt as possible |
| `classify.js` | The difficulty as one score |
| `stars.js` | The stars of a result |
| `generator.js` | One level: a board with its extras, opened once from below, its trays dealt in that order, then mixed and moved one by one until the score is right |
| `features.js`, `campaign.js` | The extras in the order they come, and the campaign's slots, built like Hive's: an introduction of 150 levels that is never Hard (ten plain levels, then per extra three small lessons and two levels), then waves of 20 that start from Easy again and rise, with every extra about as often as the others |
| `level.js`, `endless.js`, `server.js` | A level by tier and extras, Endless, and the daily and holiday levels the server makes |
| `check.js`, `tips.js` | The editor's check and its Generate, and the next box to open (in web workers) |

`node tools/marbles/build-levels.mjs` builds `server/internal/catalog/data/marbles.json`: a generated level per slot, kept by its
key, so a run keeps the levels already there (`--redo <key prefix>` makes those slots anew, `--rerate` rates the kept ones
after a change to the difficulty, `--fresh` starts over and changes every level and its id).

The machine is drawn on a canvas (`game/paint.ts` what things look like, `game/renderer.ts` the board in play). A tap counts at once;
the marbles that roll, the belt that turns and the trays that fill only show it afterwards (`game/run.ts`), so a player never has
to wait for them. The win or the lost level is said when they have come to rest. After every tap a worker looks whether the level can still
be won (`game/stuck.ts`). Pim turns the crank of the belt beside the funnel, and worries when it fills up.

The help (`game/HelpDialog.tsx`) tells everything on little boards that play (`game/help-scenes.ts`): each step is one sentence and what
it speaks of is framed; `help-scenes.test.ts` checks that a scene does what its words say. A new extra needs a scene there.

The daily challenges and the holiday levels are made by the server (`core/server.js`, bundled by `node
tools/build-daily.mjs` into `server/internal/daily/marbles.js`; `server/internal/daily/marbles.go`). A week's theme is one
extra, or just marbles; days, tiers and holidays are Crates'.

**Workshop** (as the other games'): the editor (`/marbles/editor`, `web/src/marbles/editor/`) draws boxes and covers with drags and puts
the extras on with taps, or generates a level onto the board drawn. The app deals the trays so that they always fit the boxes; the player
chooses the lanes, how mixed they are and the room on the belt, and can drag trays to other places and make them mystery, locked or joined ones
(`editor/trays.ts`). Trays set by hand stay where they are when the boxes change. A level that can be won gets its par and difficulty and can be played and
shared for good (`/api/marbles/levels/…`, collection `marbles-community`).

## Icons

Icons come from [Lucide](https://lucide.dev) (ISC license, see `web/public/icons-LICENSE.txt`), `lantern`, `chest` and `pickaxe` are our own, and all are in the sprite `web/src/shared/icons.svg`, which comes with the app's code and is put into the page once (`showIcons` in `web/src/shared/Icon.tsx`), so nothing is loaded from the internet and no icon pops in when the view changes.
Use one with `<Icon name="undo-2" />`. To add an icon, copy its `<symbol>` contents from the Lucide SVG into the sprite with the same attributes as the existing entries. The `icon` field in `games.json` is a sprite id.

## Sound and music

Effects and music live in `web/public/audio/` (both made in code for this app, the effects by `tools/audio/made.mjs`, the music from the scores in
`tools/audio/music/`; in development, `/dev/sounds` plays them all) and
play through `web/src/shared/audio.ts`: `sfx('pop')`, `jingle('win')`, `setMusic('crates')`. Every place has its own track, which goes on where it left off. Clicks on buttons and
links sound by themselves; `data-sfx="none"` (or another sound's id) on an element or a parent changes that. Players mute
either channel or set its volume in the settings. Sound starts with the player's first tap or key (browsers allow none
before). **`docs/audio.md`** has the audio direction, every sound with its source and the alternatives weighed, and how
the files are made (`tools/audio/`); add a new sound the same way, so the set stays one piece.

## Languages

The UI is available in English and German and follows the browser language unless the player picks one in the settings
(the gear on the start page and in Crates; the settings page is always there, its account parts only while signing in
is offered). Choosing reloads the page in that language; it is kept on the device. Adding `?lang=de` or `?lang=en` to a
URL does the same, for testing. Texts live in `web/src/crates/strings.ts` and `web/src/home/HomePage.tsx`; the helper is `web/src/shared/i18n.ts`. Game descriptions in `games.json` can carry an optional `i18n` block per language.

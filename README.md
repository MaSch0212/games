# Games

A collection of small browser games, written in plain HTML, CSS and JavaScript.
No build step and no dependencies: serve the folder with any static web server.

## Games

| Game | Folder |
|------|--------|
| Sokoban | `games/sokoban/` |

## Running locally

ES modules and `fetch` need HTTP, so don't open the files via `file://`.

```powershell
npx serve .
# or
python -m http.server 8080
```

Then open <http://localhost:8080>.

## Hosting on a NAS

Copy or `git clone` this folder into your NAS web root (Synology Web Station,
nginx, Caddy, Apache, ...) and point the server at it. Everything uses relative
paths, so it also works from a sub-folder like `https://nas.local/games/`.

## Adding a game

1. Create `games/<name>/` with an `index.html` (link back with `<a href="../../">`).
2. Add an entry to `games.json`:
   ```json
   { "id": "name", "title": "Name", "description": "One line.", "path": "games/name/", "icon": "🎲" }
   ```

## Sokoban levels

Levels live in `games/sokoban/levels.js` as text rows
(`#` wall, `@` player, `$` box, `.` target, `*` box on target, `+` player on target).
After editing, check that every level is solvable:

```powershell
node tools/solve.mjs
```

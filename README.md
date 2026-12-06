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
   { "id": "name", "title": "Name", "description": "One line.", "path": "games/name/", "icon": "gamepad-2" }
   ```

## Sokoban levels

Levels live in `games/sokoban/levels.js` as text rows
(`#` wall, `@` player, `$` box, `.` target, `*` box on target, `+` player on target).
After editing, check that every level is solvable:

```powershell
node tools/solve.mjs
```

## Icons

Icons come from [Lucide](https://lucide.dev) (ISC license, see `shared/icons-LICENSE.txt`) and are bundled in the sprite `shared/icons.svg`, so nothing is loaded from the internet.
Use one with `<svg class="i"><use href="../../shared/icons.svg#undo-2"/></svg>`. To add an icon, copy its `<symbol>` contents from the Lucide SVG into the sprite with the same attributes as the existing entries. The `icon` field in `games.json` is a sprite id.

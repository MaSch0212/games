# Feedback that becomes GitHub issues

Approved by the owner on 2026-12-28.

**Why:** players report bugs and wishes without leaving the app or having a GitHub account, and the reports hold what it
takes to reproduce them.

## What players get

- **Feedback** at the bottom of the home page, in More of each game's overview and in More of each play area. Only
  while the server has a GitHub App. Editors, settings and the other pages do not have it.
- A dialog: bug or change, title, details, "What is sent along" (all of it, as it is sent), and that it will be public
  on GitHub and under which name. What was typed stays when it is closed or could not be sent.
- **Your feedback** in the settings (Account; General on a server without sign-in): what they sent, open, done or
  closed, each with its link. Kept with the account when signed in, else in the browser.

## What the issue holds

The player's words, their username (from the session, never from the app) or "Anonymous", where it was opened, game,
level, page, versions, browser, language, window, screen, pixel density, layout, touch or mouse. In a play area also the
level and what was played (moves, board) as JSON. Labels: `bug` or `enhancement`, and the game's id.

## Players who are here already

What's new announces it, with a button that opens the dialog. Where the server takes no feedback the announcement waits
(`waits` in `news.ts`): it comes once the server does.

## Rules

- Player text cannot format, link, mention anyone or refer to other issues; the JSON stands in a code block.
- 5 an hour per address, 50 a day for the server.
- The app's private key signs a short JWT, which gets an installation token (an hour, only "issues: write", only this
  repository), kept in memory until shortly before it ends.
- Whether issues are open is read for all of the app's issues at once, at most every ten minutes.

## Approaches

- **Chosen: the Go server calls GitHub's API itself.** Three requests, no dependency.
- A GitHub library: a dependency (with its own) for the same three requests.
- A separate service: one more thing to host.
- A personal access token instead of an app: issues would come from the owner's own account.

## Left out

Replies on GitHub are not shown in the app; screenshots; feedback sent later when offline.

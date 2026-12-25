# Changesets

One file per change players or whoever runs the server will notice. The Release workflow turns the files here into the
next version and its entry in `CHANGELOG.md`, then deletes them.

```
pnpm changeset add patch improve "The level list shows how many stars you have"
pnpm changeset add minor feat "Rate levels with one to five stars"
```

The bump follows from the type. **`patch` is the default; when in doubt, `patch`.**

| Bump    | When                                                                                                         |
| ------- | ------------------------------------------------------------------------------------------------------------ |
| `patch` | Every `fix`, `perf`, `improve` and `security`: an existing feature gets better, clearer, faster, looks different, or something comes back that was there before. However large it is. |
| `minor` | Only with `feat`: players or whoever runs the server can do something they could not do before (a new game, mode or setting). |
| `major` | Only with `breaking`: something stops working as before (progress or ratings lost, changed server settings). Ask the owner first. |

The type picks the section of the release notes. A change that fits several takes the first in this order:

| Type       | For                                                                         |
| ---------- | --------------------------------------------------------------------------- |
| `breaking` | Something works differently or is refused now, and people may have to act. |
| `security` | A hole closed, a check added, privacy protected.                            |
| `feat`     | Something that could not be done before.                                    |
| `improve`  | An existing feature works better or is clearer, without being a fix.        |
| `perf`     | Only faster or lighter.                                                     |
| `fix`      | Something was wrong and works as meant now.                                 |

A change with parts of different types gets one changeset per part.

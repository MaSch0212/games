# Changesets

One file per change players or whoever runs the server will notice. The Release workflow turns the files here into the
next version and its entry in `CHANGELOG.md`, then deletes them.

```
pnpm changeset add minor "Rate levels with one to five stars"
```

`patch` for fixes, `minor` for new things, `major` when something stops working as before (progress or ratings lost,
changed server settings).

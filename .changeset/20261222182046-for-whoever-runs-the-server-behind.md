---
bump: patch
type: improve
---
For whoever runs the server behind a reverse proxy: have it pass the player's address in X-Forwarded-For. The server now limits how much play time one address may send, and without the header all players share that limit

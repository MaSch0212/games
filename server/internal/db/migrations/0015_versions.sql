-- The app's versions this server has run, each with the moment it first started (UTC, RFC 3339): the day a version
-- came out here. The app dates its What's new announcements by it (internal/versions).
CREATE TABLE app_versions (
  version TEXT PRIMARY KEY,
  first_started TEXT NOT NULL
);

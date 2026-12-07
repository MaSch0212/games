# Stage 5: Docker Image, CI and Releases Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The games run as `masch0212/games` on a NAS; `main` publishes `edge`, a manual Release workflow publishes
versions.

**Architecture:** Multi-stage Dockerfile that cross-compiles (no emulation). Versions and notes come from
`@questkeep/changeset`; a small script keeps `CHANGELOG.md`.

**Tech Stack:** Docker with Buildx, GitHub Actions (`jdx/mise-action`, `docker/*-action`), `@questkeep/changeset` 1.0.0.

**Spec:** `docs/superpowers/specs/2026-12-07-nas-hosting-pwa-ratings-design.md` (stage 5)

## Global Constraints

- Image `masch0212/games`, port 8080, volume `/data`, non-root, health check, `linux/amd64` and `linux/arm64`.
- Toolchain versions as in `mise.toml`.
- Real releases only from `main`, only by hand; secrets `DOCKERHUB_USERNAME` and `DOCKERHUB_TOKEN`.

## Review Focus

1. A re-run of a half finished release finishes it instead of computing the next version (Task 3).
2. A missing or wrong Docker Hub secret fails the release before anything is committed or tagged (Task 3).
3. Pull requests from forks build without secrets and push nothing (Task 3).
4. The database survives replacing the container (Task 2).
5. A clean checkout passes `pnpm check` on Linux: nothing depends on ignored local files (Task 3).

---

### Task 1: Changesets and changelog

**Files:**
- Create: `.changeset/{config.json,README.md,<timestamp>-installable-offline-ratings.md}`, `tools/changelog.mjs`,
  `tools/test/changelog.test.mjs`
- Modify: `package.json`, `pnpm-lock.yaml`, `AGENTS.md`

**Interfaces:**
- `node tools/changelog.mjs <version> <notes file> [changelog]` puts `## v<version> (<date>)` and the notes above the
  earlier releases; running it again for a version already listed changes nothing.
- `pnpm check` also runs the changelog test and `questkeep-changeset check`.

- [ ] Step 1: Test: new file gets a `# Changelog` title; the second release goes above the first; repeating changes
  nothing.
- [ ] Step 2: `node tools/test/changelog.test.mjs`. Expected: FAIL.
- [ ] Step 3: Implement.
- [ ] Step 4: `pnpm check` and `pnpm exec questkeep-changeset status`. Expected: PASS; one pending minor, 0.1.0.
- [ ] Step 5: Commit `Record changes with changesets`.

### Task 2: Docker image

**Files:**
- Create: `Dockerfile`, `.dockerignore`
- Modify: `README.md`

- [ ] Step 1: Write the Dockerfile: web build and Go build on the build platform, runtime
  `gcr.io/distroless/static-debian12:nonroot` with `/app/games-server`, `/app/web`, `/data`.
- [ ] Step 2: `docker build -t games:local .` and the same for `--platform linux/arm64`. Expected: both succeed.
- [ ] Step 3: Run with a named volume and `ADMIN_TOKEN`: health status `healthy`, user not root, deep link, manifest
  type, post a rating; remove the container, start a new one on the volume: the rating is still exported.
- [ ] Step 4: README: running on a NAS (compose example, HTTPS, volume ownership, backup, updating).
- [ ] Step 5: Commit `Build the games as a Docker image`.

### Task 3: CI and Release workflows

**Files:**
- Create: `.github/workflows/{ci.yml,release.yml}`, `scripts/retry.sh` (as in `questkeep/changeset`)
- Modify: `README.md`

- [ ] Step 1: `ci.yml` (pull requests and `main`): `pnpm install --frozen-lockfile`, `pnpm check`, image build for
  both platforms; on `main` push `edge`.
- [ ] Step 2: `release.yml` (`workflow_dispatch`, `dry_run`): steps of `questkeep/changeset`'s release, with: tags not
  reachable from the dispatched commit are removed before planning; Docker Hub login before anything is pushed; the
  release commit contains `CHANGELOG.md`; images `X.Y.Z` and, for the highest tag only, `latest`, built from the tag.
- [ ] Step 3: Rehearse on Linux in a container from a clean clone: `pnpm install --frozen-lockfile && pnpm check`.
  Expected: PASS.
- [ ] Step 4: Rehearse the release script steps in a throwaway clone with a local bare remote: dry run, release, re-run.
  Expected: 0.1.0 once, CHANGELOG entry, tag; the re-run computes 0.1.0 again and changes nothing.
- [ ] Step 5: Commit `Publish images from CI and release by hand`.

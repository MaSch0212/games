# syntax=docker/dockerfile:1
# The web app and the server are built on the build machine's own platform and cross-compiled, so a multi-platform
# build needs no emulation. Versions as in mise.toml.

FROM --platform=$BUILDPLATFORM node:26.14.0-slim AS web
WORKDIR /src
RUN npm install --global pnpm@12.26.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY tsconfig.json vite.config.ts ./
COPY web ./web
# the Bubbles, Hive, Jewels, Escape and Marbles campaigns are kept with the server's level files
COPY server/internal/catalog/data/bubbles.json ./server/internal/catalog/data/bubbles.json
COPY server/internal/catalog/data/hive.json ./server/internal/catalog/data/hive.json
COPY server/internal/catalog/data/escape.json ./server/internal/catalog/data/escape.json
COPY server/internal/catalog/data/hive-legacy.json ./server/internal/catalog/data/hive-legacy.json
COPY server/internal/catalog/data/jewels.json ./server/internal/catalog/data/jewels.json
COPY server/internal/catalog/data/marbles.json ./server/internal/catalog/data/marbles.json
RUN pnpm build

FROM --platform=$BUILDPLATFORM golang:1.27.4-alpine AS server
WORKDIR /src
COPY server/go.mod server/go.sum ./
RUN go mod download
COPY server ./
# the app's version, built into the server: it records when each version first started (What's new dates by it)
COPY package.json /package.json
ARG TARGETOS TARGETARCH
RUN VERSION=$(sed -n 's/^ *"version": *"\([^"]*\)".*/\1/p' /package.json | head -n 1) && test -n "$VERSION" && \
    CGO_ENABLED=0 GOOS=$TARGETOS GOARCH=$TARGETARCH go build -trimpath -ldflags="-s -w -X main.version=$VERSION" -o /out/games-server .

# Node runs the daily-challenge generator (server/internal/daily). The server is a static binary, so Alpine's musl is no
# matter. Runs as root (the owner's choice): any folder mounted to /data is writable without setting permissions up.
FROM node:26.14.0-alpine
LABEL org.opencontainers.image.source="https://github.com/MaSch0212/games"
WORKDIR /app
COPY --from=server /out/games-server ./
COPY --from=web /src/dist ./web
VOLUME /data
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s CMD ["/app/games-server", "-healthcheck"]
ENTRYPOINT ["/app/games-server"]

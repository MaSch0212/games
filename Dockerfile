# syntax=docker/dockerfile:1
# The web app and the server are built on the build machine's own platform and cross-compiled, so a multi-platform
# build needs no emulation. Versions as in mise.toml.

FROM --platform=$BUILDPLATFORM node:26.14.0-slim AS web
WORKDIR /src
RUN npm install --global pnpm@12.26.0
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY tsconfig.json vite.config.ts ./
COPY web ./web
RUN pnpm build

FROM --platform=$BUILDPLATFORM golang:1.27.2-alpine AS server
WORKDIR /src
COPY server/go.mod server/go.sum ./
RUN go mod download
COPY server ./
ARG TARGETOS TARGETARCH
RUN CGO_ENABLED=0 GOOS=$TARGETOS GOARCH=$TARGETARCH go build -trimpath -ldflags="-s -w" -o /out/games-server . \
 && mkdir /out/data

FROM gcr.io/distroless/static-debian12:nonroot
LABEL org.opencontainers.image.source="https://github.com/MaSch0212/games"
WORKDIR /app
COPY --from=server /out/games-server ./
# a new named volume takes over this folder's owner, so the server can write to it
COPY --from=server --chown=nonroot:nonroot /out/data /data
COPY --from=web /src/dist ./web
VOLUME /data
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s CMD ["/app/games-server", "-healthcheck"]
ENTRYPOINT ["/app/games-server"]

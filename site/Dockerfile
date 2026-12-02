# The built Worker, run locally under workerd (Cloudflare's runtime) via `wrangler dev`.
# Build context is the repo root, because the app reads ../docs:
#   docker build -f site/Dockerfile .      (or `make up` / `docker compose up` from site/)
# Debian rather than Alpine: workerd needs glibc, and it won't start without CA certificates.
FROM node:24-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /app/site
COPY site/package.json site/package-lock.json site/.npmrc ./
RUN npm ci

COPY docs /app/docs
COPY site ./
RUN npm run build

# The password arrives at run time as an env var (compose passes it from site/.env), never
# baked into the image. CLOUDFLARE_INCLUDE_PROCESS_ENV hands the container's env to the
# Worker, which keeps the password out of argv: npx and `--var` would print it in logs.
ENV WRANGLER_SEND_METRICS=false CLOUDFLARE_INCLUDE_PROCESS_ENV=true
EXPOSE 8787
CMD ["./node_modules/.bin/wrangler", "dev", "--ip", "0.0.0.0", "--port", "8787"]

# SITE_PASSWORD comes from site/.env (one line: SITE_PASSWORD=...), shared with
# `npm run dev` and docker compose.
-include .env
export

.PHONY: dev build check preview deploy up down

node_modules: package-lock.json
	npm ci
	@touch node_modules

dev: node_modules      ## Vite dev server with hot reload, http://localhost:5173
	npm run dev

build: node_modules
	npm run build

check: node_modules
	npm run check

preview: build         ## The built Worker under workerd, http://localhost:8787
	npx wrangler dev --port 8787 --var "SITE_PASSWORD:$(SITE_PASSWORD)"

deploy: node_modules   ## Build and deploy to Cloudflare Workers (needs `npx wrangler login`)
	npm run deploy

up:                    ## Same as preview, in Docker
	docker compose up --build

down:
	docker compose down

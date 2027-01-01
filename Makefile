.DEFAULT_GOAL := help

COMPOSE := docker compose
EXEC_API := $(COMPOSE) exec web
PNPM := pnpm
MAESTRO := maestro
EAS := pnpm dlx eas-cli@latest

# ---------- meta ----------

help: ## Affiche cette aide
	@printf "\n\033[1mGamestackr — monorepo\033[0m\n\n"
	@printf "\033[1mBootstrap & monorepo\033[0m\n"
	@grep -E '^[a-zA-Z0-9_-]+:.*?## .*$$' $(MAKEFILE_LIST) | grep -E '^(help|install|clean):' \
		| awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-22s\033[0m %s\n", $$1, $$2}'
	@printf "\n\033[1mBackend Django (apps/api)\033[0m\n"
	@grep -E '^api-[a-zA-Z0-9_-]+:.*?## .*$$' $(MAKEFILE_LIST) \
		| awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-22s\033[0m %s\n", $$1, $$2}'
	@printf "\n\033[1mMobile Expo (apps/mobile)\033[0m\n"
	@grep -E '^mobile-[a-zA-Z0-9_-]+:.*?## .*$$' $(MAKEFILE_LIST) \
		| awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-22s\033[0m %s\n", $$1, $$2}'
	@printf "\n\033[1mWeb (apps/web)\033[0m\n"
	@grep -E '^web-[a-zA-Z0-9_-]+:.*?## .*$$' $(MAKEFILE_LIST) \
		| awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-22s\033[0m %s\n", $$1, $$2}'
	@printf "\n\033[1mQualité & types\033[0m\n"
	@grep -E '^(lint|format|format-check|gen-types):.*?## .*$$' $(MAKEFILE_LIST) \
		| awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-22s\033[0m %s\n", $$1, $$2}'
	@printf "\n\033[1mDéploiement (o2switch)\033[0m\n"
	@grep -E '^deploy-[a-zA-Z0-9_-]+:.*?## .*$$' $(MAKEFILE_LIST) \
		| awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-22s\033[0m %s\n", $$1, $$2}'
	@printf "\n"

# ---------- bootstrap ----------

install: ## Installe toutes les deps (api + mobile + workspace)
	@if [ ! -f .env ]; then \
		cp .env.example .env; \
		echo "✓ .env racine créé (credentials MariaDB docker-compose)"; \
	fi
	@if [ ! -f apps/api/.env ]; then \
		cp apps/api/.env.example apps/api/.env; \
		SECRET=$$(python3 -c "import secrets; print(secrets.token_urlsafe(50))"); \
		sed -i.bak "s|change-me-in-real-env|$$SECRET|" apps/api/.env && rm -f apps/api/.env.bak; \
		echo "✓ apps/api/.env créé avec SECRET_KEY générée"; \
	fi
	@if [ ! -f apps/mobile/.env ]; then \
		cp apps/mobile/.env.example apps/mobile/.env; \
		echo "✓ apps/mobile/.env créé"; \
	fi
	@if [ ! -f apps/web/.env ]; then \
		cp apps/web/.env.example apps/web/.env; \
		echo "✓ apps/web/.env créé"; \
	fi
	cd apps/api && uv sync
	$(PNPM) install

# ---------- backend Django ----------

api-build: ## Construit l'image Docker du backend
	$(COMPOSE) build

api-up: ## Démarre web + db
	$(COMPOSE) up -d

api-down: ## Arrête les services
	$(COMPOSE) down

api-restart: api-down api-up ## Redémarre les services

api-logs: ## Logs du service web
	$(COMPOSE) logs -f web

api-ps: ## État des conteneurs
	$(COMPOSE) ps

api-shell: ## Shell Django (ipython)
	$(EXEC_API) python manage.py shell

api-bash: ## Shell bash dans le conteneur web
	$(EXEC_API) bash

api-migrate: ## Applique les migrations
	$(EXEC_API) python manage.py migrate

api-makemigrations: ## Génère les migrations
	$(EXEC_API) python manage.py makemigrations

api-superuser: ## Crée un super-utilisateur
	$(EXEC_API) python manage.py createsuperuser

api-seed: ## Seed le catalogue (100 jeux, franchises, genres élargis)
	$(EXEC_API) python manage.py seed_catalog

api-seed-reset: ## Seed le catalogue après suppression des jeux/franchises existants
	$(EXEC_API) python manage.py seed_catalog --clear

api-test: ## Tests pytest dans le conteneur
	$(EXEC_API) pytest

api-test-cov: ## Tests + couverture HTML
	$(EXEC_API) pytest --cov=apps --cov=core --cov-report=term-missing --cov-report=html

api-lint: ## Ruff lint
	cd apps/api && uv run ruff check .

api-format: ## Ruff format
	cd apps/api && uv run ruff format .

api-check: ## manage.py check --deploy
	$(EXEC_API) python manage.py check --deploy

api-requirements: ## Exporte requirements.txt depuis uv.lock (pour o2switch)
	cd apps/api && uv export --no-dev --no-emit-project --frozen > requirements.txt
	@echo "✓ apps/api/requirements.txt généré ($$(wc -l < apps/api/requirements.txt) lignes)"

deploy-api: ## Déploie apps/api sur o2switch (cf. deploy/o2switch/.env.deploy)
	@bash deploy/o2switch/deploy.sh $(ARGS)

deploy-web: ## Déploie apps/web (SSR Node) sur o2switch
	@bash deploy/o2switch/deploy-web.sh $(ARGS)

# ---------- mobile Expo ----------

mobile-start: ## Démarre Expo dev server
	$(PNPM) --filter mobile start

mobile-ios: ## Démarre Expo + simulateur iOS
	$(PNPM) --filter mobile ios

mobile-android: ## Démarre Expo + émulateur Android
	$(PNPM) --filter mobile android

mobile-test: ## Tests Jest + RNTL
	$(PNPM) --filter mobile test

mobile-e2e: ## Tests E2E Maestro (simulateur ou device requis)
	$(MAESTRO) test apps/mobile/.maestro/

mobile-typecheck: ## tsc --noEmit
	cd apps/mobile && pnpm exec tsc --noEmit

mobile-eas-login: ## Connecte la CLI EAS au compte Expo (interactif, une fois)
	cd apps/mobile && $(EAS) login

mobile-preview: ## Build preview Android (APK, ~10 min) — affiche le lien de download à la fin
	cd apps/mobile && $(EAS) build --profile preview --platform android

mobile-preview-ios: ## Build preview iOS (TestFlight ou ad-hoc — Apple Dev requis)
	cd apps/mobile && $(EAS) build --profile preview --platform ios

mobile-update: ## OTA update sur le canal preview — usage : make mobile-update MSG="fix lib X"
	@if [ -z "$(MSG)" ]; then echo "Usage: make mobile-update MSG=\"description du change\""; exit 1; fi
	cd apps/mobile && $(EAS) update --channel preview --message "$(MSG)"

mobile-builds: ## Liste les derniers builds EAS (preview + production)
	cd apps/mobile && $(EAS) build:list --limit 10

# ---------- web Vite ----------

web-start: ## Démarre Vite dev server (http://localhost:5173)
	$(PNPM) --filter web dev

web-build: ## Build SSR (apps/web/build/{server,client}/)
	$(PNPM) --filter web build

web-build-check: ## Compile et vérifie un bundle SSR isolé avec une API simulée
	GAMESTACKR_SSR_CHECK=1 VITE_API_URL=http://localhost:8000 $(PNPM) --filter web build
	node apps/web/scripts/check-ssr.mjs

web-preview: ## Preview du build production
	$(PNPM) --filter web preview

web-test: ## Tests Vitest + RTL
	$(PNPM) --filter web test

web-typecheck: ## react-router typegen + tsc -b --noEmit
	cd apps/web && pnpm exec react-router typegen && pnpm exec tsc -b --noEmit

# ---------- qualité & types ----------

gen-types: ## Régénère packages/api-types depuis l'OpenAPI du backend
	$(PNPM) gen:api-types

lint: ## Lint global (api + mobile + workspace)
	$(PNPM) check
	$(MAKE) api-lint

format: ## Format global (api + mobile + workspace)
	$(PNPM) format
	$(MAKE) api-format

format-check: ## Vérifie le formatage sans modifier
	$(PNPM) check
	cd apps/api && uv run ruff format --check .

# ---------- nettoyage ----------

clean: ## Supprime conteneurs, volumes et caches
	$(COMPOSE) down -v
	find . -type d -name __pycache__ -not -path '*/node_modules/*' -exec rm -rf {} + 2>/dev/null || true
	find . -type d -name .pytest_cache -exec rm -rf {} + 2>/dev/null || true
	find . -type d -name .ruff_cache -exec rm -rf {} + 2>/dev/null || true
	rm -rf apps/api/htmlcov apps/api/.coverage apps/mobile/.expo

.PHONY: help install \
        api-build api-up api-down api-restart api-logs api-ps api-shell api-bash \
        api-migrate api-makemigrations api-superuser api-seed api-seed-reset \
        api-test api-test-cov api-lint api-format api-check api-requirements deploy-api deploy-web \
        mobile-start mobile-ios mobile-android mobile-test mobile-e2e mobile-typecheck \
        mobile-eas-login mobile-preview mobile-preview-ios mobile-update mobile-builds \
        web-start web-build web-build-check web-preview web-test web-typecheck \
        gen-types lint format format-check clean

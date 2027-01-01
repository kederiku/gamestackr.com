# apps/api — instructions Claude (Django + DRF + uv)

Django 5.2 LTS, Python 3.11, DRF + SimpleJWT, MariaDB 11, structlog, drf-spectacular (OpenAPI), django-unfold (admin). Tout tourne en Docker (`docker-compose.yml` à la racine).

## Commandes (depuis la racine du repo, jamais `cd` ici)

```bash
make api-up / api-down / api-restart
make api-migrate / api-makemigrations
make api-test                 # pytest dans le conteneur
make api-test-cov             # + couverture HTML
make api-lint / api-format    # ruff
make api-shell                # python manage.py shell (ipython)
make api-bash                 # bash dans le conteneur web
make api-seed / api-seed-reset
```

Pour les commandes Django ad-hoc : `make api-bash` puis `python manage.py <cmd>`. Ne pas tenter d'exécuter `manage.py` hors Docker (DB pas accessible).

## Conventions

- **Ruff** (`line-length=100`, py311) — règles `E,W,F,I,UP,B,SIM,DJ,C4,RUF`. `migrations/` et `staticfiles/` exclus.
- **Architecture** : `core/` (settings split base/dev/prod/test, urls), `apps/<nom>/` pour chaque app Django. Créer une app : `python manage.py startapp <nom> apps/<nom>` puis ajouter à `LOCAL_APPS` dans `core/settings/base.py`.
- **Routes versionnées** : tout sous `/v1/...`. Ne pas casser cette convention sans demander.
- **OpenAPI** : drf-spectacular génère le schéma à `/v1/schema/`. Après modif de serializer/viewset, lancer `make gen-types` à la racine pour mettre à jour `packages/api-types`.
- **Logs** : structlog + django-structlog. Pas de `print()`, utiliser `structlog.get_logger(__name__)`.
- **Auth** : SimpleJWT. Endpoints `/v1/auth/token/`, `/v1/auth/web/login/` (cookies httpOnly), `/v1/auth/web/refresh/`. Web ↔ cookies, mobile ↔ Bearer.
- **Historique** : `django-simple-history` actif sur certains modèles, vérifier avant d'en ajouter.
- **Sentry** : SDK chargé en prod uniquement. `SENTRY_RELEASE` injecté via `apps/api/.release` (fichier généré par `deploy/o2switch/deploy.sh`).

## Catalogue

Les modèles et l’administration se répartissent par domaine dans `apps/catalogs/models/` et `apps/catalogs/admin/`. Les imports publics restent `catalogs.models` et `catalogs.admin`. Les fonctions de chemin de fichier citées dans les migrations restent définies dans `models/__init__.py`. Les préchargements des cartes de jeu sont dans `queries/game_cards.py`. Le modèle et la commande de reprise fabriquent leurs variantes via `image_processing.py`.

## Tests

- pytest + pytest-django + factory-boy + respx (mock httpx).
- Pas de mock de la DB : tests d'intégration sur la vraie MariaDB Docker.
- Fixtures dans `conftest.py` au niveau approprié.
- **Factories partagées** dans `testing/factories.py` (`GameFactory`, `CreatorFactory`,
  `PlaylistFactory`, `VideoFactory`) : l'empilement Game → Creator → Playlist → Video
  utilisé par les conftest de favorites / watch_history / streaming / users. Les fixtures
  locales passent leurs valeurs métier explicitement — ne pas mettre de sémantique de
  scénario dans les factories.
- Cible un test isolé : `docker compose exec web pytest path/to/test.py::test_name -xvs` (one-shot). Pour plusieurs runs : `make api-bash` puis `pytest …` à la main (le shell est interactif, ne pas chaîner avec `&&`).

## Exemption de throttle SSR first-party

Le serveur SSR envoie le header `X-Render-Token: <secret>`. Si ce secret correspond à `settings.RENDER_BYPASS_TOKEN`, la requête est exemptée des throttles `AnonRateThrottle` / `UserRateThrottle` / `ScopedRateThrottle` (via `core/throttling.py`, `Exempt*RateThrottle` branchés dans `DEFAULT_THROTTLE_CLASSES`).

Contraintes :
- **Méthodes sûres uniquement** (GET / HEAD / OPTIONS) — un token fuité ne contourne pas les throttles des endpoints en écriture.
- **Inactif si `RENDER_BYPASS_TOKEN` est vide** (défaut sûr — pas de bypass accidentel en dev sans config).
- Le secret est partagé SSR ↔ API via la variable d'env `RENDER_BYPASS_TOKEN` ; ne jamais l'exposer côté navigateur.

Tests de non-régression : `apps/catalogs/tests/test_render_bypass.py`.

## Pièges

- **`make api-test` lance pytest dans le conteneur** — ne pas tenter `pytest` en local (pas de venv synchronisé hors conteneur sauf `uv sync`).
- **Migrations** : toujours `make api-makemigrations` puis revoir le fichier généré avant `make api-migrate`. Ne jamais éditer une migration déjà appliquée en prod.
- **`check --deploy`** doit passer avant un déploiement (`make api-check`).
- **requirements.txt** : généré depuis `uv.lock` via `make api-requirements`, ne pas éditer à la main (lu par o2switch en prod qui n'a pas uv).
- **`SECRET_KEY`** : généré par `make install`. Ne jamais le commiter.

## Déploiement o2switch

```bash
make deploy-api                  # bash deploy/o2switch/deploy.sh
make deploy-api ARGS=--skip-deps # plus rapide si pas de nouvelle dep
```

Le script génère `apps/api/.release` (SHA git court → `SENTRY_RELEASE`), exporte `requirements.txt`, rsync vers le serveur, applique les migrations, redémarre Passenger. Voir `deploy/o2switch/README.md` pour les détails.

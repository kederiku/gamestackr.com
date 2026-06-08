# apps/api — backend Django

API Django 5.2 LTS + DRF + MariaDB 11, exposée sur `:8000`. Authentification JWT, OpenAPI auto-généré.

## Démarrer

```bash
# depuis la racine du monorepo
make install     # crée .env (avec SECRET_KEY) + uv sync
make api-up      # build + start des conteneurs
make api-migrate
make api-superuser
```

Test rapide :

```bash
curl http://localhost:8000/v1/auth/token/ \
  -X POST -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"<mdp>"}'
```

## Endpoints clés

- `/admin/` — admin Django
- `/v1/docs/` — Swagger UI · `/v1/redoc/` · `/v1/schema/` (JSON)
- `/v1/auth/token/` · `/v1/auth/token/refresh/` · `/v1/auth/token/verify/`
- `/v1/me/` — utilisateur courant (protégé, exemple d'app DRF)

## Workflow Django

```bash
make api-bash                           # shell dans le conteneur
> python manage.py startapp <nom> apps/<nom>
# puis ajouter "<nom>" à LOCAL_APPS dans core/settings/base.py

make api-makemigrations                 # après modif d'un model
make api-migrate
make api-test                           # pytest
make api-lint && make api-format        # ruff
```

## Structure

```
core/
├── settings/{base,development,production,test}.py
└── urls.py
apps/
├── users/          # compte, profil, consentements RGPD
├── catalogs/       # jeux, plateformes, genres, taxonomy indexable
├── streaming/      # sources de streaming (liens, disponibilité)
├── watch_history/  # historique de visionnage par utilisateur
└── legal/          # documents légaux versionnés (CGU, confidentialité)
```

`apps/` est sur le `sys.path` Python (cf. `core/settings/base.py`), donc `INSTALLED_APPS = ["users"]` (pas `apps.users`).

## Pièges connus

- **`pytest: not found`** dans le conteneur : l'image est buildée `--no-dev`. Lancer `docker compose exec web uv sync --frozen` une fois.
- **Port 3306 occupé** : un MySQL/MariaDB tourne déjà localement (`brew services stop mariadb` ou `mysql`) ou changer le mapping dans `docker-compose.yml`.
- **Mise en prod** : la config est dev-only. Cf. `core/settings/production.py` — voir notes en haut du fichier avant déploiement.

## Variables d'env

Documentées dans [`.env.example`](.env.example).

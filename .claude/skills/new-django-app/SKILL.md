---
name: new-django-app
description: Scaffold une nouvelle app Django dans apps/api/apps/ (startapp + register dans LOCAL_APPS + urls.py câblé + structure tests/ avec conftest.py). À utiliser quand l'utilisateur dit "crée une nouvelle app Django", "ajoute une app pour X", "scaffold app <nom>", ou commence un domaine métier nouveau côté API.
argument-hint: "[nom-app]"
allowed-tools: Bash(make api-test), Bash(make api-lint), Bash(make api-makemigrations), Bash(make api-migrate), Bash(docker compose exec web python manage.py *), Bash(docker compose exec web mkdir *)
---

# Scaffold d'une nouvelle app Django

Convention du repo : chaque domaine métier vit dans `apps/api/apps/<nom>/`, register dans `LOCAL_APPS` de `core/settings/base.py`, URL incluse depuis `core/urls.py` sous `/v1/`. ⚠️ `core/settings/base.py` fait `sys.path.insert(0, str(BASE_DIR / "apps"))` : les apps s'importent **top-level, sans préfixe `apps.`** (`name = "catalogs"`, `include("catalogs.urls")`).

## 1. Cadrer

Avant de créer l'app, confirmer avec l'utilisateur :
- **Nom de l'app** (singulier ou pluriel selon les apps existantes — `ls apps/api/apps/`). Convention actuelle : pluriel (`catalogs`, `streaming`, `users`).
- **Périmètre métier** en 1-2 lignes (pas une feature isolée, un domaine).
- **Modèles initiaux attendus** (juste le nom, pas le détail — pour ça, agent `api-architect`).
- **Routes exposées** : `/v1/<app>/...`.

## 2. Créer l'app via manage.py

```bash
docker compose exec web mkdir -p apps/<nom>     # sinon Django : « Destination directory doesn't exist »
docker compose exec web python manage.py startapp <nom> apps/<nom>
```

Cela crée `apps/api/apps/<nom>/` avec : `__init__.py`, `admin.py`, `apps.py`, `models.py`, `views.py`, `migrations/__init__.py`, `tests.py`.

## 3. Adapter la structure au pattern du repo

Comparer avec une app existante (`ls apps/api/apps/catalogs/` ou `streaming/`) pour caler. Structure cible typique :

```
apps/<nom>/
├── __init__.py
├── admin.py             # registration Unfold (django-unfold)
├── apps.py              # `name = "<nom>"` nu (cf. ci-dessous)
├── models.py
├── serializers.py       # à créer
├── views.py             # ou views/ si plusieurs modules
├── urls.py              # à créer
├── permissions.py       # si custom
├── filters.py           # si django-filter utilisé
├── migrations/
│   └── __init__.py
└── tests/
    ├── __init__.py
    ├── conftest.py      # fixtures locales à l'app
    └── test_*.py
```

**À supprimer** : `tests.py` (le repo utilise un dossier `tests/`).

**Factories** : pas de `factories.py` par app — les factories factory-boy sont centralisées dans `apps/api/testing/factories.py` (source unique). Y ajouter les factories des nouveaux modèles.

## 4. Vérifier `apps.py`

Le nommage est **sans préfixe** (`sys.path.insert` sur `apps/` dans `base.py` → import top-level). Le `name = "<nom>"` généré par Django est correct tel quel :

```python
# apps/<nom>/apps.py
from django.apps import AppConfig

class <Nom>Config(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "<nom>"
```

Vérifier le pattern exact sur une app existante (`cat apps/api/apps/catalogs/apps.py` → `name = "catalogs"`).

## 5. Register dans `LOCAL_APPS`

Entrées **nues**, sans préfixe `apps.` :

```python
# apps/api/core/settings/base.py
LOCAL_APPS: list[str] = [
    "users",
    "catalogs",
    "streaming",
    "watch_history",
    "favorites",
    "legal",
    "<nom>",            # ← ajouter ici
]
```

## 6. Câbler les URLs

Créer `apps/<nom>/urls.py` :

```python
from django.urls import path
from rest_framework.routers import DefaultRouter

from . import views

router = DefaultRouter()
# router.register(r"<ressource>", views.<Ressource>ViewSet, basename="<ressource>")

urlpatterns = router.urls
```

Inclure depuis `core/urls.py` — le préfixe de ressource vient du `router.register` de l'app, **pas** de `core/urls.py` :

```python
# apps/api/core/urls.py
urlpatterns = [
    # ...
    path("v1/", include("<nom>.urls")),
]
```

Vérifier la convention exacte sur les apps existantes (`grep -n "v1/" apps/api/core/urls.py` → `path("v1/", include("catalogs.urls"))`).

## 7. Créer la base des tests

```bash
mkdir -p apps/api/apps/<nom>/tests
touch apps/api/apps/<nom>/tests/__init__.py
```

Si l'app aura plusieurs fichiers de test partageant des fixtures, créer un `conftest.py` minimal :

```python
# apps/<nom>/tests/conftest.py
import pytest

# Fixtures partagées par les tests de cette app (vide pour l'instant).
```

## 8. Vérifier que tout démarre

```bash
make api-restart                                            # rebuild si nécessaire
docker compose exec web python manage.py check              # check Django
docker compose exec web python manage.py makemigrations --dry-run
make api-test                                               # ne pas casser la suite
```

## 9. Premier modèle (optionnel — sinon, déléguer à `api-architect` + `new-endpoint`)

Si l'utilisateur a déjà cadré, créer un premier modèle simple :

```python
# apps/<nom>/models.py
from django.db import models

class <Modele>(models.Model):
    name = models.CharField(max_length=100)
    slug = models.SlugField(unique=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return self.name
```

Puis migration :

```bash
docker compose exec web python manage.py makemigrations <nom>
docker compose exec web python manage.py migrate
```

## Pièges

- **`name = "apps.<nom>"`** au lieu de `"<nom>"` nu → erreurs d'import à l'exécution, migrations non détectées (le `sys.path.insert` rend les apps importables top-level). **Vérification systématique.**
- **`apps/<nom>/migrations/__init__.py`** oublié → Django ne créera pas les migrations dans ce dossier (il en fera au mauvais endroit).
- **Oublier `LOCAL_APPS`** → Django ne charge pas l'app, aucune migration générée.
- **Oublier l'inclusion dans `core/urls.py`** → 404 sur tous les endpoints de l'app.
- **`tests.py` laissé en plus de `tests/`** → conflit d'import pytest.

## Enchaînement typique

1. `new-django-app` (cette skill) — squelette.
2. Agent `api-architect` — cadrer les modèles, endpoints, permissions.
3. Skill `db-migration` — générer la migration des premiers modèles.
4. Skill `new-endpoint` — implémenter les viewsets / serializers / urls.
5. Agent `test-writer` — couvrir les endpoints.
6. Skill `gen-types` — exposer les types au client.

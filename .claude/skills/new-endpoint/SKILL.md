---
name: new-endpoint
description: Ajoute un nouvel endpoint DRF end-to-end (serializer → viewset → urls → regen types → consumer côté hooks → tests). À utiliser quand l'utilisateur dit "ajoute un endpoint", "expose X dans l'API", "crée un endpoint pour…", ou décrit une feature qui demande une nouvelle URL `/v1/...`.
argument-hint: "[ressource]"
allowed-tools: Bash(make gen-types), Bash(make api-up), Bash(make api-test), Bash(make api-lint), Bash(docker compose exec web pytest *), Bash(git diff *)
---

# Ajouter un endpoint API end-to-end

Le monorepo a une chaîne de propagation stricte : modifier l'API sans regen `api-types` casse le client. Cette skill orchestre les 6 étapes nécessaires.

## 1. Cadrer la spec (avant tout code)

Demander / confirmer avec l'utilisateur :
- **URL** : ressource, verbes, conventions REST (`/v1/<ressource>/`, kebab-case).
- **Versionning** : confirmé `/v1/`.
- **Auth** : public, JWT (mobile), cookie (web), les deux ?
- **Permission** : `IsAuthenticated`, `IsOwner`, custom ?
- **Pagination** : DRF default (LimitOffset / PageNumber) ou custom ?
- **Filtres** : `django-filter` actif sur le repo — réutiliser.
- **Shape de réponse** : champs, optionnels, nested ?

## 2. Implémenter côté Django (`apps/api/apps/<app>/`)

Dans l'ordre :

```
apps/<app>/
├── models.py          # si nouveau modèle → make api-makemigrations + revue
├── serializers.py     # ajouter le serializer (Serializer ou ModelSerializer)
├── views.py           # viewset ou APIView
├── urls.py            # router.register(...) ou path(...)
├── permissions.py     # si custom
└── tests/
    └── test_api_<sujet>.py
```

Bonnes pratiques :
- **`ModelSerializer`** quand on map 1-1 sur un modèle, **`Serializer`** sinon.
- **`@extend_schema`** (`drf-spectacular`) sur les vues qui en ont besoin (descriptions, exemples, params custom). Le schéma OpenAPI doit rester propre.
- **`select_related` / `prefetch_related`** sur les queryset des viewsets dès qu'il y a une relation — éviter le N+1.
- **`structlog.get_logger(__name__)`** pour les logs métier, jamais `print()`.

## 3. Câbler dans `core/urls.py`

L'app doit être listée dans `LOCAL_APPS` de `core/settings/base.py`, et son `urls.py` inclus depuis `core/urls.py` sous `/v1/`. Vérifier les deux avant de tester.

## 4. Tests d'abord ou en parallèle (cf. agent `test-writer`)

Fixtures réelles du repo : `api_client`, `user_alice`, `user_bob` (cf. `apps/api/conftest.py`). Objets métier : factories centralisées dans `apps/api/testing/factories.py` (`from testing.factories import …`).

```python
# apps/<app>/tests/test_api_<sujet>.py
import pytest
from rest_framework.test import APIClient


@pytest.mark.django_db
class TestMyEndpoint:
    def test_returns_200_for_authenticated_user(self, api_client, user_alice):
        api_client.force_authenticate(user=user_alice)
        resp = api_client.get("/v1/my-resource/")
        assert resp.status_code == 200
        assert "results" in resp.json()

    def test_returns_401_unauthenticated(self):
        resp = APIClient().get("/v1/my-resource/")
        assert resp.status_code == 401
```

Lancer ciblé pendant l'itération (one-shot, ne pas chaîner sur `make api-bash` qui ouvre un shell interactif) :
```bash
docker compose exec web pytest apps/<app>/tests/test_api_<sujet>.py -xvs
```

## 5. Régénérer les types partagés

**Étape critique, à ne pas oublier** :

```bash
make gen-types
git diff packages/api-types/    # vérifier la diff
```

Puis **committer le `openapi.ts` régénéré** (gate CI `api-types-drift` — un diff non committé = CI rouge).

Si la diff est vide alors que tu as ajouté un endpoint :
- Conteneur qui sert un schéma périmé (cache 24 h + pas de hot-reload Docker macOS) → `docker compose up -d --force-recreate web` puis relancer.
- Le viewset n'est pas enregistré dans le router.
- Le serializer n'a pas les `fields` déclarés.
- `docker compose exec web python manage.py spectacular --validate --fail-on-warn` pour voir les warnings.

## 6. Câbler le consommateur (web et/ou mobile)

Ajouter le hook à la **sous-factory du domaine** dans `packages/api-client/src/hooks/<domaine>.ts` (ex. `createCatalogHooks` pour les jeux), avec la clé déclarée dans `src/queryKeys.ts` (source unique, partagée avec les loaders SSR) :

```ts
// packages/api-client/src/hooks/<domaine>.ts
import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "../queryKeys";
import type { ApiHooksDeps } from "./deps";

export function createMyDomainHooks({ fetcher }: ApiHooksDeps) {
  function useMyResource(id: string) {
    return useQuery({
      queryKey: queryKeys.myResource.detail(id), // ← clé ajoutée dans queryKeys.ts
      queryFn: () => fetcher<MyResource>(`/v1/my-resource/${id}/`),
    });
  }
  return { useMyResource };
}
```

Puis :
- **Agréger** la sous-factory dans `createApiHooks` (`hooks/index.ts`) — le hook devient disponible immédiatement via l'objet `api` côté web (`import { api } from "@/api/queries"` — surface unique, pas de destructuring) et via l'instance mobile.
- **Mettre à jour les tests de contrat** : `apps/web/src/tests/lib/apiHooksContract.test.ts` **et** `apps/mobile/__tests__/apiHooksContract.test.ts` verrouillent la liste exacte de tous les hooks (`EXPECTED_HOOKS`) — tout nouveau hook doit y être ajouté.

## 7. Validation finale

```bash
make api-lint                 # ruff
make api-test                 # suite complète (ou ciblée)
make web-typecheck            # le client doit compiler avec les nouveaux types
make mobile-typecheck         # idem si conso mobile
make lint                     # global (Biome + ruff)
```

## Bloqueurs typiques

- **Diff `api-types` vide** : router non câblé, ou serializer mal déclaré. Cf. étape 5.
- **`405 Method Not Allowed`** : le viewset ne déclare pas le verbe (manque `create`, `update`…) ou pas mis dans le router.
- **`detail: "Authentication credentials were not provided"`** : tester avec un token / cookie. Mobile = header `Authorization: Bearer <token>`, web = cookie `access_token`.
- **Schéma sale dans Swagger** : ajouter `@extend_schema(...)` pour préciser le contrat.

## Si la spec change après coup

Bumper la version d'URL (`/v2/...`) ou marquer l'ancien endpoint deprecated via `@extend_schema(deprecated=True)` — ne pas casser silencieusement les clients en place.

---
name: debug-api
description: Debug structuré d'un endpoint qui ne se comporte pas comme attendu (logs structlog, schéma OpenAPI, requêtes curl typées avec/sans auth, vérif DB, Sentry). À utiliser quand l'utilisateur dit "l'endpoint X répond mal", "500 sur /v1/…", "ça renvoie autre chose qu'attendu", "le front voit X au lieu de Y", "vérifie pourquoi…".
---

# Debug d'un endpoint API

Méthode : aller du **plus haut niveau** (réponse HTTP, schéma) vers le **plus bas** (DB, logs internes). Ne pas modifier le code avant d'avoir reproduit et compris.

## 0. Cadrer ce qui ne va pas

Demander/confirmer :
- **URL exacte** + verbe.
- **Status code observé** vs attendu.
- **Body de réponse** observé (un extrait, pas tout).
- **Reproduit côté client** (web/mobile) ou directement en cURL ?
- **Récent** (régression liée à un changement) ou **historique** ?

## 1. Backend up ?

```bash
make api-ps
```

Si pas démarré → `make api-up`. Si conteneur unhealthy → `make api-logs` direct.

## 2. Reproduire au plus simple (curl)

```bash
# Endpoint public
curl -i http://localhost:8000/v1/<path>/

# Endpoint protégé — JWT (mobile-like)
TOKEN=$(curl -s -X POST http://localhost:8000/v1/auth/token/ \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"<mdp>"}' | jq -r .access)
curl -i -H "Authorization: Bearer $TOKEN" http://localhost:8000/v1/<path>/

# Endpoint protégé — cookies (web-like)
curl -i -c /tmp/cookies.txt -X POST http://localhost:8000/v1/auth/web/login/ \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"<mdp>"}'
curl -i -b /tmp/cookies.txt http://localhost:8000/v1/<path>/
```

Comparer **status + headers + body** à l'attendu.

## 3. Schéma OpenAPI = source de vérité

```bash
curl -s http://localhost:8000/v1/schema/ | jq '.paths."/v1/<path>/"'
```

Vérifier :
- L'endpoint est bien exposé.
- Le schéma de réponse correspond à ce que le front attend.
- Les paramètres acceptés (query, path, body).

UI : `http://localhost:8000/v1/docs/` (Swagger) ou `/v1/redoc/`.

## 4. Logs structurés (structlog)

```bash
make api-logs                          # follow stdout du conteneur web
make api-logs | grep <ressource>       # filtrer
```

Reproduire la requête en parallèle pour voir les logs liés. structlog émet en JSON — `jq` pour parser :

```bash
make api-logs 2>&1 | grep -F '"event":' | jq .
```

Champs typiques : `event`, `view`, `user_id`, `status_code`, `request_id`. Si un `request_id` est dans la réponse (header `X-Request-ID`), grep dessus dans les logs pour isoler la requête.

## 5. Plonger dans le code

Ouvrir le viewset / la vue :

```bash
# Trouver le viewset depuis l'URL
Grep -rn "<path>" apps/api/apps/<app>/urls.py
# Puis ouvrir views.py + serializers.py
```

Points à vérifier :
- **Queryset** : `select_related`/`prefetch_related` corrects ? Filtre `get_queryset()` applique-t-il bien la portée user (sécurité = ne pas leaker la donnée d'un autre user) ?
- **Permissions** : `permission_classes = [...]` matche le cas d'usage ?
- **Serializer** : tous les champs présents dans `fields` ? `read_only` / `write_only` cohérents ? `SerializerMethodField` ne crashe pas sur un None ?
- **Pagination** : si le front attend `{ count, next, previous, results }`, vérifier que la vue paginate. ViewSet → oui par défaut, APIView → non.

## 6. Inspecter la DB

```bash
make api-shell              # ouvre python manage.py shell (ipython) dans le conteneur
# ou pour du one-shot non-interactif :
docker compose exec web python manage.py shell -c "<code>"
```

```python
from apps.<app>.models import MyModel
MyModel.objects.filter(...).explain()       # voir le plan SQL
MyModel.objects.filter(...).count()         # combien de rows ?
MyModel.objects.filter(...).query           # SQL généré
```

Si suspicion N+1 :

```python
from django.db import connection, reset_queries
reset_queries()
# ... appel de la vue / queryset ...
print(len(connection.queries), "queries")
for q in connection.queries[:5]:
    print(q["sql"][:200])
```

Sinon, `django-silk` est installé en dev — UI à `http://localhost:8000/silk/` pour profiler.

## 7. Tester en isolation

Écrire un test qui reproduit (cf. agent `test-writer`) :

```python
def test_returns_expected_shape(...):
    client = APIClient()
    client.force_authenticate(user=...)
    resp = client.get("/v1/<path>/")
    assert resp.status_code == 200
    assert resp.json()["<champ_qui_manque>"] == ...
```

Un test rouge isolé = bug confirmé + non-régression future garantie.

## 8. Sentry (prod uniquement)

Si l'erreur arrive en prod mais pas en dev :
- Vérifier Sentry pour l'event correspondant — stacktrace, breadcrumbs, contexte user.
- `SENTRY_RELEASE` = SHA git court de la version déployée → utile pour bisecter.
- En dev, Sentry est désactivé par défaut. Pour le tester : démarrer avec `SENTRY_ENVIRONMENT=development` + DSN configuré.

## 9. Côté client (web/mobile)

Si l'API renvoie bien la donnée mais le client voit autre chose :

```bash
# DevTools → Network → la requête, comparer Request/Response Headers
# React Query DevTools si activé → voir le cache stocké
```

Points typiques :
- **Cache React Query périmé** : `queryKey` mal invalidé après mutation. Vérifier `invalidateQueries`.
- **Cookie pas envoyé** (web) : `credentials: "include"` manquant ou CORS misconfig.
- **Token expiré silencieusement** (mobile) : refresh non câblé → 401 sans retry.
- **Types périmés** (`@gamestackr/api-types`) : `make gen-types` puis restart TS server.

## Bloqueurs / quand escalader

- **Crash sans stacktrace** → vérifier `make api-logs` au moment du crash. Si vraiment muet, augmenter le verbose : `LOG_LEVEL=DEBUG` dans `.env`, restart.
- **DB lente / locks** : ouvrir une transaction longue n'est pas exclu ; `SHOW PROCESSLIST` côté MariaDB (`docker compose exec web python manage.py dbshell`).
- **Comportement inconsistant entre 2 appels** : suspecte un état partagé (cache Redis, session, signal Django…). Tracer avec `request_id`.
- **Ça marche en local mais pas en prod** : différence `core/settings/production.py` vs `development.py` à investiguer (debug=False, CORS, ALLOWED_HOSTS, middleware actif…).

## Avant de proposer un fix

- Le bug est **reproduit** localement.
- Tu peux décrire la **cause** en une phrase.
- Tu as un **test rouge** qui passe au vert avec le fix.
- Le **scope du fix** est minimal — pas de refacto d'opportunité.

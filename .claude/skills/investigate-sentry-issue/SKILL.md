---
name: investigate-sentry-issue
description: Investigue un événement / une issue Sentry — relier le SHA de release au commit Git, reproduire localement, identifier la cause, proposer fix + non-régression. Sentry est wired sur apps/api (sentry-sdk[django]) avec SENTRY_RELEASE injecté par le script de déploiement. À utiliser quand l'utilisateur dit "regarde cette issue Sentry", "qu'est-ce qui crashe en prod", "il y a une erreur dans Sentry, peux-tu…", "trouve la cause de l'event X", "fix le crash signalé par Sentry".
---

# Investiguer une issue Sentry

Sentry est intégré côté API (`sentry-sdk[django]`) avec `SENTRY_RELEASE` = SHA Git court de la version déployée. Cette skill structure l'investigation pour aller de l'event → cause → fix.

## 1. Récupérer le contexte de l'event

Demander à l'utilisateur (ou récupérer depuis le lien) :
- **Lien Sentry** ou ID de l'event/issue.
- **Release** (SHA git court — colonne "Release" dans l'UI).
- **Environnement** (`production`, `staging` ?).
- **First seen / last seen** + nombre d'occurrences.
- **Stacktrace** complet (fichier, ligne, frame).
- **Breadcrumbs** principaux (HTTP requests, queries SQL, navigation).
- **Contexte user** (anonymisé : id, est-il authentifié).
- **Tags / extra** (URL touchée, méthode HTTP, payload partiel).

Si l'utilisateur n'a que le lien, demander un screenshot ou copier-coller du stacktrace + breadcrumbs.

## 2. Bisecter via le SHA release

```bash
# Le SHA short de Sentry pointe le commit déployé au moment du crash
git log --oneline --all | grep ^<SHA-short>          # confirmer l'existence
git show <SHA-short>                                  # voir le contenu du commit
git log --oneline <SHA-short>..HEAD                   # commits depuis le crash (a-t-il déjà été fixé ?)
git log --oneline <SHA-short> | head -20              # contexte récent avant le crash
```

Si le SHA n'est pas dans `git log` :
- Branche pas pull → `git fetch --all`.
- Release tagué pas synchro → vérifier `git tag --contains <SHA>`.
- Fichier `apps/api/.release` est généré par `deploy/o2switch/deploy.sh` au build : la valeur peut être obsolète, prendre la version Sentry.

## 3. Localiser le code à risque

Depuis le stacktrace, ouvrir le fichier à la version du SHA Sentry (pas HEAD) :

```bash
git show <SHA-short>:apps/api/apps/<app>/views.py | head -80
# ou pour ouvrir directement le frame (blamer la révision déployée, pas HEAD) :
git blame <SHA-short> -L <ligne-1>,<ligne+5> -- apps/api/apps/<app>/views.py
```

Si le code a été modifié depuis :
```bash
git log -p -- apps/api/apps/<app>/views.py | head -200    # historique du fichier
```

## 4. Reproduire localement

### a. Recréer les conditions du crash

Identifier dans les breadcrumbs :
- **URL + méthode + params** → tenter un curl identique.
- **User context** → identifier un user de test équivalent (anonymous, authenticated, staff).
- **Payload** → reproduire si POST.
- **State DB** → si une fixture spéciale est requise (objet supprimé, état rare), créer dans `make api-shell`.

```bash
# Exemple : un crash sur GET /v1/playlists/<id>/ avec un user non-owner
make api-up
# … créer un user + une playlist d'un autre user via le shell
curl -i -b /tmp/cookies.txt http://localhost:8000/v1/playlists/<id>/
```

### b. Confirmer l'erreur

Lancer `make api-logs` en parallèle pour voir la trace exacte dans le conteneur. Si l'erreur ne se reproduit pas :
- L'env prod diffère (paramètre, middleware actif uniquement en prod, settings différents).
- Le bug est lié à une donnée spécifique non présente en local.
- C'est une race condition.

Comparer `core/settings/development.py` et `core/settings/production.py` pour les différences clés (DEBUG, ALLOWED_HOSTS, middleware, CACHE backend, etc.).

## 5. Identifier la cause

Patterns typiques :

| Symptôme stacktrace | Cause probable |
|---|---|
| `IntegrityError` sur INSERT/UPDATE | Contrainte DB violée — race condition ou validation manquante côté code. |
| `Model.DoesNotExist` non catché | `get(pk=…)` sur une ressource supprimée — utiliser `get_object_or_404` ou guard. |
| `AttributeError: 'NoneType' object has no attribute 'X'` | Champ optionnel, faut un guard ou un `select_related` qui charge la relation. |
| `KeyError` dans serializer | Champ supposé présent dans payload mais absent — ajouter validation. |
| `MultipleObjectsReturned` | Filtre non strict, attendre 0 ou 1, en reçoit plusieurs. |
| `OperationalError: server has gone away` | Connexion DB longue / pool mal configuré. |
| Timeout sur view | Query lente (N+1), externe (httpx) sans timeout configuré, ou loop infinie. |
| `RecursionError` | Cycle de signaux Django, ou helper récursif sans condition d'arrêt. |
| `PermissionDenied` qui ne devrait pas arriver | Permission DRF mal configurée, ou queryset non scopée. |

## 6. Vérifier que ce n'est pas déjà fixé

```bash
git log --oneline --since="<first-seen-date>" -- apps/api/apps/<app>/
```

Si un commit ressemble au fix, vérifier qu'il est déployé (`git log --oneline <SHA-current-deploy>..HEAD` → vide si déployé). Si oui : signaler à l'utilisateur que c'est déjà résolu et qu'il faut juste **resolve l'issue dans Sentry**.

## 7. Proposer un fix

Une fois la cause confirmée, suivre le pattern :

````markdown
## Cause
[1-3 phrases : ce qui se passe et pourquoi]

## Fix proposé
```diff
- ancien code (fichier:ligne)
+ nouveau code
```

## Test de non-régression
[Test à ajouter pour que ce crash spécifique ne revienne pas]

## Plan
1. Implémenter le fix.
2. Ajouter le test (cf. agent `test-writer`).
3. Vérifier `make api-test` vert.
4. `make api-lint`.
5. Commit `fix(api): <description>` — utiliser le format conventional commit.
6. Skill `pr-prep` pour ouvrir la PR.
7. Une fois mergé + déployé : revenir dans Sentry et **Resolve in next release** sur l'issue.
````

## 8. Cas particuliers

### Issue avec breadcrumbs uniquement (pas de stacktrace exploitable)

Frame "raw" dans une lib externe : remonter dans les breadcrumbs jusqu'à la dernière frame applicative (chemin `apps/...`). Si vraiment opaque, instrument le code avec un breadcrumb manuel + redeploy pour catcher la prochaine occurrence :

```python
import sentry_sdk
sentry_sdk.add_breadcrumb(category="<feature>", message="...", data={"key": value})
```

### Issue sporadique non reproductible

- Vérifier les tags Sentry : URL, browser, OS, user-agent. Quelque chose ressort ?
- Vérifier la corrélation avec des déploiements (`SENTRY_RELEASE` filter).
- Ajouter du contexte (`sentry_sdk.set_context(...)`) pour la prochaine occurrence.

### Issue qui n'apparaît qu'en prod, jamais en dev/staging

- **Settings différents** : `DEBUG=False` change le comportement (templates compilés, erreurs masquées). Tester `DEBUG=False` en local.
- **Données différentes** : prod a un volume / des cas que dev n'a pas. Snapshot DB ?
- **Charge** : race condition seulement sous charge réelle.
- **Cache Redis** : prod a un cache actif, dev peut-être pas (`django-redis` activé dans `core/settings/`).

### False positive (event Sentry pour un comportement attendu)

Ex. : 404 logué comme exception. Le filtre existe déjà : `_sentry_before_send` dans `apps/api/core/settings/base.py` ignore les exceptions listées dans `_SENTRY_IGNORED_EXCEPTIONS`. **Ajouter le nom de l'exception à cette liste** (pas de nouveau `before_send`) :

```python
# apps/api/core/settings/base.py
_SENTRY_IGNORED_EXCEPTIONS = (
    # ...existantes...
    "MonExceptionAttendue",   # ← ajouter ici (nom de classe, str)
)
```

## Anti-patterns

- **Fix sans reproduction** : "ça devrait marcher" sans avoir vu le crash en local = risque élevé de fix qui ne fix rien.
- **`try/except: pass`** pour faire taire l'erreur — soit on gère, soit on laisse remonter. Faire taire = perdre la visibilité.
- **Refacto opportuniste** dans le fix : scope minimal. Le refacto va dans une PR à part.
- **Pas de test de non-régression** : le crash peut revenir avec une autre formulation. Test obligatoire sauf cas trivial évident.
- **Resolve dans Sentry sans déployer** : marquer Resolved alors que le fix n'est pas en prod. Utiliser "Resolve in next release" qui rouvre automatiquement si l'issue réapparaît dans une nouvelle release.

## Enchaînement typique

1. `investigate-sentry-issue` (cette skill) — investigation + cause.
2. Agent `test-writer` — test de non-régression.
3. Implémenter le fix.
4. Skill `pr-prep` — ouvrir la PR.
5. Après déploiement (skill `deploy-checklist`) : marquer l'issue Sentry "Resolved in <SHA>".

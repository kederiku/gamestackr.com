---
name: run-tests
description: Lance les tests pertinents pour les fichiers modifiés (API/web/mobile) et fait remonter les échecs. À utiliser après une série d'édits, quand l'utilisateur dit "lance les tests", "vérifie que ça passe", "teste les changements", ou avant de committer.
allowed-tools: Bash(make api-test*), Bash(make web-test), Bash(make web-typecheck), Bash(make mobile-test), Bash(make mobile-typecheck), Bash(make lint), Bash(git diff *), Bash(pnpm --filter * test*), Bash(docker compose exec web pytest *)
---

# Lancer les tests ciblés par les modifs

Trois suites distinctes selon la surface touchée. Toujours préférer **un test ciblé** à la suite complète quand on connaît le scope.

## Décider quoi lancer

```bash
git diff --name-only HEAD            # ou git diff --name-only main...HEAD pour la branche
```

- Fichier sous `apps/api/` → suite Python.
- Fichier sous `apps/web/` → suite web.
- Fichier sous `apps/mobile/` → suite mobile.
- Fichier sous `packages/api-client/` ou `packages/constants/` (ou `packages/utils/`) → suites web **ET** mobile (typecheck + tests des deux consommateurs).
- Modification d'un serializer/viewset → relancer `make gen-types` puis tester web ET mobile (consommateurs).
- Modification de `packages/api-types/` → typecheck web + mobile (cf. skill `gen-types`).

## API (Django + pytest)

```bash
# Suite complète (dans le conteneur Docker)
make api-test

# Test ciblé — one-shot non-interactif (ne pas chaîner sur make api-bash qui est interactif)
docker compose exec web pytest apps/users/tests/test_me.py::test_me_authenticated_returns_user -xvs
docker compose exec web pytest -k <pattern> -xvs                  # par pattern de nom

# Test ciblé en mode interactif (utile si on enchaîne plusieurs runs)
make api-bash
# puis dans le shell : pytest apps/users/tests/test_me.py::test_me_authenticated_returns_user -xvs

# + couverture
make api-test-cov         # → apps/api/htmlcov/
```

Le backend doit tourner (`make api-up`). Pytest tourne dans le conteneur web — pas en local hors `uv sync`.

## Web (Vitest + RTL + MSW)

```bash
make web-test                                        # suite complète
pnpm --filter web test src/tests/routes/login.test.tsx   # ciblé
pnpm --filter web test:watch                         # watch mode
make web-typecheck                                   # tsc -b --noEmit
```

## Mobile (Jest + RNTL)

```bash
make mobile-test                                       # suite complète
pnpm --filter mobile test __tests__/register.test.tsx   # ciblé
pnpm --filter mobile test:watch                        # watch mode
make mobile-typecheck                                  # tsc --noEmit
```

## Procédure standard après une série de modifs

1. Identifier les surfaces touchées (cf. `git diff --name-only`).
2. **Typecheck** la/les surface(s) → rapide, attrape les erreurs de signature.
3. **Tests** ciblés → confirmer comportement.
4. **`make lint`** → Biome + ruff.
5. Si tout passe : signaler à l'utilisateur le résumé (X tests passés, lint clean). Ne pas committer sauf demande explicite.

## En cas d'échec

- **Toujours montrer la sortie d'erreur** à l'utilisateur, ne pas la résumer.
- **Ne pas désactiver** un test pour le faire passer. Comprendre la cause.
- **Snapshot obsolète** (Jest/Vitest) : confirmer avec l'utilisateur avant de mettre à jour.

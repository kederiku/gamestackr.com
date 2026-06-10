---
name: pr-prep
description: Prépare une PR — état branche, gates qualité (lint/typecheck/tests par surface touchée), CHANGELOG, génération du titre + description en suivant le style du repo, ouverture via gh. À utiliser quand l'utilisateur dit "ouvre une PR", "prépare la PR", "j'ai fini, fais la PR", "checklist avant PR".
allowed-tools: Bash(gh pr list *), Bash(gh pr checks *), Bash(gh pr view *), Bash(make api-test), Bash(make api-lint), Bash(make api-check), Bash(make web-test), Bash(make web-typecheck), Bash(make mobile-test), Bash(make mobile-typecheck), Bash(make lint)
---

# Préparer une PR propre

L'objectif : que la PR soit mergeable du premier coup et lisible pour le reviewer. **Ne pas ouvrir tant que les gates ne sont pas verts** sauf si l'utilisateur dit explicitement "draft".

## 1. État de la branche

```bash
git status
git branch --show-current
git log --oneline main..HEAD            # commits inclus
git diff --name-only main...HEAD        # fichiers touchés
gh pr list --head $(git branch --show-current)   # une PR existe déjà ?
```

Bloqueurs immédiats :
- Working tree dirty → demander à l'utilisateur s'il veut commit / stash / discard.
- Branche = `main` → erreur, créer une branche : `git switch -c feat/<sujet>` (suivre nommage observé : `feat/`, `fix/`, `refactor/`, `chore/`, `docs/`, `test/`).
- PR déjà ouverte sur la branche → demander si push d'un nouveau commit ou nouvelle PR.

## 2. Identifier les surfaces touchées

Mapper les fichiers modifiés vers les surfaces :

| Préfixe fichier | Surface | Gates à lancer |
|---|---|---|
| `apps/api/` | API Django | `make api-lint` + `make api-test` + `make api-check` |
| `apps/web/` | Web | `make web-typecheck` + `make web-test` + `make lint` |
| `apps/mobile/` | Mobile | `make mobile-typecheck` + `make mobile-test` + `make lint` |
| `packages/api-types/` | Types partagés | `make web-typecheck` + `make mobile-typecheck` |
| `packages/api-client/` | Hooks partagés | `make web-typecheck` + `make web-test` + `make mobile-typecheck` + `make mobile-test` |
| `packages/constants/` | Constantes | `make web-typecheck` + `make mobile-typecheck` |
| `infra/`, `deploy/`, `docker-compose.yml` | Infra | Revue manuelle + `make api-up` minimum |
| `Makefile`, `pnpm-workspace.yaml`, `biome.json` | Tooling | `make lint` + smoke test impacté |

Si touche `apps/api/` **avec serializer/viewset** → `make api-up && make gen-types` puis `git diff --exit-code packages/api-types/` doit être vide ; sinon committer le `openapi.ts` régénéré (gate CI `api-types-drift`).

## 3. Lancer les gates

Exécuter en parallèle quand possible, mais **toujours en local** (la CI peut différer subtilement) :

```bash
# Choisir selon les surfaces touchées
make api-test                # si apps/api/
make api-lint                # si apps/api/
make web-test                # si apps/web/
make web-typecheck           # si apps/web/
make mobile-test             # si apps/mobile/
make mobile-typecheck        # si apps/mobile/
make lint                    # global (Biome + ruff) — toujours
```

**Tout doit être vert.** Si un gate échoue, signaler à l'utilisateur, ne pas tenter de bypasser.

## 4. CHANGELOG

Plusieurs CHANGELOG dans le repo (`apps/api/CHANGELOG.md`, `apps/web/CHANGELOG.md`, `apps/mobile/CHANGELOG.md`) gérés par release-please. **En général tu n'as pas à les modifier à la main** — release-please les met à jour à partir des commits conventionnels.

Vérifier juste que les **commit messages suivent la convention** (`feat(web): …`, `fix(api): …`) — c'est ça qui pilote release-please.

Cas où **modifier manuellement** un CHANGELOG :
- Note manuelle pour un breaking change → ajouter dans le CHANGELOG concerné, section `Unreleased`.
- L'utilisateur le demande explicitement.

## 5. Générer titre et description

**Titre** (< 70 chars, conventional commit) :
```
feat(web): rich metadata on game detail page
fix(api): handle 404 on playlist visibility check
refactor(api-client): consolidate query keys
```

**Description** :

```markdown
## Summary
<1-3 puces — le "quoi" et le "pourquoi">

## Changes
- <fichier ou surface> : <ce qui change concrètement>
- <fichier ou surface> : ...

## Test plan
- [ ] `make api-test` ✅
- [ ] `make web-typecheck` ✅
- [ ] `make web-test` ✅
- [ ] Smoke test manuel : <scénario clé à vérifier en preview / dev>

## Notes / décisions
<choix non triviaux, alternatives écartées, follow-ups éventuels — facultatif>

🤖 Generated with [Claude Code](https://claude.com/claude-code)
```

Adapter le test plan à ce qui a réellement été lancé.

## 6. Push + ouverture de la PR

```bash
# Push (créer l'upstream si nouvelle branche)
git push -u origin HEAD

# Ouvrir la PR
gh pr create --title "..." --body "$(cat <<'EOF'
...
EOF
)"
```

Si l'utilisateur veut **draft** : ajouter `--draft`.

## 7. Vérifications post-création

```bash
gh pr view --web                   # ouvrir dans le navigateur (optionnel)
gh pr checks                       # statut CI
```

Si la CI échoue mais que les tests locaux passaient → vérifier les différences d'env (Node version, services manquants en CI, etc.).

## Anti-patterns

- **Push direct sur `main`** : refus catégorique sans demande explicite + raison.
- **`--no-verify`** : jamais, sauf demande explicite de l'utilisateur. Les hooks pre-commit sont là pour une raison.
- **Force push** sur une branche partagée : confirmer avec l'utilisateur (et utiliser `--force-with-lease` au minimum).
- **PR énorme** (> 1000 lignes modifiées) sans raison : suggérer un split — un refacto + une feature dans la même PR rend la review impossible.
- **Mention `Co-Authored-By: Claude`** : suivre l'instruction projet (toujours présent dans les messages de commit, mais **pas** dans le titre de PR).
- **Description vide ou copier-coller du diff** : la PR doit expliquer le pourquoi.

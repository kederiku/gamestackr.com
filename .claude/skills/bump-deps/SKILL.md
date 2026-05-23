---
name: bump-deps
description: Met à jour des dépendances (pnpm pour TS/JS, uv pour Python) en isolant les bumps risqués et en vérifiant le projet à chaque étape. À utiliser quand l'utilisateur dit "bump dependencies", "mets à jour X", "passe à Expo SDK Y", "upgrade React", "audit deps", ou demande un upgrade de version.
---

# Mettre à jour les dépendances en sécurité

Le monorepo a deux écosystèmes :
- **pnpm** (workspaces) pour `apps/web`, `apps/mobile`, `packages/*`.
- **uv** pour `apps/api` (Python 3.11).

**Règle d'or** : un seul écosystème + un seul groupe (mineur OU majeur OU peer-impacting) par PR. Sinon, en cas d'échec, impossible de bisecter.

## Avant de toucher quoi que ce soit

```bash
git status --porcelain        # working tree doit être propre
git switch -c chore/bump-<scope>
```

## pnpm — TS/JS

### 1. Voir ce qui est outdated

```bash
pnpm outdated -r                         # tout le workspace
pnpm outdated --filter web               # ciblé
```

### 2. Bumper

| Type de bump | Commande | Risque |
|---|---|---|
| **Patch** (x.y.**Z**) | `pnpm up -r` | Très faible. OK en batch. |
| **Minor** (x.**Y**.0) | `pnpm up -r --latest --filter <pkg>` (1 par 1) | Modéré. Lire le changelog. |
| **Major** (**X**.0.0) | `pnpm up -r --latest <package>` (toujours seul) | Élevé. Lire le guide de migration officiel. |
| **Peer-critical** (React, TS, Expo SDK, Vite) | Bump dédié + PR isolée | Très élevé. |

### 3. Vérifier le pinning React (override)

`package.json` racine override `react` / `react-dom` / `react-test-renderer` à `19.2.0`. Si tu bumpes React, mettre à jour les 3 overrides **en même temps**.

### 4. Tester immédiatement

```bash
pnpm install
make web-typecheck
make web-test
make mobile-typecheck
make mobile-test
make lint
```

### 5. Cas spécifiques

- **Expo SDK** (`expo`, `expo-*`, `react-native`) : suivre le guide de release Expo, utiliser `pnpm dlx expo install --check` puis `pnpm dlx expo install --fix`. Tester un build EAS preview avant de merger (`make mobile-preview`).
- **Vite / @vitejs/plugin-react** : vérifier la config `vite.config.ts`, lancer `make web-build` (pas juste typecheck).
- **Tailwind 4** : breaking changes par mineure encore possibles à ce stade — lire le changelog systématiquement.
- **TypeScript** : un bump TS peut révéler des erreurs latentes. Lancer `make web-typecheck` + `make mobile-typecheck` avant de claim "ça marche".
- **TanStack Query** : breaking changes fréquents entre majeures (v4 → v5 par ex). Lire la migration guide.

## uv — Python (apps/api)

### 1. Voir ce qui est outdated

```bash
cd apps/api
uv tree --outdated
```

### 2. Bumper

```bash
# Toutes deps (sûr pour patch/minor uniquement)
uv sync --upgrade

# Une dep ciblée
uv sync --upgrade-package django

# Bump explicite (modifier pyproject.toml)
# puis :
uv sync
```

**Toujours commit `uv.lock` avec `pyproject.toml`**.

### 3. Tester

```bash
make api-up                  # le conteneur réutilise le lockfile au build
make api-build               # si bump de Django/dependencies bas niveau, rebuild
make api-migrate             # certaines bumps Django nécessitent une migration
make api-test                # suite complète
make api-lint                # ruff peut changer de règles par défaut
make api-check               # check --deploy
```

### 4. Régénérer requirements.txt

`requirements.txt` est lu en prod par o2switch (pas d'uv là-bas). À régénérer après chaque bump :

```bash
make api-requirements        # uv export → apps/api/requirements.txt
git diff apps/api/requirements.txt
```

### 5. Cas spécifiques

- **Django LTS** : rester sur 5.2 LTS sauf décision explicite. Une bump majeure (5.2 → 6.x) est un projet à part entière.
- **DRF / drf-spectacular** : peut casser la génération OpenAPI → lancer `make gen-types` et `make web-typecheck` après bump.
- **MariaDB driver** (`pymysql`) : tester un cycle migrate/seed complet.
- **Sentry SDK** : tester le tracking en dev (un endpoint qui crashe doit remonter).
- **pillow / pillow-avif-plugin** : peut casser le traitement d'images → tester upload + transformation si la feature existe.

## Auditer la sécurité

```bash
pnpm audit --prod                          # vulnérabilités JS
cd apps/api && uv pip list --outdated      # Python
```

Pour les vulnérabilités critiques, créer une PR dédiée et la prioriser.

## Bloqueurs / quand annuler

- **Tests qui cassent en cascade** sans piste claire → `git reset --hard` (sur la branche bump uniquement) et bumper plus finement.
- **Bump major qui casse un peer (Expo SDK)** → ouvrir le guide de migration officiel, ne pas improviser.
- **`pnpm-lock.yaml` diff énorme** sur un bump patch → suspect, vérifier le `pnpm-workspace.yaml` n'a pas bougé par accident.
- **`uv.lock` non régénéré** après modif `pyproject.toml` → le déploiement va utiliser une version inattendue.

## Workflow PR

- Branche : `chore/bump-<scope>` (ex: `chore/bump-react-19.2`, `chore/bump-django-5.2.5`).
- Titre PR : `chore(deps): bump <X> to <version>`.
- Description : changelog upstream principal, raison du bump (sécu / feature / nettoyage), surfaces testées.

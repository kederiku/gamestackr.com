---
name: reset-local-env
description: Recover d'un état local cassé — caches (Vite, Metro, pnpm, ruff, pytest, biome), conteneurs Docker (web + db), pnpm-lock incohérent, types périmés. Procédure graduée (du moins destructif au plus) pour identifier ce qu'il faut vraiment reset. À utiliser quand l'utilisateur dit "mon env est cassé", "ça marche plus localement", "Vite hot reload bizarre", "Metro crash", "Docker fait n'importe quoi", "j'ai du résidu de l'ancienne version", "clean install".
---

# Recover d'un environnement local cassé

**Règle** : commencer par le moins destructif. Reset un cache est gratuit. `make clean` détruit les volumes DB → besoin de re-seed. Le but n'est PAS d'aller tout de suite au `make clean`, mais d'identifier la couche qui pose problème.

## 1. Diagnostiquer avant de reset

Symptôme → couche probable :

| Symptôme | Couche probable |
|---|---|
| Vite : "module not found" sur un fichier qui existe | Cache Vite |
| Vite : import qui résout vers une ancienne version d'un workspace | `node_modules` pnpm + Vite cache |
| Vitest : "ReferenceError" sur une dep nouvellement bumpée | Cache vitest / vite |
| Metro : "Unable to resolve module" sur un fichier valide | Cache Metro |
| Expo : `.env` modifié mais l'app voit l'ancienne valeur | Metro pas redémarré |
| `pnpm install` : "workspace package not found" | pnpm-lock désynchro / pnpm-store corrompu |
| `make api-up` : conteneur unhealthy, logs DB OK | Migration DB en attente OU code Python pas rebuild |
| API renvoie 500 sur tout depuis un bump deps Python | Image Docker pas rebuild après modif `pyproject.toml` |
| `make web-typecheck` : erreurs sur des types qui devraient exister | `packages/api-types/` pas regen OU TS server IDE périmé |
| `make api-test` : DB locks, FK errors weirdos | DB locale corrompue (migration interrompue) |
| Hot reload qui ne marche plus | Cache du watcher (Vite/Metro/django-runserver) |
| ruff / biome run mais leurs caches sont obsolètes | `.ruff_cache`, `.biomecache` |

## 2. Reset niveau 1 — caches uniquement (gratuit, sûr)

```bash
# Caches Python
find . -type d -name __pycache__ -not -path '*/node_modules/*' -exec rm -rf {} + 2>/dev/null
find . -type d -name .pytest_cache -exec rm -rf {} + 2>/dev/null
find . -type d -name .ruff_cache -exec rm -rf {} + 2>/dev/null
find . -type d -name .mypy_cache -exec rm -rf {} + 2>/dev/null

# Caches TS / outils
find . -type d -name .biomecache -not -path '*/node_modules/*' -exec rm -rf {} + 2>/dev/null
find . -name '*.tsbuildinfo' -not -path '*/node_modules/*' -delete

# Caches Vite (le cache par défaut vit dans node_modules/.vite)
rm -rf apps/web/node_modules/.vite

# Caches Vitest
rm -rf apps/web/coverage

# Cache Metro (Expo)
rm -rf apps/mobile/.expo apps/mobile/.metro-health-check*
# Au prochain `make mobile-start`, ajouter --clear pour purger le cache Metro :
#   pnpm --filter mobile start -- --clear
```

Relancer ensuite :
```bash
make web-typecheck       # ou la cible problématique
```

## 3. Reset niveau 2 — node_modules (gênant mais sûr)

À faire si après niveau 1 ça coince encore, surtout sur des problèmes de résolution de modules ou un workspace désynchronisé.

```bash
# Supprimer tous les node_modules (root + workspaces)
find . -name node_modules -type d -prune -exec rm -rf {} +

# Vérifier qu'on a pas perdu de fichier source par erreur
git status --porcelain | grep -v '^??' | head        # doit être vide (ou attendu)

# Réinstaller
pnpm install
```

Cas du **`pnpm-store` corrompu** (rare, mais symptôme : `EINTEGRITY` ou install qui ne progresse pas) :
```bash
pnpm store prune                      # nettoie les entrées orphelines (sûr)
# Plus radical : pnpm store path → rm -rf $(pnpm store path)    # à confirmer avec l'utilisateur
```

## 4. Reset niveau 3 — conteneur Docker sans toucher la DB

```bash
make api-restart                      # down + up (sans -v, donc volumes préservés)
make api-logs                         # vérifier que le boot est clean

# Si modif pyproject.toml ou Dockerfile sans rebuild :
make api-build                        # rebuild de l'image
make api-up
```

## 5. Reset niveau 4 — types & client API

Si web/mobile typecheck rouge alors que le code semble cohérent :

```bash
# Régénérer les types depuis l'API en cours
make api-up                           # backend doit tourner
make gen-types
git diff packages/api-types/          # voir ce qui a changé

# Redémarrer le TS server de l'IDE (VSCode : Cmd+Shift+P → "TypeScript: Restart TS Server")
```

## 6. Reset niveau 5 — DB locale (perte des données seed)

À faire **uniquement** si la DB est dans un état illogique (migrations partielles, FKs cassées, schéma corrompu).

**Confirmer avec l'utilisateur avant** (CLAUDE.md : jamais de `docker compose down -v` sans demande explicite) — données seed perdues, re-seed nécessaire.

```bash
# Stop + supprime les volumes Docker (DETRUIT les données)
docker compose down -v

# Relance et re-applique tout
make api-up
make api-migrate
make api-superuser
make api-seed
```

**`make clean`** = volumes Docker (`down -v`) + caches Python (`__pycache__`, `.pytest_cache`, `.ruff_cache`, `htmlcov`, `.coverage`) + `.expo` **uniquement**. Il ne purge **ni** les caches Vite, **ni** les `*.tsbuildinfo` (source de faux-verts au typecheck), **ni** le cache Biome — compléter avec les commandes du niveau 1 si besoin.

## 7. Reset niveau 6 — nucléaire (à confirmer avec l'utilisateur)

À ne faire que si rien d'autre n'a marché et que l'utilisateur le demande explicitement.

```bash
# Tout : caches + node_modules + volumes Docker + builds
make clean                                                    # caches + Docker volumes
find . -name node_modules -type d -prune -exec rm -rf {} +
rm -rf apps/web/build apps/web/.react-router apps/web/node_modules/.vite apps/mobile/.expo
find . -name '*.tsbuildinfo' -delete

# Re-bootstrap complet
make install
make api-up
make api-migrate
make api-superuser
make api-seed
```

**Confirmer avec l'utilisateur avant** : c'est plusieurs minutes de réinstallation + re-seed.

## 8. Cas particuliers

### Vite hot reload bizarre (changements pas pris)

```bash
rm -rf apps/web/node_modules/.vite
# puis Ctrl+C et relancer make web-start
```

### Expo / Metro voit l'ancien .env

```bash
# Arrêter Expo (Ctrl+C dans le terminal)
# Relancer avec --clear
pnpm --filter mobile start -- --clear
```

### Conteneur web démarre mais Django crash au boot

```bash
make api-logs                         # voir l'erreur exacte
# Causes fréquentes :
#  - SECRET_KEY absente → vérifier apps/api/.env
#  - dep Python manquante après bump → make api-build && make api-up
#  - migration broken → docker compose exec web python manage.py showmigrations
```

### `make web-build` fail avec erreurs étranges

```bash
rm -rf apps/web/build apps/web/.react-router apps/web/node_modules/.vite
make web-build
# Si encore : pnpm install + rebuild
```

### Tests qui passent en local mais échouent en CI (ou inversement)

- **Versions de node** : `node --version` doit matcher `package.json` `engines`.
- **Variables d'env** : la CI a-t-elle bien les `.env` ?
- **Timezone** : CI souvent en UTC, local possiblement en CEST.
- **Locale** : `LANG=en_US.UTF-8` ?

### pnpm-lock.yaml diff énorme après un simple bump

```bash
git checkout pnpm-lock.yaml           # discarder le lock
pnpm install                          # régénérer proprement
git diff pnpm-lock.yaml                # plus petit ? bon. Sinon il y a un override sneaky.
```

## Anti-patterns

- **Aller direct au `make clean`** sans diagnostiquer : tu perds les données seed pour rien si le problème était juste un cache Vite.
- **`rm -rf node_modules && pnpm install`** comme premier réflexe : 5 minutes perdues si un cache plus petit suffisait.
- **Reset l'env juste après un bump deps**, sans vérifier que le bump est cohérent (cf. skill `bump-deps`).
- **Supprimer `.env` au lieu de cache `.expo`** : tu vas devoir re-bootstrap les valeurs.
- **Ne pas vérifier `git status` avant `find . -name node_modules -exec rm`** : risque de virer un dossier important si la commande matchait trop large.
- **Faire confiance à `pnpm install` pour fixer un workspace cross-link cassé** : un `pnpm install` non clean garde parfois les liens hardlinkés. Niveau 2 strict (rm puis install).

## Quand renvoyer vers un autre agent / skill

- **Bump récent qui a tout cassé** → skill `bump-deps` (avec revert).
- **Migration DB dans un état bizarre** → skill `db-migration` (rollback + ré-appliquer).
- **Crash backend non lié à l'env** → skill `debug-api`.
- **CI casse mais local OK** → audit `.github/workflows/` + variables (pas couvert par cette skill).

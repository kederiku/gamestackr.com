---
name: rename-safely
description: Renomme un symbole, fichier, route, modèle Django ou clé OpenAPI à travers le monorepo sans casser les consommateurs cross-workspace. Exécute le rename, vérifie les imports cross-workspace, régénère ce qu'il faut (types, OpenAPI), et lance les gates par surface touchée. À utiliser quand l'utilisateur dit "renomme X en Y", "change le nom de cette fonction / route / model", "rename ce composant", "refactor de naming".
argument-hint: "[ancien-nom] [nouveau-nom]"
allowed-tools: Bash(rg *), Bash(make web-typecheck), Bash(make mobile-typecheck), Bash(make lint), Bash(git diff *)
---

# Renommer en toute sécurité dans le monorepo

Le monorepo est un graphe : un rename côté API peut casser web ET mobile ; un rename d'un export `packages/api-client/` casse les deux consommateurs ; un slug d'URL touche peut-être un test E2E Maestro. Cette skill systémise la propagation.

## 1. Cadrer le rename

Classifier le rename par **type** (la stratégie diffère) :

| Type | Exemples | Stratégie |
|---|---|---|
| **Symbole TS** | hook, fonction, type, composant | Find & replace + typecheck |
| **Fichier TS** | route, composant, module | Renomme + grep imports + check |
| **Symbole Python** | classe, fonction, variable | Find & replace + ruff + tests |
| **Modèle Django** | classe `Model` | Migration `RenameModel` + références code |
| **Champ Django** | attribut `Model` | Migration `RenameField` + références + API |
| **Route web** | URL React Router | Renomme fichier + update les liens internes |
| **Endpoint API** | URL `/v1/...` | Versionning `/v2/` OU breaking + regen types + maj clients |
| **Clé serializer / OpenAPI** | champ JSON d'une réponse API | Aliasing OU breaking + regen types + maj clients |
| **Variable d'env** | `VITE_*`, `EXPO_PUBLIC_*`, `API_URL` | Updater code + `.env.example` + scripts de deploy |
| **Cible Makefile** | `make foo` → `make bar` | Updater Makefile + CLAUDE.md + scripts qui appellent |

## 2. Inventaire des usages

**Avant de toucher quoi que ce soit**, lister tous les usages :

```bash
# Symbole TS exact (le type ts de ripgrep couvre aussi les .tsx — --type tsx n'existe pas)
rg -n "\bAncienNom\b" apps/ packages/ --type ts

# Symbole Python exact
rg -n "\bAncienNom\b" apps/api/ --type py

# Fichier
rg -n "\.\./AncienNom|/AncienNom['\"]" apps/ packages/

# Variable d'env
rg -n "ANCIEN_VAR" apps/ packages/ deploy/ .env.example .github/

# Cible Makefile
rg -n "make ancien-cible" Makefile apps/ packages/ deploy/ .github/ README.md CLAUDE.md
```

Compter les occurrences par dossier — donne une idée du blast radius.

**Si > 50 occurrences sur > 5 fichiers** : prévenir l'utilisateur que c'est un gros refacto, proposer un split (rename par couche : API → packages → consumers) plutôt qu'un big-bang.

## 3. Exécuter selon le type

### A. Symbole / fichier TypeScript

Utiliser Biome (`pnpm exec biome check --write`) ne renomme pas — c'est juste du format. Pour un rename TS :

```bash
# 1. Find & replace via Edit (replace_all=true) sur chaque fichier matché
#    Préférer faire fichier par fichier pour pouvoir revoir le diff.

# 2. Si rename d'un fichier :
git mv apps/web/src/components/AncienNom.tsx apps/web/src/components/NouveauNom.tsx
git mv apps/web/src/tests/components/AncienNom.test.tsx apps/web/src/tests/components/NouveauNom.test.tsx
# Puis update les imports :
rg -l "from ['\"].*AncienNom['\"]" apps/web/src/ | xargs sed -i.bak "s/AncienNom/NouveauNom/g"
find . -name '*.bak' -delete

# 3. Typecheck pour valider :
make web-typecheck
make mobile-typecheck      # si le symbole touche un package partagé
```

### B. Symbole Python

```bash
# Find & replace
rg -l "\bAncienNom\b" apps/api/ | xargs sed -i.bak "s/\bAncienNom\b/NouveauNom/g"
find apps/api -name '*.bak' -delete

# Si rename d'une classe / fonction importée depuis ailleurs :
# vérifier les from imports
rg -n "from .* import .*AncienNom" apps/api/

# Lint + tests
make api-lint
make api-test
```

### C. Modèle Django

```bash
# 1. Modifier le nom de classe dans models.py
# 2. Générer la migration. ⚠️ Django détecte un rename via une QUESTION INTERACTIVE —
#    impossible en Bash non-interactif. Deux options :
#    a) session interactive : make api-bash, puis `python manage.py makemigrations` dans le shell ;
#    b) écrire la migration à la main : `migrations.RenameModel(old_name="…", new_name="…")`
#       (cf. skill db-migration) — option la plus sûre.
# Si Django propose Delete+Create → STOP, on perd les données : passer par RenameModel manuel.

# 3. Update toutes les références (imports, FKs nommés, signaux, admin, tests)
rg -n "\bAncienModel\b" apps/api/

# 4. Migrer
make api-migrate
make api-test
```

**Si le modèle est exposé par l'API** : la réponse JSON peut changer si le serializer hérite de `ModelSerializer` et utilise `Meta.model` — vérifier le schéma OpenAPI avant/après :

```bash
make gen-types
git diff packages/api-types/
```

Si breaking → cf. section D ci-dessous.

### D. Endpoint API / Champ exposé

**Breaking change pour les clients** — deux stratégies :

#### Option 1 (recommandée pour les renames importants) : versionning

- Garder l'ancien endpoint sous `/v1/` comme deprecated (`@extend_schema(deprecated=True)`).
- Créer le nouveau sous `/v2/` avec le nouveau nom.
- Migrer web et mobile vers `/v2/`.
- Retirer `/v1/` après une période de transition.

#### Option 2 : breaking + maj synchronisée

- Renommer le champ dans le serializer.
- Lancer `make gen-types`.
- Updater le client (`apps/web/`, `apps/mobile/`, `packages/api-client/`) pour utiliser le nouveau nom.
- **Tout doit être dans la même PR** sinon il y a une fenêtre où le client est cassé.

```bash
# Vérifier qu'aucun client n'utilise plus l'ancien :
rg -n "ancien_champ" apps/web/ apps/mobile/ packages/api-client/
```

### E. Route web

```bash
# 1. Renommer le fichier de route
git mv apps/web/src/routes/ancien.tsx apps/web/src/routes/nouveau.tsx
git mv apps/web/src/tests/routes/ancien.test.tsx apps/web/src/tests/routes/nouveau.test.tsx

# 2. Mettre à jour la déclaration dans src/routes.ts — obligatoire
#    Un git mv seul casse la route : le framework ne trouve plus le fichier.
#    Exemple : route("mon-segment", "routes/ancien.tsx") → route("mon-segment", "routes/nouveau.tsx")
#    Lire routes.ts et corriger la/les ligne(s) qui référencent l'ancien chemin.
rg -n "ancien" apps/web/src/routes.ts

# 3. Update tous les liens internes (Link, navigate, useNavigate('/ancien-url'))
rg -n "['\"\\/]ancien['\"\\/]" apps/web/src/

# 4. Si on veut garder l'ancienne URL fonctionnelle → ajouter une route dédiée
#    dans src/routes.ts qui retourne un redirect côté serveur Node (pas de .htaccess SPA,
#    la prod est Passenger + server.mjs). Exemple :
#    route("ancienne-url", "routes/redirect-ancienne-url.tsx")
#    avec un loader qui fait `return redirect("/nouvelle-url", 301)`.
```

### F. Variable d'env

```bash
# 1. Renommer dans le code
rg -l "VITE_ANCIEN" apps/web/ | xargs sed -i.bak "s/VITE_ANCIEN/VITE_NOUVEAU/g"
find apps/web -name '*.bak' -delete

# 2. .env.example
sed -i.bak "s/VITE_ANCIEN/VITE_NOUVEAU/g" apps/web/.env.example && rm -f apps/web/.env.example.bak

# 3. Scripts de déploiement
rg -n "VITE_ANCIEN" deploy/

# 4. Préciser à l'utilisateur que son `.env` local doit être mis à jour à la main (gitignore).
```

### G. Cible Makefile

```bash
sed -i.bak "s/^ancien-cible:/nouveau-cible:/" Makefile
sed -i.bak "s/make ancien-cible/make nouveau-cible/g" Makefile CLAUDE.md apps/*/CLAUDE.md README.md
rm -f Makefile.bak CLAUDE.md.bak apps/*/CLAUDE.md.bak README.md.bak
# Vérifier les CI / scripts deploy :
rg -n "make ancien-cible" .github/ deploy/
```

## 4. Vérifications systématiques après n'importe quel rename

```bash
# Aucun reste de l'ancien nom
rg -n "\bAncienNom\b" apps/ packages/ deploy/ .github/

# Typecheck cross-workspace
make web-typecheck
make mobile-typecheck      # si symbole partagé

# Lint
make lint                  # Biome + ruff

# Tests par surface touchée
make api-test              # si touche apps/api/
make web-test              # si touche apps/web/
make mobile-test           # si touche apps/mobile/

# Si rename touche l'API ou les types :
make gen-types
git diff packages/api-types/
```

## 5. Cas particuliers

- **Rename de classe Django dans simple_history** : `simple_history` crée une table historique liée au nom du modèle. Un `RenameModel` peut nécessiter un rename de la table historique aussi (Django simple_history gère mais vérifier la migration générée).
- **Rename de signal handler** : si le handler est connecté par décorateur `@receiver`, le rename de la fonction est sûr. S'il est connecté manuellement (`signal.connect(handler)`), vérifier les connect/disconnect.
- **Rename d'un Maestro test** : `apps/mobile/.maestro/` — fichiers YAML qui référencent des labels d'écran. Si on rename un label dans l'app, le test E2E casse silencieusement (passe quand même mais teste plus rien). Lancer `make mobile-e2e` localement.
- **Rename qui change un slug en base** : si le slug est exposé en URL (`/games/<slug>`), c'est aussi un breaking SEO. Ajouter une redirection 301 ou ne pas renommer.

## Anti-patterns

- **Find & replace global sans grep préalable** : on rate les usages dans des templates, fixtures, docs, ou on touche des matches dans des libs.
- **Rename + refactor d'opportunité** : la PR devient illisible. Rename = PR à part.
- **Rename d'un champ API sans regen types** : web/mobile typecheck OK car les types n'ont pas bougé, mais ça casse en runtime.
- **Migration `RenameModel` mal générée** comme `DeleteModel + CreateModel` : perte de données. **Toujours revoir la migration générée par Django** (cf. skill `db-migration` étape 3).
- **Oublier `.env.example`** quand on rename une env var : nouveau collaborateur va galérer.
- **Rename d'export `index.ts` d'un package** : possible breaking sur tous les consumers. Vérifier `packages/*/src/index.ts` après tout rename.

## Enchaînement typique

1. `rename-safely` (cette skill) — inventaire + rename + gates.
2. Si rename API → skill `gen-types` (déjà appelée par cette skill).
3. Si rename modèle → skill `db-migration` pour la migration `RenameModel`.
4. Agent `code-reviewer` pour relire la PR (gros rename = beaucoup de fichiers, review humaine clé).
5. Skill `pr-prep`.

# gamestackr — instructions Claude

Monorepo pnpm + uv : `apps/api` (Django 5.2 + DRF + MariaDB), `apps/web` (Vite + React 19), `apps/mobile` (Expo SDK 55), `packages/{api-client,api-types,constants,utils}`.

## Routage automatique — quel agent / skill pour quelle demande

**Règle pour Claude** : avant de répondre à une demande non triviale, vérifier cette table. Si un agent ou skill matche, **l'invoquer** (Agent tool pour les agents, Skill tool pour les skills). Ne pas reproduire à la main ce qu'un spécialiste fait déjà.

### Agents (`.claude/agents/`)

| Si l'utilisateur dit / demande… | Agent à utiliser |
|---|---|
| "review", "relis", "second avis sur ce diff", "avant de PR" | `code-reviewer` |
| "écris/ajoute des tests", "couvre ce composant", "teste ce endpoint" | `test-writer` |
| "design", "UI", "refonte visuelle", "tokens", "améliore l'ergonomie", "ajoute un composant" | `designer` |
| "comment modéliser X", "design d'API pour…", "quelle structure", "j'hésite entre A et B", "cadre cette feature avant que je code" (backend) | `api-architect` |
| "comment structurer cette feature web", "où placer cette logique (composant / hook / store / package)", "découpe cette page", "prop drilling, je fais quoi", "archi du form complexe", "Suspense / code-split sur quoi" | `react-architect` |
| "comment structurer cet écran mobile", "navigation pour cette feature RN", "FlatList lente, archi de listing", "deep link vers X", "modale RN", "doit-on partager avec le web", "offline / cache image" | `react-native-architect` |
| "c'est lent", "perf", "N+1", "bundle trop gros", "trop de re-renders", "Lighthouse", "Web Vitals" | `performance-analyzer` |
| "audit sécu", "vérifie les permissions", "risque XSS / IDOR / injection", "leak ?", "checke ce flow d'auth" | `security-auditor` |
| "audit a11y", "WCAG", "navigation clavier", "lecteur d'écran", "contrastes", "focus visible" | `accessibility-auditor` |
| "build EAS", "OTA update", "config app.json", "Expo plugin", "module natif", "prebuild", "submit App Store / Play Store" | `expo-specialist` |
| "Docker", "docker-compose", "o2switch", "CI GitHub Actions", "release-please", "secrets prod", "Passenger" | `devops-engineer` |
| "documente X", "mets à jour le README", "ajoute section CLAUDE.md", "docstring", "explique dans la doc" | `docs-writer` |

### Skills (`.claude/skills/`) — invoquées via `Skill` ou `/<nom>`

**Scaffolding & création**

| Si l'utilisateur dit / demande… | Skill à utiliser |
|---|---|
| "ajoute un endpoint", "expose X dans l'API", nouvelle URL `/v1/...` | `new-endpoint` |
| "ajoute une page", "nouvelle route web", "écran /<chemin>" | `new-route-web` |
| "ajoute un composant <Nom>", "crée un component pour X" | `new-component-web` |
| "crée une app Django", "scaffold app", nouveau domaine métier API | `new-django-app` |

**Librairies & patterns spécifiques (web)**

| Si l'utilisateur dit / demande… | Skill à utiliser |
|---|---|
| "router", "navigate", "useParams", "search params", "errorElement", "lazy route", "redirect auth" | `react-router-v7` |
| "store Zustand", "ajoute un store", "split ce store", "persist localStorage", "selectors" | `zustand-store` |
| "anime", "framer", "AnimatePresence", "stagger", "modal fade", "expand/collapse", "reduced motion" | `framer-motion` |
| "useQuery", "useMutation", "useInfiniteQuery", "invalidate cache", "optimistic update", "stale time", "prefetch" | `react-query` |
| "SEO", "meta tags", "OpenGraph", "JSON-LD", "schema.org", "sitemap", "canonical", "Lighthouse SEO" | `seo` |

**Modifications & refacto**

| Si l'utilisateur dit / demande… | Skill à utiliser |
|---|---|
| "migration", "modifie le modèle X", "ajoute un champ DB", "supprime un champ" | `db-migration` |
| "ajoute un token", "nouvelle couleur DS", "remplace ce hex par un token" | `add-design-token` |
| "renomme X en Y", "change le nom de ce composant/route/model/fonction" | `rename-safely` |
| "bump", "mets à jour deps", "upgrade React/Expo/Django", "audit deps" | `bump-deps` |

**Diagnostic & exécution**

| Si l'utilisateur dit / demande… | Skill à utiliser |
|---|---|
| "lance les tests", "vérifie que ça passe", "teste les changements" | `run-tests` |
| "regen types", "j'ai changé l'API", "mets à jour api-types" | `gen-types` |
| "endpoint répond mal", "500 sur /v1/…", "ça renvoie autre chose qu'attendu" | `debug-api` |
| "regarde cette issue Sentry", "qu'est-ce qui crashe en prod", "fix le crash signalé" | `investigate-sentry-issue` |
| "mon env est cassé", "Vite/Metro/Docker bizarre", "clean install" | `reset-local-env` |

**Release & deploy**

| Si l'utilisateur dit / demande… | Skill à utiliser |
|---|---|
| "ouvre une PR", "prépare la PR", "checklist avant PR" | `pr-prep` |
| "prêt à déployer", "checklist deploy", avant `make deploy-*` | `deploy-checklist` |

### Cas de combinaison fréquents

- **"Ajoute une feature qui ajoute un endpoint + une page web + des tests"** → `api-architect` (cadrer backend) → `react-architect` (cadrer frontend web, identifier ce qui va dans packages/) → `new-endpoint` (impl API) → `react-query` (hook côté client) → `new-route-web` (impl web) → `new-component-web` (sous-composants) → `seo` (meta tags + canonical) → `test-writer` → `code-reviewer` → `pr-prep`.
- **"Ajoute la même feature côté web ET mobile"** → `api-architect` (backend) → `react-architect` + `react-native-architect` **en parallèle** (pour identifier les hooks/helpers/constants à mutualiser dans `packages/` une seule fois) → `new-endpoint` → `react-query` (hook partagé via `createApiHooks`) → impl web (`new-route-web` + `new-component-web`) + impl mobile (route Expo Router + composants RN) → `test-writer` des deux côtés → `code-reviewer` → `pr-prep`.
- **"Refonte de la page X avec animations"** → `designer` (cadrer) → `add-design-token` (si tokens manquent) → `framer-motion` (animations + `useReducedMotion`) → `accessibility-auditor` (vérifier a11y des changements) → `test-writer` → `code-reviewer` → `pr-prep`.
- **"Nouveau domaine métier API"** → `new-django-app` (squelette) → `api-architect` (modèles) → `db-migration` → `new-endpoint` → `gen-types` → `react-query` (hook) → `test-writer` → `pr-prep`.
- **"Bump Expo SDK"** → `bump-deps` → `expo-specialist` (rebuild natif EAS preview, vérif compatibilité OTA) → `test-writer` → `pr-prep`. Si l'env devient bizarre → `reset-local-env`.
- **"Audit avant déploiement public"** → `security-auditor` + `performance-analyzer` + `accessibility-auditor` (en parallèle) → `seo` (vérifier sitemap + meta) → `deploy-checklist` → `devops-engineer` (suivi post-deploy).
- **"Crash en prod, vu dans Sentry"** → `investigate-sentry-issue` (reproduire + cause) → `test-writer` (non-régression) → `pr-prep` → `deploy-checklist`.
- **"Renomme tel concept dans tout le repo"** → `rename-safely` (inventaire + propagation) → `code-reviewer` → `pr-prep`.
- **"Ajoute un overlay modal animé"** → `designer` (UX) → `new-component-web` (squelette) → `framer-motion` (`AnimatePresence` + `useReducedMotion`) → `accessibility-auditor` (focus trap + ESC + `aria-modal`) → `test-writer` → `code-reviewer`.
- **"Nouvelle taxonomy indexable"** → `api-architect` → `new-django-app` ou ajouter à `apps/api/apps/catalogs/` → `new-endpoint` → `gen-types` → `new-route-web` (hub + détail) → `seo` (sitemap entry + meta) → `test-writer`.

### Quand NE PAS déléguer

- Question simple / une seule étape triviale → répondre directement.
- Lookup ciblé (un fichier connu, un grep précis) → outil direct (Read / Bash grep), pas d'agent.
- Modif d'une ligne évidente → faire l'édit, pas mobiliser un agent.

## Commandes (toujours via Makefile à la racine)

```bash
make help                 # liste regroupée par section
make install              # bootstrap .env + uv sync + pnpm install
make api-up               # Docker (web + db)
make api-migrate / api-test / api-seed
make web-start / web-test / web-typecheck
make mobile-start / mobile-test / mobile-typecheck
make gen-types            # OpenAPI → packages/api-types (à lancer après modif API)
make lint / make format   # Biome (TS) + ruff (Python)
```

## Conventions

- **Toujours préférer `make <cible>`** aux commandes brutes — l'environnement Docker est déjà câblé.
- **Biome** pour TS/JS (double quotes, trailing commas, semicolons, indent 2). `apps/api` est exclu (côté Python = ruff).
- **Ruff** pour Python : `line-length=100`, py311, règles `E,W,F,I,UP,B,SIM,DJ,C4,RUF`.
- **TypeScript strict** dans web/mobile/packages. Pas de `any` non motivé.
- **Types API partagés** : importer depuis `@gamestackr/api-types` (jamais redéfinir une shape qui vient de l'API).
- **Hooks API** : factory partagée dans `packages/api-client` — l'utiliser plutôt que d'écrire un `fetch` à la main.
- **Tests** : Vitest + Testing Library + MSW (web), Jest + RNTL (mobile), pytest (api). Pas de mocks de DB côté API — utiliser des fixtures pytest.
- **Commits** : style conventionnel observé sur la branche (`feat(web):`, `refactor(api-client):`, `docs(web):`…). Suivre les commits récents.

## Workflow attendu après une modif

| Surface | Commande à lancer |
|---|---|
| Code Python (apps/api) | `make api-test` puis `make api-lint` |
| Code TS web | `make web-typecheck` + `make web-test` |
| Code TS mobile | `make mobile-typecheck` + `make mobile-test` |
| Modèle DRF / serializer / viewset | `make gen-types` ensuite, **committer `packages/api-types/src/openapi.ts`** |
| Tout | `make lint` avant de proposer un commit |

> **Gate CI `api-types-drift`** : la CI régénère `openapi.ts` depuis un backend démarré et **échoue si un diff apparaît**. Donc après toute modif de serializer/viewset DRF, lancer `make api-up && make gen-types` et committer le `openapi.ts` régénéré — sinon la CI rouge.

## Pièges connus

- **CORS + cookies web** : `CORS_ALLOWED_ORIGINS=*` incompatible avec credentials — lister l'origine explicitement.
- **Expo + device physique** : `localhost` ne marche pas, il faut l'IP du Mac dans `apps/mobile/.env`.
- **Émulateur Android** : `http://10.0.2.2:8000` (pas localhost).
- **Métro ne relit pas .env à chaud** : redémarrer Expo après changement.
- **runserver/Docker ne relit pas `apps/api/.env` à chaud** : après modif, `make api-restart` (= `down` + `up`, qui **recrée** le conteneur). ⚠️ `docker compose restart` NE suffit PAS : il redémarre le process mais garde l'environnement figé à la création du conteneur (env_file lu uniquement à la création) → modif de secret ignorée. Vérif : `docker compose exec web printenv <VAR>`.
- **`$` dans un secret de `apps/api/.env` → le doubler en `$$`** : docker compose interpole les valeurs de `env_file` (`$x` → `${x}`, souvent vide) et **tronque le secret sans erreur visible** — un mot de passe SMTP raboté donne un `535 auth` silencieux (le flow d'inscription avale l'exception). Concerne `EMAIL_HOST_PASSWORD`, `DJANGO_SECRET_KEY`, mots de passe DB. Diagnostic : comparer `docker compose exec web printenv | grep <VAR>` (valeur réelle du process) au fichier brut.
- **TS server périmé** après `make gen-types` : redémarrer celui de l'IDE.
- **Web en prod = app Node SSR** (Passenger o2switch), pas des fichiers statiques. `ssr: true` → chaque page rendue serveur via `apps/web/server.mjs`. Si 404/500 : vérifier l'app Node cPanel (startup `server.mjs`, env `RENDER_BYPASS_TOKEN` = même valeur que côté API, restart Passenger). Cf. `deploy/o2switch/README-web-ssr.md`.

## Ce qu'il ne faut pas faire sans demander

- Toucher à `apps/mobile/android/` ou `apps/mobile/ios/` (générés par `expo prebuild` à chaque EAS build).
- Modifier `pnpm-lock.yaml` ou `apps/api/uv.lock` manuellement.
- Pousser sur `main` sans PR.
- Lancer `make clean`, `docker compose down -v`, `git push --force` ou tout `rm -rf` sans confirmation explicite.

## Architecture rapide

```
apps/api   → Django + DRF, JWT (mobile) + cookies httpOnly (web), MariaDB Docker
apps/web   → Vite + React 19 + Tailwind 4 + React Router 7 + TanStack Query + Zustand
apps/mobile → Expo Router 6 + NativeWind + TanStack Query, JWT en SecureStore
packages/
  api-types   → generated TS types depuis l'OpenAPI (codegen via openapi-typescript)
  api-client  → factory de hooks React Query partagée web/mobile
  constants   → valeurs partagées (slugs, enums…)
  utils       → helpers purs partagés web/mobile (labels typés sur les enums OpenAPI, formatters duration/pluralize, couleurs)
```

Sous-CLAUDE.md disponibles dans chaque workspace pour les détails (`apps/api/CLAUDE.md`, etc.).

## Privacy & RGPD

- **URLs légales** : toujours importer depuis `@gamestackr/constants` (`LEGAL_URLS` côté absolu, `LEGAL_PATHS` côté routes relatives). Ne jamais hardcoder `/confidentialite`, `/cgu`, etc.
- **Versions de documents** : depuis le PR #35, les versions de consentement (qui pilotent la re-demande) sont **éditables en admin Django** sur `legal.LegalDocument.version` et lues côté back via `users.services.get_current_consent_versions()`. Il n'y a **plus de constante `LEGAL_VERSIONS`** à synchroniser côté front : bumper une version CGU/confidentialité = modifier le champ `version` du document dans l'admin (aucun changement de code requis).
- **Manifest iOS** : `app.json` → `expo.ios.privacyManifests.NSPrivacyCollectedDataTypes` doit rester cohérent avec les déclarations faites dans App Store Connect. Vérifier [`docs/legal/store-data-safety-checklist.md`](docs/legal/store-data-safety-checklist.md) avant toute soumission.
- **Contrat API hooks** : si un hook lié aux droits utilisateur est ajouté ou modifié (`useDeleteAccount`, `useExportData`…), mettre à jour `apiHooksContract.test.ts` en conséquence.

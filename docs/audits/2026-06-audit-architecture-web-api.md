# Audit d'architecture — apps/api & apps/web (juin 2026)

> Audit DRY / performance / bonnes pratiques mené le 10 juin 2026 sur la branche `main` (commit `c7da47f`).
> Méthode : 8 audits dimensionnels parallèles (DRY backend, pratiques DRF, perf API, DRY web, architecture React, perf web, frontière `packages/`, hygiène config/sécurité), chaque finding ensuite **vérifié adversarialement** par un agent indépendant chargé de le réfuter (preuve relue dans le code, recherche d'une mitigation existante, compatibilité avec les conventions du repo).
> Résultat : **40 findings confirmés**, 12 réfutés (listés en annexe pour éviter de ré-instruire des fausses pistes).

---

## Statut d'implémentation (10 juin 2026, même branche)

**34 findings sur 40 implémentés** sur cette branche, en 10 commits scoped (phases 1-4) :

| Lot | Commits | Findings |
|---|---|---|
| API quick-wins DRY | `e988975` | A1, A4, A5, A6, A7, A8, A9 |
| Perf web + headers SSR | `34fd44b` | W1, W2, W3, S1 |
| Packages labels/constantes | `0eff0f5` | P3, P6, P7, B7 (helper) |
| API cache + signaux | `a444902` | A2, D1, D2 |
| Web cards + dismissable | `9a76101` | B1, B6, B9, B10 |
| api-client core | `4eb13f2` | P1, P2 |
| API sécu + factories | `09424c0` | S2, S3, A3 |
| Web index génériques | `f7c98ce` | B3, B4 |
| Web storage/watch + packages | `d82a1e8` | B2, B5, B8, P4 (helpers purs), P8 |
| Finitions | (phase 4) | B7 (remplacements) |

Écarts assumés vs les recommandations : S1 sans CSP/HSTS (audit dédié requis derrière Passenger) ; W3 via `codeSplitting` natif Vite 8/rolldown au lieu de `manualChunks` (qui aspirait React dans le chunk markdown) ; P3 typé sur l'union `Status359Enum | GameReleaseNestedStatusEnum` (TBA n'existe que dans le second) ; P4 limité aux helpers purs (l'unification des signatures attendra la parité mobile) ; S3 par mitigation Apache `media/.htaccess` généré au deploy (le commentaire nginx/whitenoise du code était périmé).

**Non implémentés (volontairement)** : D3 (flux changement d'e-mail — modifie le contrat OpenAPI, à cadrer avec `api-architect`) ; P5 (contrôleur de tracking partagé — chantier `large`, à planifier avec la parité mobile) ; C1, W4, W5 (« à mesurer avant d'agir », conformément au rapport).

---

## Synthèse priorisée

### P0 — à traiter en premier (impact fort, effort contenu)

| # | Finding | Sévérité / effort |
|---|---|---|
| [S1](#s1-headers-de-sécurité-ssr) | Réponses HTML du serveur SSR sans aucun header de sécurité | high / quick-win |
| [W1](#w1-framer-motion-sur-le-chemin-critique) + [W2](#w2-globalsearch-bundlé-dans-_layout) | framer-motion (~41 kB gz) + GlobalSearch chargés sur le chemin critique de toutes les pages | high / medium |
| [S2](#s2-throttle-par-username-manquant-sur-v1authtoken) | `/v1/auth/token/` (mobile) sans throttle par-username — asymétrie avec le login web | medium / quick-win |

### P1 — chantiers DRY structurants (une PR chacun)

| # | Chantier | Surface |
|---|---|---|
| [A2](#a2-couche-cache-best-effort-dupliquée--dépendance-cross-app) + [D1](#d1-signal-global-non-filtré) + [D2](#d2-delete_pattern-redis-à-chaque-save) | `core/cache.py` + invalidation par version au lieu de SCAN + receivers par-sender | api |
| [A1](#a1-règle-playlist__is_visible-dupliquée-dans-4-apps) | Managers `VideoQuerySet.visible()` / `PlaylistQuerySet.visible()` | api |
| [A3](#a3-fixtures-de-test-copiées-collées-factory-boy-inutilisé) | Factories de test partagées (factory-boy déjà installé) | api |
| [D3](#d3-changement-de-mail-sans-re-vérification) | Flux de changement d'e-mail avec re-vérification | api |
| [B1](#b1-pattern-click-outside--escape-réimplémenté-5-fois) | Hook `useDismissable` (click-outside + Escape + focus-return) | web |
| [B2](#b2-scaffolding-localstorage-dupliqué-dans-4-hooks) | Hook `usePersistedList<T>` (localStorage + sync cross-tab) | web |
| [B3](#b3-pages-dindex-studiosfranchises-jumelles) + [B4](#b4-routes-platforms-et-age-ratings-jumelles) | Composants d'index génériques (HeroStat, sticky bar, sections, cards) | web |
| [P1](#p1-apierror-dupliquée-retry-divergents) | `ApiError` + politique de retry partagées dans `packages/api-client` | packages |
| [P2](#p2-recherche-globale-hors-factory-api-client) | Recherche globale via la factory `api-client` | packages |
| [P4](#p4-contrat-favoris-divergent-webmobile) | Surface favoris unifiée web/mobile dans `packages/api-client` | packages |

### P2 — quick-wins opportunistes (au fil des PRs qui touchent ces fichiers)

API : [A4](#a4-watchsession-redéclare-ses-timestamps) [A5](#a5-continue_-ré-inline-la-chaîne-de-jointures) [A6](#a6-filtre-type-des-favoris-dupliqué) [A7](#a7-prefetch-forme-row-copié-3-fois) [A8](#a8-trois-throttles-exempt-identiques) [A9](#a9-effacement-des-cookies-dauth-dupliqué) ·
Web : [B5](#b5-hooks-de-migration-localstorage--compte-jumeaux) [B6](#b6-fallback-gradient-creator-hardcodé) [B7](#b7-pluralisation-manuelle-20) [B8](#b8-viewmode-persisté-à-la-main-hors-convention-zustand) [B9](#b9-profilehistorytsx--447-lignes) [W3](#w3-pas-de-manualchunks-dans-viteconfig) ·
Packages : [P3](#p3-libellés-de-statut-dupliqués-et-divergents) [P6](#p6-taxonomykind--kind_labels-dupliqués) [P7](#p7-exports-de-packages-non-câblés) [P8](#p8-règle-de-reprise-et-label-épisode-dupliqués) ·
Sécu : [S3](#s3-svg-uploadés-non-sanitisés)

### P3 — à mesurer avant d'agir (ne pas optimiser sans profiling)

[C1](#c1-etag-liste--5-agrégats-cross-tables) (agrégats ETag), [W4](#w4-home--4-requêtes-client-avant-génération-de-la-queue) (prefetch home), [W5](#w5-gameimage-non-mémoïsé) (memo GameImage), [P5](#p5-machine-à-états-du-tracking-player-dupliquée) (contrôleur de tracking partagé — chantier `large`, à planifier avec la parité mobile).

---

## Carte de l'architecture actuelle

### apps/api (Django 5.2 + DRF + MariaDB)

Apps Django (`apps/api/apps/`, montées sous `/v1/` via `core/urls.py`) :

- **users** — auth & compte. `TermsAcceptance` (consentement) sur le `User` Django standard. Sous-module `users/auth/` : `cookie_auth.py` (`JWTCookieAuthentication`), `email_verification.py`, throttling, vues web login/logout/refresh. `services.get_current_consent_versions()` lit les versions depuis `legal.LegalDocument`.
- **catalogs** — cœur du catalogue (~1400 lignes de modèles) : `Game` (M2M `genres`/`franchises`/`tags`, self-FK `parent_game`), taxonomies `Genre`/`Franchise`/`Tag`/`Company`/`Platform` (toutes `SluggedModel`), `GameRelease`, `GameCompany`, `GameAgeRating`, historique société, assets/covers. Plus : `sitemap.py`, `image_processing.py`, `cache.py`, `filters.py`.
- **streaming** — `Creator` → `Playlist` (FK `creator` + FK `catalogs.Game`) → `Video`. Import YouTube manuel via admin.
- **favorites** — `Favorite` (FK `user`, FK `game`, FK `video` optionnelle).
- **watch_history** — `WatchSession` (FK `user`, FK `video`) : reprise de lecture.
- **legal** — `LegalDocument` (champ `version` éditable en admin) → `LegalSection`, rendu + cache.

**core/** : settings split `base/development/production/test`, abstraits `TimeStampedModel`/`SluggedModel`, `throttling.py` (variantes `Exempt*` pour le SSR first-party via `X-Render-Token`), `health.py`, admin Unfold, `urls.py` (sitemap, schéma OpenAPI caché 24 h).

**Auth double mode** : cookies httpOnly (web, refresh auto) + SimpleJWT Bearer (mobile, SecureStore). Access 15 min, refresh 7 j, rotation + blacklist. Throttles dédiés : `auth` 5/min, `login_username` 10/min, `search` 30/min, `register` 5/min, RGPD 3/min.

### apps/web (Vite + React 19 + React Router 7 framework mode, SSR)

- **Routes** (`src/routes.ts`) : `login`/`register`/`verifier-email` hors layout ; layout `_layout` (Header/Footer/Toaster) avec home, `browse`, `games/:slug`, `creators/:slug`, `favorites` (publique, favoris anonymes en localStorage), 6 index taxonomies + hubs `:slug`, lecteur playlist, 4 pages légales, layout `_protected` (`profile`, `profile/history`, `profile/settings`), 404.
- **Data flow** : `loader` SSR → helpers `src/lib/routeData.ts` (prefetch via `ssrFetch`, cache mémoire TTL 5 min + `X-Render-Token`) → `dehydrate` → `<HydrationBoundary>` → hooks TanStack Query. Query keys partagées entre loaders et hooks. Prod = `server.mjs` (express + `@react-router/express`) sous Passenger o2switch.
- **Stores Zustand** (2) : `home/store.ts` (queue de rows éditoriales) et `consent/store.ts` (persist localStorage).
- **`src/api/`** : `client.ts` (`apiFetch`, retry refresh auto sur 401), `auth.ts`, `queries.ts` (instancie `createApiHooks` → surface `api.*` verrouillée par `apiHooksContract.test.ts`). `src/lib/` : ~25 hooks/utilitaires.

### packages/

- **api-types** — `openapi.ts` généré (openapi-typescript), jamais édité à la main. Gate CI `api-types-drift`.
- **api-client** — factory `createApiHooks` (hooks par domaine), `queryKeys` tuple-style, `browseFilters`, utilitaires (`useDebounced`, `watch/`). Instanciée par web et mobile avec leur fetcher/auth adapter.
- **constants** — slugs, enums, `LEGAL_URLS`/`LEGAL_PATHS`.
- **utils** — helpers purs partagés (dates, durées, couleurs, labels de jeux…).

---

## Axe 1 — Sécurité & configuration

### S1. Headers de sécurité SSR
**high / quick-win** — `apps/web/server.mjs:40-52`, `deploy/o2switch/htaccess-web:67-68`

`server.mjs` ne pose aucun header de sécurité (`app.disable("x-powered-by")` + `compression()` seulement). Les seuls headers existants (`X-Content-Type-Options`, `Referrer-Policy`) vivent dans `deploy/o2switch/htaccess-web`, **déclaré obsolète** par `README-web-ssr.md` et exclu du rsync par `deploy-web.sh`. Les réponses HTML de prod partent donc sans `nosniff`, sans `X-Frame-Options`/CSP, sans `Referrer-Policy`, sans HSTS.

**Reco** : middleware Express en tête de `server.mjs` (avant le micro-cache HTML, pour que les HIT cache soient couverts aussi) — au minimum `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY` (ou CSP `frame-ancestors 'none'`), `Referrer-Policy: strict-origin-when-cross-origin`. Le plus simple et maintenu : `helmet` avec une CSP adaptée à React/Tailwind.

### S2. Throttle par-username manquant sur /v1/auth/token/
**medium / quick-win** — `apps/api/core/urls.py:50-51`, `apps/api/apps/users/auth/views.py:155-163`

Le login web (`WebLoginView`) ajoute `LoginUsernameRateThrottle` (10/min par compte, toutes IP confondues) pour borner le brute-force ciblé. L'endpoint mobile `_ThrottledTokenObtainPairView` n'a que `throttle_scope = "auth"` (par-IP) : un attaquant distribué peut brute-forcer un username précis sans limite par-compte. L'asymétrie web/mobile n'est pas justifiée.

**Reco** : surcharger `get_throttles()` de `_ThrottledTokenObtainPairView` sur le même modèle que `WebLoginView` (ajout conditionnel si `login_username` est dans `THROTTLE_RATES`, pour rester désactivé en test). Test de non-régression dans `apps/users/auth/tests/`.

### S3. SVG uploadés non sanitisés
**low / medium** — `apps/api/apps/catalogs/validators.py:37-47`

`validate_image_or_svg` ne fait qu'un sniff (`"<svg" in head`) : un SVG avec `<script>` ou `onload=` est accepté et servi inline depuis `/media/` → XSS stockée. Surface limitée (upload réservé au staff admin).

**Reco** : meilleur ratio effort/risque = servir `/media/` avec `Content-Disposition: attachment` et/ou CSP `default-src 'none'` côté serveur media. Alternatives : sanitiser à l'upload, ou rasteriser en PNG à l'ingestion.

---

## Axe 2 — Performance web

### W1. framer-motion sur le chemin critique
**high / medium** — `apps/web/src/routes/_layout.tsx:6`, `Header.tsx:9`, `GlobalSearch.tsx:26`, `BackToTop.tsx:1`

Mesuré au build : le chunk framer-motion (`use-reduced-motion-*.js`, 124,6 kB / **40,7 kB gz**) est importé par le chunk `_layout`, monté sur **toutes** les routes (y compris pages légales, 404, profil). Cause : `Header` importe statiquement `GlobalSearch` (qui importe `AnimatePresence`/`motion`), et `BackToTop` importe aussi framer.

**Reco** : sortir framer du shell. (1) `GlobalSearch` : lazy-load du panneau animé (`lazy(() => import(...))` + `Suspense`) au premier focus, l'input/trigger restant dans le critique. (2) `BackToTop` : transition CSS (`opacity`/`transform` + `prefers-reduced-motion`) — pas besoin de framer pour un fade de bouton.

### W2. GlobalSearch bundlé dans _layout
**medium / medium** — `apps/web/src/components/GlobalSearch.tsx:26-38`, `Header.tsx:9`

Tout le code de l'overlay de recherche (portal, animations, hooks `useRecentlyViewed`/`useRecentSearches`/`useScrollLock`, états de résultats) part dans le bundle initial de chaque page, alors qu'il ne sert qu'après une interaction.

**Reco** : découper en `SearchTrigger` (léger, critique) + `GlobalSearchPanel` (`React.lazy` au premier focus). Couplé à W1, retire framer **et** la logique de recherche du chunk `_layout` (38 kB / 11,5 kB gz actuellement). Mesurer le delta.

### W3. Pas de manualChunks dans vite.config
**medium / quick-win** — `apps/web/vite.config.ts`

Aucun `build.rollupOptions.output.manualChunks` : les chunks vendor sont nommés d'après un module d'entrée interne (`use-reduced-motion-*.js` pour framer, `LegalPage-*.js` 156 kB pour react-markdown), ce qui fragilise le cache-busting.

**Reco** : après W1, définir des `manualChunks` explicites (`vendor-motion`, `vendor-markdown`, `vendor-query`) pour stabiliser les noms et l'invalidation. Ne pas sur-fragmenter.

### W4. Home : 4 requêtes client avant génération de la queue
**low / medium — à mesurer d'abord** — `apps/web/src/routes/home.tsx:84-104`, `src/lib/routeData.ts:262`

`prefetchHome()` ne précharge que le hero ; les rows éditoriales attendent 4 requêtes client (`useTags`/`useGenres`/`useFranchises`/`useEligibleCreators`) avant de se générer. Choix assumé (shuffle Zustand non SSR-able), impact borné (parallèles, below-the-fold, cache 5 min).

**Reco** : seulement si le profiling montre un trou — `fetchQuery` des 4 listes dans le loader avec les mêmes queryKeys, pour que le shuffle client lise un cache déjà chaud.

### W5. GameImage non mémoïsé
**low / quick-win — à mesurer d'abord** — `apps/web/src/components/GameImage.tsx:65`, `HomeHero.tsx:96`

`GameImage` recalcule ses srcsets à chaque re-render du hero (tick d'auto-rotation 7 s). Coût réel faible.

**Reco** : ne PAS mémoïser préventivement. Si React DevTools montre des renders coûteux : `useMemo` sur le calcul d'asset/srcset ou `memo()` comme `GameCard`.

---

## Axe 3 — DRY backend (apps/api)

### A1. Règle `playlist__is_visible` dupliquée dans 4 apps
**medium / medium** — `watch_history/serializers.py:31,141`, `favorites/views.py:81`, `catalogs/sitemap.py:127`, `streaming/services.py`, `streaming/views.py`

La règle « une vidéo n'est servie que si sa playlist est visible » est maintenue à la main dans chaque app (les commentaires l'avouent : « cohérent avec le filtrage de tous les endpoints streaming »). Contraste : la règle équivalente côté Game est centralisée dans `GameQuerySet.published()` et réutilisée partout.

**Reco** : managers `VideoQuerySet.visible()` et `PlaylistQuerySet.visible()` dans `streaming/models.py`, sur le modèle exact de `GameQuerySet.published()`. Remplacer les usages externes et internes. Au passage, le champ `video_id` dupliqué entre `WatchSessionSerializer` et `WatchSessionBulkItemSerializer` peut devenir une factory de champ module-level.

### A2. Couche cache best-effort dupliquée + dépendance cross-app
**medium / medium** — `legal/cache.py:16-52`, `catalogs/cache.py:33-232`, `streaming/views.py:1`

`legal/cache.py` duplique mot pour mot la couche résiliente de `catalogs/cache.py` (`_CACHE_BACKEND_ERRORS`, `cache_get`/`cache_set`, bloc `delete_pattern`-ou-`clear` copié 3 fois) et le revendique en docstring. `streaming` importe directement depuis `catalogs.cache` (dépendance cross-app sur des primitives génériques).

**Reco** : créer `core/cache.py` avec les primitives (`safe_get`/`safe_set`/`safe_delete`, `cached_or_compute_with_lock`, `invalidate_prefix`). `catalogs/cache.py` garde ses clés/ETagMixin métier, `legal/cache.py` se réduit à ses clés, `streaming` importe depuis core. Cohérent avec le rangement des frontières du commit `8525f9f`.

### A3. Fixtures de test copiées-collées, factory-boy inutilisé
**medium / medium** — `favorites/tests/conftest.py`, `watch_history/tests/conftest.py`, `streaming/tests/conftest.py`, `users/tests/conftest.py`

Le même empilement Game→Creator→Playlist→Video est reconstruit à la main dans 4 conftest (111 appels `objects.create` au total), avec des dérives entre apps (favorites force `published_at`, watch_history non). `apps/api/CLAUDE.md` annonce factory-boy, installé mais **jamais utilisé** (aucune `DjangoModelFactory` dans le projet).

**Reco** : factories partagées (`GameFactory`, `CreatorFactory`, `PlaylistFactory`, `VideoFactory`) dans un module commun, les fixtures locales devenant de simples paramétrages (`PlaylistFactory(is_visible=False)`).

### A4. WatchSession redéclare ses timestamps
**low / quick-win** — `watch_history/models.py:33-34`

Seul modèle métier à re-déclarer `created_at`/`updated_at` au lieu d'hériter de `core.TimeStampedModel` (créé par le refactor #11). Définitions identiques → pas de migration générée (à vérifier en dry-run).

### A5. `continue_` ré-inline la chaîne de jointures
**low / quick-win** — `watch_history/views.py:192-202` vs `:79-88`

L'action `continue_` recopie le `select_related(...).prefetch_related(...)` déjà factorisé dans `_base_queryset()` → risque de N+1 silencieux sur `/continue/` au prochain champ ajouté. **Reco** : `self._base_queryset().filter(completed=False).order_by("-updated_at")`.

### A6. Filtre `?type=` des favoris dupliqué
**low / quick-win** — `favorites/views.py:66-72` et `:135-140`

Même bloc de filtrage dans `get_queryset` et `clear`. **Reco** : helper `_filter_by_type(qs, type_)`.

### A7. Prefetch « forme row » copié 3 fois
**low / quick-win** — `streaming/services.py:209-219, 243-258, 274-284`

Le triplet `select_related("game") + game_list_prefetch + Prefetch(to_attr="ordered_videos")` est copié dans `random_row_playlists`, `trending_queryset` et `row_playlists_by_ids` — trois copies d'un contrat implicite consommé par `PlaylistRowSerializer`. **Reco** : helper `_with_row_relations(qs)`.

### A8. Trois throttles Exempt* identiques
**low / quick-win** — `core/throttling.py:38-56`

Trois `allow_request` au corps identique. **Reco** : mixin `RenderExemptMixin` + trois classes `pass`.

### A9. Effacement des cookies d'auth dupliqué
**low / quick-win** — `users/auth/views.py:226-227`, `users/views.py:98-99`

La pose des cookies a son helper (`_cookie_kwargs`) mais pas leur effacement, copié entre logout et suppression de compte. **Reco** : `clear_auth_cookies(response)` à côté des constantes de noms de cookies dans `cookie_auth.py`.

---

## Axe 4 — Pratiques DRF & backend

### D1. Signal global non filtré
**medium / medium** — `catalogs/signals.py:135-144`

`@receiver(post_save)` + `@receiver(post_delete)` **sans sender** : le receiver d'invalidation ETag/sitemap est dispatché sur chaque écriture du projet entier (login, flush watch-progress toutes les quelques secondes via le player, toggle favori, blacklist de token…), le filtre `app_label` n'arrivant qu'après coup en Python.

**Reco** : enregistrer le receiver par-sender via une boucle sur les modèles concrets des apps concernées (`apps.get_app_config("catalogs").get_models()`…) dans `AppConfig.ready()` — DRY conservé, dispatch limité aux modèles pertinents, couplage explicite.

### D2. delete_pattern Redis à chaque save
**medium / medium** — `catalogs/cache.py:202-232`, `catalogs/management/commands/seed_catalog.py:783`

Chaque `post_save` catalogs/streaming déclenche **deux** `cache.delete_pattern` (= SCAN Redis O(keyspace)) : `etag:list:*` + `sitemap:*`. Au seed/import (un `save()` par jeu, ~313 jeux), autant de doubles SCAN.

**Reco** : (1) basculer l'invalidation sur un compteur de version (`cache.incr` d'une clé incluse dans la composition de l'ETag — pattern `_CACHE_VERSION` déjà présent) : O(1), zéro SCAN ; (2) context manager qui déconnecte les signaux pendant le seed/import et purge une fois à la fin.

### D3. Changement de mail sans re-vérification
**medium / medium** — `users/serializers.py:27-50`, `users/views.py:58-63`

L'inscription impose un double opt-in, mais `PATCH /v1/me/` écrit un nouvel e-mail directement sur un compte actif sans re-vérification (la docstring l'assume). Risque borné aujourd'hui (pas de reset par e-mail), mais devient une faille le jour où un reset arrive.

**Reco** : sortir `email` de `UserUpdateSerializer`, introduire un flux dédié (e-mail « pending » + lien de confirmation, réutilise `email_verification.py`). ⚠️ Modif de contrat OpenAPI → `make gen-types` + commit de `openapi.ts`.

---

## Axe 5 — Perf API

### C1. ETag liste : 5 agrégats cross-tables
**low / medium — à mesurer d'abord** — `catalogs/views.py:238-261`

`_compute_list_last_updated` agrège `MAX(updated_at)` sur 5 tables par variante de filtre du browse. Acceptable en l'état (cache 60 s). **Reco** : ne rien changer sans mesure (silk). Si ça domine : restreindre aux tables impactées par les filtres actifs, ou dénormaliser un `touched_at` sur Game bumpé par les signaux.

> Quatre autres pistes perf API (index trending, index browse couvrant, prefetch playlists non borné, `games_count` annoté) ont été **réfutées** avec EXPLAIN à l'appui — voir annexe.

---

## Axe 6 — DRY & architecture web (apps/web)

### B1. Pattern click-outside + Escape réimplémenté 5 fois
**medium / medium** — `Header.tsx:56-81`, `browse/SortMenu.tsx:83-89`, `creator/playlists/GameFilterAutocomplete.tsx:60-70`, `home/ContinueWatching.tsx:154-170`, `routes/profile.history.tsx:267-283`

Cinq `useEffect` quasi identiques (mousedown outside sur `document`), avec dérive déjà visible : SortMenu et GameFilterAutocomplete n'écoutent **pas** Escape, Header ajoute le focus-return. La convention du repo (« logique réutilisée dans 2+ composants → hook dans src/lib/ ») et les voisins `useFocusTrap`/`useScrollLock` montrent l'emplacement.

**Reco** : `src/lib/useDismissable.ts` — `useDismissable(ref, open, onDismiss, { escape?, returnFocus? })` + test miroir. Fige le comportement a11y (Escape systématique), ~70 lignes en moins. Le focus-trap complet (`useFocusTrap`) reste distinct.

### B2. Scaffolding localStorage dupliqué dans 4 hooks
**medium / medium** — `lib/useRecentSearches.ts`, `lib/useRecentlyViewed.ts`, `lib/useFavorites.ts`, `lib/useContinueWatching.ts`

Quatre paires `readStorage`/`writeStorage` structurellement identiques (garde SSR, `JSON.parse` défensif, validation, catch silencieux) + le même `useEffect` de sync cross-tab (`StorageEvent`). `useContinueWatching` documente lui-même la copie.

**Reco** : `usePersistedList<T>(storageKey, validate)` dans src/lib qui encapsule state lazy-init, read/write et l'écoute StorageEvent. Les 4 hooks gardent leur logique métier (TTL, cap, completed…). ~120 lignes de plomberie supprimées, plus de risque d'oublier la sync cross-tab ou la garde SSR.

### B3. Pages d'index Studios/Franchises jumelles
**medium / medium** — `components/StudiosIndexPage.tsx:101-269`, `components/FranchisesIndexPage.tsx:102-260`

La « duplication acceptée » documentée (leaves différentes) est dépassée : `HeroStat` copié **au caractère près**, sticky bar search+LetterNav identique, panel « top » identique, `LetterSection` et hooks de filtre dupliqués alors que `useTaxonomyIndexFilter` générique existe.

**Reco** : sans générifier les leaf cards (le point réellement acté), extraire les pièces verbatim : `HeroStat`, `IndexStickyBar`, `IndexLetterSection<T>` (props `renderCard`), et consommer `useTaxonomyIndexFilter` directement dans les deux pages.

### B4. Routes /platforms et /age-ratings jumelles
**medium / medium** — `routes/platforms.tsx:111-211`, `routes/age-ratings.tsx:106-188`

Hors logique de groupage (légitimement différente), tout le rendu est dupliqué : header, early-returns, `ManufacturerSection` vs `OrganizationSection` au même squelette, `PlatformCard` vs `RatingCard` aux classNames strictement identiques.

**Reco** : `GroupedIndexSection` + `IndexLinkCard` paramétrés ; déplacer le contenu vers `components/` (convention studios/franchises), routes/ ne gardant que loader/meta/HydrationBoundary.

### B5. Hooks de migration localStorage → compte jumeaux
**low / quick-win** — `lib/useMigrateLocalFavoritesOnLogin.ts`, `lib/useMigrateLocalWatchOnLogin.ts`

Même machine copiée à ~90 % (gardes, parse défensif, `bulkUpsert` + cleanup). **Reco** : `useMigrateLocalDataOnLogin<TStored, TPayload>(storageKey, toPayload, mutate)`, chaque hook tombant à ~10 lignes. ⚠️ Hooks liés aux droits utilisateur → vérifier `apiHooksContract.test.ts` (consigne RGPD du CLAUDE.md).

### B6. Fallback gradient creator hardcodé
**low / quick-win** — `home/ContinueWatching.tsx:145`, `routes/profile.history.tsx:262`

`{ from: "#a855f7", to: "#ec4899" }` dupliqué hors de `lib/colors.ts` (le module dédié), et `#a855f7` doublonne le token `--color-accent-to`. **Reco** : `creatorGradient(slug?)` dans `lib/colors.ts` ; se règle avec l'extraction du `CreatorChip` (cf. B10).

### B7. Pluralisation manuelle (×20+)
**low / quick-win** — partout (`grep '> 1 ? "s" : ""'`)

20+ ternaires de pluralisation, avec variantes piégeuses (`jeu${n > 1 ? "x" : ""}`, accord verbal `seron${n > 1 ? "t" : "a"}`). **Reco** : `pluralize(count, singulier, pluriel?)` dans `packages/utils` (partagé web/mobile), remplacement opportuniste au fil des PRs.

### B8. viewMode persisté à la main hors convention Zustand
**low / quick-win** — `routes/browse.tsx:69-91`

`useState` + `useEffect` + double try/catch pour une préférence UI persistée, alors que le pattern canonique du repo est Zustand + middleware `persist` (`consent/store.ts`). Idem `studioGamesViewMode` et densités game-detail. **Reco** : petit store `persist` des préférences d'affichage réutilisant les `STORAGE_KEYS` existants comme `name`.

### B9. profile.history.tsx — 447 lignes
**low / quick-win** — `routes/profile.history.tsx`

Route la plus longue du repo : route + `HistoryRow` (card complète avec mutations + kebab) + skeleton dans un seul fichier. **Reco** : extraire `HistoryRow` dans `components/profile/` (convention déjà appliquée à browse/, game-detail/, studio/) — candidat direct au hook B1 et au composant B10.

### B10. Card vidéo + menu kebab dupliquée (ContinueCard / HistoryRow)
**medium / medium** — `home/ContinueWatching.tsx:136-247`, `routes/profile.history.tsx:254-424`

~80 lignes quasi verbatim entre les deux cards : calcul de progression, fallback gradient (B6), useEffect kebab (B1), dropdown `role="menu"` aux mêmes classNames.

**Reco** : extraire `WatchActionsMenu` (kebab + dropdown reset/remove), `computeWatchProgress()` dans src/lib, et un `CreatorChip`. Les deux cards gardent leur layout (row vs poster) mais partagent logique et menu.

---

## Axe 7 — Frontière packages/ & parité web↔mobile

### P1. ApiError dupliquée, retry divergents
**medium / medium** — `apps/web/src/api/client.ts:42`, `apps/mobile/src/api/client.ts:5`, `apps/web/src/root.tsx:84`, `apps/mobile/app/_layout.tsx:31`

Classe `ApiError` copiée à l'identique des deux côtés → la factory partagée ne peut pas raisonner sur les erreurs, et les QueryClient divergent : web `retry: 1` (re-tente même les 404 → double fetch sur chaque page introuvable), mobile exclut les 4xx.

**Reco** : monter `ApiError` dans `packages/api-client` (ré-export depuis les clients pour préserver les imports) + prédicat partagé `retryPolicy(failureCount, error)` consommé par les deux QueryClient.

### P2. Recherche globale hors factory api-client
**medium / medium** — `apps/web/src/components/search/useGlobalSearchData.ts:28-93`

Seul endroit des deux apps qui hand-roll des queries : `apiFetch` direct, queryKeys `["global-search", ...]` hors factory, `staleTime` hardcodé ×4 — en violation de la convention « passer par les hooks de @gamestackr/api-client ».

**Reco** : `createSearchHooks(deps)` (ou `useGlobalSearch(query)` basé sur `useQueries`) dans `packages/api-client/src/hooks/`, entrées `queryKeys.search.*`. Réutilisable le jour où le mobile gagne la recherche globale ; exporter `PaginatedCreators` dans types.ts au passage.

### P3. Libellés de statut dupliqués et divergents
**medium / quick-win** — `packages/constants/src/index.ts:65-73`, `packages/utils/src/gameLabels.ts:94-100`

Deux mappings du même enum backend : `RELEASE_STATUS_LABELS` (« Accès anticipé », typé `Record<string, string>`) vs `STATUS_LABELS` (« Early Access », typé `Status359Enum`). Un même jeu s'affiche différemment entre la liste Browse et les ReleaseCard — incohérence FR/EN **visible utilisateur**.

**Reco** : consolider en un seul mapping typé `Status359Enum` (dans `gameLabels.ts`), trancher la traduction une fois, migrer via `rename-safely`.

### P4. Contrat favoris divergent web/mobile
**medium / medium** — `apps/web/src/lib/useFavorites.ts`, `apps/mobile/src/favorites/useFavorites.ts`

Même endpoint, deux surfaces incompatibles (`isFavorite(type, id)` vs `isFavorite(target)` ; `remove(type, id)` vs `remove(favoriteId)`), helpers purs bloqués dans apps/web alors que le précédent watch a montré le bon pattern (`packages/api-client/src/watch/watchTracking.ts`).

**Reco** : `packages/api-client/src/favorites/` sur le modèle de `watch/` : `FavoriteEntry`, `favoriteKey`, `remoteToEntry`, validation, signature unifiée. La parité mobile (Phase C) n'aura plus qu'à brancher AsyncStorage.

### P5. Machine à états du tracking player dupliquée
**medium / large** — `apps/web/src/lib/useYouTubePlayer.ts:119-306`, `apps/mobile/src/watch/useVideoTracking.ts:49-147`

Seuls les prédicats purs sont mutualisés (`watchTracking.ts`) ; toute l'orchestration stateful (refs `lastFlushedRef`/`hasSeekedRef`, seek-once avec pré-chargement anti-re-propagation, `Math.floor` avant flush, flush forcé pause/ended/background/unmount, polling non empilé) est ré-implémentée deux fois avec les mêmes invariants subtils.

**Reco** : contrôleur agnostique `createTrackingController({ getCurrentTime, getDuration, seekTo, onProgress })` dans `packages/api-client/src/watch/`, testable en pur. Web et mobile ne gardent que le glue plateforme. Chantier à planifier (pas un quick-win).

### P6. TaxonomyKind + KIND_LABELS dupliqués
**low / quick-win** — `apps/web/src/lib/taxonomyHub.ts:7-22`, `apps/mobile/src/components/TaxonomyHubScreen.tsx:11-43`

Type union + mapping copiés à l'identique web/mobile ; ajouter une taxonomy impose une synchro manuelle. Piège bonus : `@gamestackr/utils` exporte déjà un **autre** `KIND_LABELS` (sens différent). **Reco** : `TAXONOMY_KIND_LABELS` dans `@gamestackr/constants`, nom non ambigu.

### P7. Exports de packages non câblés
**low / quick-win** — `packages/utils/src/dates.ts:14`, `packages/constants/src/index.ts:53`

`formatRelative` : aucun consommateur applicatif (seul son test l'importe) — code mort à trancher. `SEARCH_DEBOUNCE_MS = 500` : jamais importé, la valeur est re-hardcodée des deux côtés (`useDebounced(searchInput, 500)`). **Reco** : brancher la constante (2 lignes ×2), supprimer ou brancher `formatRelative`.

### P8. Règle de reprise et label épisode dupliqués
**low / quick-win** — `apps/web/src/routes/playlists.$id.videos.$youtubeId.tsx:239-242`, `apps/mobile/src/watch/useResumePosition.ts:20`

La règle anti « ENDED immédiat » (`completed → repart de 0`) est implémentée deux fois, et le label épisode diverge déjà (web « EP 04 » paddé vs mobile « EP 4 »). **Reco** : `resumeStartSeconds()` et `formatEpisodeLabel()` dans `watchTracking.ts` qui héberge déjà les règles voisines.

---

## Annexe — pistes examinées et écartées

Conservées ici pour éviter de ré-instruire de fausses pistes lors d'un prochain audit :

| Piste | Pourquoi écartée |
|---|---|
| Throttles par-IP « inopérants » derrière Passenger | Faux : DRF `get_ident` utilise X-Forwarded-For (fourni par la prod Passenger avec l'IP réelle) quand `NUM_PROXIES` n'est pas défini. |
| Index manquant pour `trending` (scan WatchSession) | La requête est pilotée par Playlist en LEFT JOIN sur l'index FK implicite `video_id` — pas de full scan. |
| Index browse non couvrant (cursor `-created_at`) | EXPLAIN réel : scan ordonné sur l'index sans filesort, deep cursor en `range` (seek direct) — le comportement anti-OFFSET voulu. |
| `PlaylistViewSet.list` préfetch tout l'array `videos` | Tradeoff délibéré documenté : web et mobile consomment l'array complet (accordéon). La borner casserait le front. |
| `games_count` annoté coûteux sur Platform/Company | L'ETagMixin retourne 304 sans exécuter le queryset annoté ; `_list_last_updated` est cachée 60 s. |
| Purge favorites/watch-sessions sans throttle dédié | Endpoints user-scoped idempotents déjà couverts par le throttle `user` ; aucun scénario d'attaque ne tient. |
| Filtrage manuel des query params (vs django-filter) | Convention établie du repo pour les endpoints user-scoped à 1-2 filtres, documentée via `@extend_schema`. |
| Validation du mot de passe de suppression dans la vue | Cohérent avec le reste du repo (les checks de credentials vivent dans les vues, les serializers ne valident que la forme). |
| Cookies httpOnly sans `enforce_csrf` non documenté | Posture délibérée documentée dans `settings/production.py` + test de non-régression sur `SameSite=Lax` existant. |
| Logique favoris/historique anonymes « non mutualisée » | La couche pure partagée existe déjà (`watchTracking.ts`) ; le reste est couvert par P4 (favoris) sans sur-abstraire. |
| `useEffect` de dérivation de la queue home | Design intentionnel : action Zustand (store externe), pas un setState local — le déplacer au render violerait les règles React. |
| Clés/TTL localStorage à monter dans `@gamestackr/constants` | Prémisse fausse : le mobile n'a ni recently-viewed ni favoris anonymes — valeurs web-only à ce stade. |

---

## Plan d'exécution suggéré

1. **PR sécurité** (P0) : S1 (helmet sur server.mjs) + S2 (throttle username token mobile) — petites, indépendantes, testables.
2. **PR perf web** (P0) : W1 + W2 (framer + GlobalSearch hors du critique), puis W3 (manualChunks) une fois les chunks stabilisés. Mesurer `_layout-*.js` avant/après.
3. **PRs DRY backend** : A2+D1+D2 ensemble (cache + signaux = même zone), puis A1 (managers visible), A3 (factories), les quick-wins A4–A9 regroupés en une PR « chore(api): dédoublonnage ».
4. **PRs DRY web** : B1+B10+B9 ensemble (useDismissable + WatchActionsMenu + extraction HistoryRow = même zone), B2, B3+B4.
5. **PRs packages** : P1 (ApiError/retry), P3+P6+P7+P8 en une PR « quick-wins constants/utils », P2 (recherche), P4 (favoris). P5 à planifier avec la parité mobile.
6. **D3** (flux e-mail) : à cadrer avec `api-architect` avant impl (contrat OpenAPI impacté).

Rappels transverses : toute modif serializer/viewset → `make gen-types` + commit `openapi.ts` (gate CI `api-types-drift`) ; hooks liés aux droits utilisateur → tenir `apiHooksContract.test.ts` à jour ; gates par surface (`make api-test`/`api-lint`, `web-typecheck`/`web-test`) avant chaque PR.

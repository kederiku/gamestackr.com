# Plan de refonte du monorepo

Le [document de conception](../specs/2027-01-01-architecture-design.md) décrit les invariants. Les tests de caractérisation des deux applications restent les points de contrôle de leurs interfaces.

## Global Constraints

Travailler sur `refactor/architecture-monorepo`. Préserver le rendu, les URL, les données persistées, le schéma OpenAPI et les migrations Django. Pas de nouvelle dépendance. Chaque lot passe ses suites ciblées et le lint des fichiers modifiés avant un commit conventionnel limité à ces fichiers.

## Review Focus

Surveiller l'ordre des tirages de l'accueil, les références sérialisées de Django, l'attribution de la progression à l'épisode quitté, la purge des données locales et l'isolation du cache SSR.

### Task 1 — Navigation Expo et accueil partagé

- [ ] Reproduire les deux TS2345 avec `make mobile-typecheck`. Dans `apps/mobile/app/(app)/search.tsx` et les props de `src/components/{HomeRow,home/RowHeader}.tsx`, propager `Href` d'Expo Router sans cast. Supprimer la directive Biome inutile dans `src/watch/useVideoTracking.ts`. Retester, puis commit dédié.
- [ ] Vérifier les tests des deux stores d'accueil. Créer `packages/utils/src/homeRows.ts` avec `generateHomeRows(sources: HomeSources): HomeRow[]` et `MIN_GAMES_PER_ROW` exportés via l'index. Conserver l'ordre des tirages, le seuil de 10, les plafonds 15/15/25, les priorités genre, franchise, tag et un créateur après cinq rangées de jeux.
- [ ] Adapter `apps/{web,mobile}/src/home/store.ts` et leurs composants HomeRow. Garder les exports existants, 8/3 rangées initiales, la version 5 et la pagination des stores. Assurer le déterminisme des tests si le mock de shuffle change de portée. Lancer `pnpm --filter web test stores/home HomeRow`, `pnpm --filter mobile test home-store home-row search`, les typechecks et committer.

### Task 2 — Lectures du catalogue et médias

- [ ] Déplacer `GAME_LIST_PREFETCH` et `game_list_prefetch(prefix: str = "")` de `catalogs/serializers/game.py` dans `catalogs/queries/game_cards.py`, garder les réexports et brancher directement les services catalogue, streaming et les favoris. Vérifier les tests de nombre de requêtes et des favoris, puis committer.
- [ ] Caractériser dans `catalogs/tests/test_backfill_command.py` la conservation du statut et du nom en attente. Extraire dans `catalogs/image_processing.py` la fabrication des dérivés à partir du nom et du stockage, avec dimensions, blurhash et index trié des formats. Conserver les politiques distinctes de nettoyage et de mise à jour dans `catalogs/models.py` et `management/commands/backfill_asset_variants.py`. Vérifier les tests de médias avec pytest dans Docker puis committer.

### Task 3 — Modules Django du catalogue

- [ ] Dans `apps/api/apps/catalogs`, caractériser le registre de modèles, l'administration et les chemins historiques de téléversement. Répartir `admin.py` dans `admin/` par domaine (jeux, sociétés, sorties, médias et référentiels). Garder les noms importés, les actions et l'ordre d'enregistrement si observable. Adapter les exceptions Ruff limitées aux classes admin. Tester puis committer.
- [ ] Répartir `models.py` dans `models/` avec les mêmes domaines, garder les réexports, les huit fonctions de chemin dans le module public, le stockage, l'app label et les historiques. Éviter les cycles. Lancer `docker compose exec -T web python manage.py makemigrations --check --dry-run` et `make api-test` sur base de test MariaDB. Aucun nouveau fichier de migration. Commit distinct.

### Task 4 — Favoris et progression partagés

- [ ] Dans `packages/api-client/src/{favorites,watch}`, partager le contrat des listes, leur validation et les opérations locales et distantes. Utiliser les hooks réseau existants, sans modifier la surface de `createApiHooks`. Dans les deux applications ne garder que les adaptateurs de session et de stockage. Tester les contacts avec les deux stores et les fonctions de mutation stables. Un commit par domaine.
- [ ] Mutualiser les conversions des données anonymes, ignorer les entrées nulles et protéger les accès au stockage. Extraire l'orchestration commune aux deux migrations mobiles. Ajouter des tests de données mixtes dans les suites `useMigrateLocal*` et contrôler la purge au succès exclusivement. Commit séparé.

### Task 5 — Lecteurs web et Expo

- [ ] Dans `apps/web/src/routes/playlists.$id.videos.$youtubeId.tsx`, garder les exports React Router, les paramètres, les métadonnées et l'hydratation. Extraire dans `src/watch/` l'écran et les effets de progression. Conserver les callbacks de navigation, la reprise, l'autoplay, le beacon et le verrouillage de l'épisode quitté. Lancer les tests Vitest de la route, du lecteur et des hooks, puis committer.
- [ ] Dans `apps/mobile/app/(app)/playlists/[id]/videos/[youtubeId].tsx`, garder la navigation et les paramètres. Isoler la composition de l'écran, les détails d'épisode et le cycle de lecture dans `src/watch/`. Conserver orientation, gestes et dernière progression. Lancer `pnpm --filter mobile test video-player watch-hooks`, typecheck et committer.

### Task 6 — Chargement public en SSR

- [ ] Séparer de `apps/web/src/lib/routeData.ts` le transport public dans `src/ssr/`. Conserver le cache 5 min, le jeton et les trois tentatives supplémentaires sur 429 exclusivement côté serveur, les erreurs 404/503 et le client de requêtes par chargement. Vérifier les tests routeData et catalogRoutes.
- [ ] Extraire la sérialisation des filtres catalogue de `packages/api-client/src/hooks/catalogs.ts` pour la réutiliser dans le chargement de l'accueil. Tester la même clé à l'hydratation, la dégradation des données secondaires et la construction SSR. Vérifier l'absence de jeton dans le client puis committer.

### Task 7 — Contrôle des dépendances et intégration

- [ ] Tester sur des imports valides et interdits une vérification automatique des dépendances entre applications et packages à partir de TypeScript. La brancher à la vérification du dépôt et documenter les points d'entrée et conventions dans le README.
- [ ] Lancer les suites complètes des trois applications, les deux typechecks, le build web, le lint et le formatage, les migrations à blanc et la comparaison OpenAPI. Relire le diff complet, faire corriger les écarts et revérifier la branche.

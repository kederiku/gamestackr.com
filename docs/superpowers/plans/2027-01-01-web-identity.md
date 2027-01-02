# Plan de refonte du site GameStackr

> Suivi par lots avec superpowers:subagent-driven-development. Cocher après revue et tests.

**Objectif** — Refaire les 31 routes de découverte, lecture et gestion de compte avec une identité commune.

**Architecture** — Les tokens de styles/globals.css alimentent Tailwind et les composants visuels. Les routes conservent leurs données. Les chemins ci-dessous sont relatifs à apps/web/src.

**Stack** — React 19, React Router 7 SSR, Tailwind 4, Vitest et Testing Library.

**Spec** — [Identité web](../specs/2027-01-01-web-identity-design.md)

## Contraintes communes

Travailler dans apps/web et ses tests miroir. Conserver contrats, URL, textes factuels, comportement, SSR et accessibilité. CSS partagé fourni par le responsable de l’intégration. Utiliser bg-bg, bg-bg-card, bg-bg-elevated, bg-bg-chip, border-bg-divider, text-text, text-text-muted, text-text-dim, text-accent. Fond bg-accent exige text-on-accent. Supprimer les dégradés de marque et halos. Les titres h-display-xl, h-display-lg sont condensés, les textes et petits titres en Geist. Classes partagées page-shell (largeur et gouttières), action-primary, action-secondary, action-icon, field-control et field-label. Composant Brand dans @/components/Brand, props className et compact optionnelles, sans lien. Pas de libellé décoratif avant le titre. Éviter les actions masquées au tactile. Conserver un seul main. Biome et tests ciblés via pnpm --filter web test avant commit par chemins.

## Points à contrôler

Images absentes ou cassées, titre long à 320 px, geste tactile sans survol, Échap et retour de focus, hydratation sans nouveau fetch. Vérifier également l'absence de débordement à 390 et 1280 px.

### Lot 1 — Identité et navigation

- [x] Ajouter des assertions de contraste dans tests/lib/designTokens.test.ts et vérifier l’échec sur le gris historique. Couvrir Échap et retour du focus dans tests/components/Header.test.tsx.
- [x] Remplacer les tokens dans styles/globals.css. Intégrer le signe de lecture dans components/Brand.tsx, root.tsx, Header.tsx, Footer.tsx et les ressources publiques. Revoir GlobalSearch, Chip, les dialogues, CookieBanner et routes/_layout.tsx avec lien d'évitement.
- [x] Exécuter les tests Header, GlobalSearch et designTokens. Contrôler navigation et recherche sur téléphone et ordinateur. Commit du socle puis de la navigation.

### Lot 2 — Compte, formulaires et pages de service

- [x] Ajouter un test de la structure accessible du cadre d'authentification, vérifier l’échec. Extraire components/auth/AuthFrame.tsx et partager le rendu des champs et du bouton de soumission entre routes/login.tsx, register.tsx, verifier-email.tsx et mot-de-passe-oublie.tsx. Conserver la 2FA et les retours après connexion.
- [x] Recomposer profile*, favorites, contact, not-found, LegalPage, LegalDocument, RouteError et leurs composants spécialisés. Vérifier les actions tactiles de l’historique, les états vides et les longs textes.
- [x] Tester les routes concernées (auth, profil, favoris, contact, erreurs). Revoir les états déconnectés et commit par parcours.

### Lot 3 — Accueil et cartes

- [x] Couvrir l’erreur d’image, les commandes de carrousel désactivées et la sélection clavier avec GameImage, Carousel et HomeHero dans tests/components. Vérifier les échecs.
- [x] Refaire components/home, HomeRow, routes/home.tsx, Carousel, GameImage et PlaceholderImage. Partager le rendu entre GameCard, GameCardGrid et studio/StudioGameCardGrid en conservant les préchargements distincts. Servir les illustrations depuis public/art.
- [x] Vérifier les tests concernés et routes/home-ssr. Examiner les jeux sans images et les titres longs à trois largeurs. Commit des illustrations, des cartes et de l’accueil.

### Lot 4 — Catalogue et catégories

- [x] Vérifier les tests de routes et filtres, ajouter une assertion de navigation ou de structure manquante et constater son échec avant refactorisation.
- [x] Unifier les en-têtes et les vues de routes/browse.tsx, components/browse, GameGrid, des six index et six pages de catégories et de leurs composants taxonomy, franchise et studio. Garder le partage d’URL, la grille, la liste et les filtres mobiles. Exclure les cartes de la tâche 3.
- [x] Lancer les tests browse, taxonomy, franchise, studio. Contrôler listes, filtres et index réels avant commit.

### Lot 5 — Jeux, créateurs et lecteur

- [x] Couvrir le repère main unique ou la réduction de mouvement dans les tests des fiches. Vérifier l’échec.
- [x] Recomposer routes/games.$slug.tsx, creators.$slug.tsx, components/game-detail, creator, watch, les listes vidéo et les vues de watch. Maintenir les ancres, la navigation d’épisodes, les reprises et la lecture automatique.
- [x] Exécuter les suites game-detail, creator, watch, vidéo et playlists. Contrôler les fiches et le lecteur avant commit.

### Lot 6 — Revue et documentation

- [x] Rechercher les restes de l’ancienne identité. Inspecter le rendu en conditions réelles, clavier et tactile, corriger par lots puis contrôler les corrections.
- [x] Synchroniser apps/web/DESIGN.md et DESIGN_TOKENS.md avec les primitives livrées. Vérifier make web-typecheck, make web-test, make lint, make web-build-check et git diff --check. Faire relire le diff complet, traiter les constats et valider la branche locale.

## Résultats de l’intégration

- Les [règles graphiques](../../../apps/web/DESIGN.md) et le [guide des composants](../../../apps/web/DESIGN_TOKENS.md) décrivent la version livrée. Les [sources des illustrations](../art-web.md) précisent leur usage en l’absence de visuel.
- Les contrôles dans le navigateur ont couvert des largeurs de 320 à 1 440 px, le clavier, les filtres et index, la navigation entre jeux, séries et épisodes, les formulaires publics et les pages de service. Les écrans protégés ont été vérifiés avec les tests de session simulée.
- La revue des sources a conduit à corriger le focus après activation d’une recherche récente, la portée annoncée de l’effacement d’historique, les contenus de studio au rendu serveur, la taille des confirmations en paysage et la relance de la pagination.
- Les deux vidéos essayées dans le catalogue local sont indisponibles chez YouTube. Le message d’échec et le changement d’épisode ont été vérifiés dans le navigateur. Les tests simulent la lecture, la progression et l’enchaînement automatique.
- La suite web a validé 1 648 tests dans 191 fichiers. Le contrôle TypeScript, le lint du dépôt et le contrôle SSR avec API simulée ont réussi. La revue de suivi n’a relevé aucun blocage dans les corrections.

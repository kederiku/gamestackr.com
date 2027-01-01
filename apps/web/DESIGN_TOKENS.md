# Aide-mémoire du site web

[DESIGN.md](DESIGN.md) décrit les choix visuels. [globals.css](src/styles/globals.css) définit le thème Tailwind, les styles de base et les classes composées. Les composants ci-dessous se trouvent dans [src/components](src/components).

| Besoin | À réutiliser |
| --- | --- |
| Aligner une page | `page-shell`, puis `GameGrid` pour les jeux et `GAME_GRID_CLASSES` pour leur squelette |
| Titrer et légender | `h-display-xl`, `h-display-lg`, `eyebrow`, `text-meta` |
| Parcourir des jeux | `GameResults` pour la grille ou la liste, `Carousel` pour une rangée horizontale |
| Parcourir des séries | `home/PlaylistCarousel` pour une sélection, `PlaylistAccordion` pour accéder à ses épisodes |
| Charger une page supplémentaire | `LoadMore` pour le bouton et le défilement automatique, `RetryNotice` pour relancer une requête en échec |
| Afficher un jeu | `GameCardGrid` en grille, `GamePoster` pour la jaquette, `GameImage` pour le visuel seul |
| Ouvrir une destination | `Link` avec `action-primary`, `action-secondary` ou `action-icon` et un nom accessible |
| Structurer une page de connexion | `auth/AuthFrame` et `AuthHeading` |
| Afficher des indicateurs de fiche | `taxonomy/HeroStat` dans une liste de définitions |
| Valider un formulaire | `PrimaryButton` avec `type="submit"`, `label` et `loading` |
| Saisir du texte | `TextField` avec `label` et `error`, ou `field-label` et `field-control` pour une zone multiligne |
| Filtrer | `Chip` avec `active` et `onClick`, ou `to` pour naviguer |
| Relier une entrée d’index | `taxonomy/IndexLinkCard` ou `card-interactive` |
| Signaler un résultat | `text-status-error`, `text-status-success`, `text-status-warning` |

Tailwind ajoute son préfixe au nom du jeton. Ainsi `--color-bg-card` donne `bg-bg-card` et `--color-text-muted` donne `text-text-muted`. Associer `bg-accent` à `text-on-accent`.

Les [illustrations éditoriales](../../docs/superpowers/art-web.md) apparaissent quand le visuel du catalogue manque ou ne charge pas. Pour une sélection, `coverIndices` répartit les jaquettes et `gameScenes` répartit les panoramas. Les vignettes officielles disponibles restent prioritaires.

Avant livraison, vérifier le focus visible, la pause au clavier et la réduction des animations. Après une modification du thème, synchroniser les valeurs de [DESIGN.md](DESIGN.md) et les aperçus de [design.json](.impeccable/design.json).

---
name: GameStackr
description: La pile de lecture du site web francophone
colors:
  bg: "#0c0f14"
  bg-elevated: "#14181f"
  bg-card: "#191e26"
  bg-chip: "#222832"
  bg-chip-active: "#303844"
  bg-divider: "#303742"
  bg-glass: rgb(12 15 20 / 94%)
  overlay: rgb(4 7 11 / 60%)
  overlay-strong: rgb(4 7 11 / 90%)
  spotlight-scrim: rgb(6 10 16 / 74%)
  overlay-vignette: rgb(12 15 20 / 70%)
  text: "#f5f6f1"
  text-muted: "#bdc5d0"
  text-dim: "#a4afbf"
  text-faint: "#7e8a9b"
  accent: "#d3fa54"
  accent-hover: "#e2ff89"
  on-accent: "#151c09"
  accent-muted: rgb(211 250 84 / 11%)
  accent-ring: rgb(211 250 84 / 52%)
  success: "#40d6af"
  success-bg: rgb(64 214 175 / 13%)
  danger: "#e44257"
  danger-solid: "#b4243c"
  danger-hover: "#9c1931"
  warning: "#ffba52"
  status-error: "#ff929c"
  status-success: "#6aebc8"
  status-warning: "#ffd58a"
typography:
  hero:
    fontFamily: '"Barlow Condensed", "Arial Narrow", sans-serif'
    fontSize: clamp(2.375rem, 5.25vw, 5.375rem)
    fontWeight: 800
    lineHeight: 0.94
    letterSpacing: -0.015em
  display-xl:
    fontFamily: '"Barlow Condensed", "Arial Narrow", sans-serif'
    fontSize: clamp(2.5rem, 5vw, 4.25rem)
    fontWeight: 700
    lineHeight: 1.02
    letterSpacing: -0.015em
  display-lg:
    fontFamily: '"Barlow Condensed", "Arial Narrow", sans-serif'
    fontSize: clamp(1.75rem, 2.5vw, 2.375rem)
    fontWeight: 700
    lineHeight: 1.02
    letterSpacing: -0.015em
  body:
    fontFamily: '"Geist Variable", system-ui, sans-serif'
    fontSize: 1rem
    fontWeight: 400
    lineHeight: 1.5
  action:
    fontFamily: '"Geist Variable", system-ui, sans-serif'
    fontSize: 0.875rem
    fontWeight: 600
    lineHeight: 1.4285714285714286
  label:
    fontFamily: '"Geist Variable", system-ui, sans-serif'
    fontSize: 0.875rem
    fontWeight: 500
    lineHeight: 1.4285714285714286
  shortcut:
    fontFamily: '"Geist Mono Variable", ui-monospace, monospace'
    fontSize: 0.75rem
    fontWeight: 400
    lineHeight: 1.3333333333333333
rounded:
  button: 0.625rem
  card: 0.875rem
  modal: 1.25rem
  pill: 9999px
spacing:
  "2": 0.5rem
  "3": 0.75rem
  "4": 1rem
  "5": 1.25rem
  "6": 1.5rem
  "8": 2rem
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.on-accent}"
    rounded: "{rounded.button}"
    typography: "{typography.action}"
    padding: 0 1.25rem
  button-primary-hover:
    backgroundColor: "{colors.accent-hover}"
  button-danger:
    backgroundColor: "{colors.danger-solid}"
    textColor: "{colors.text}"
    rounded: "{rounded.button}"
    typography: "{typography.action}"
    padding: 0 1.25rem
  button-danger-hover:
    backgroundColor: "{colors.danger-hover}"
  button-secondary:
    backgroundColor: "{colors.bg-chip}"
    textColor: "{colors.text}"
    rounded: "{rounded.button}"
    typography: "{typography.action}"
    padding: 0 1.25rem
  button-icon:
    backgroundColor: "{colors.bg-chip}"
    textColor: "{colors.text}"
    rounded: "{rounded.button}"
    typography: "{typography.action}"
    padding: "0"
    size: 2.75rem
  field:
    backgroundColor: "{colors.bg}"
    textColor: "{colors.text}"
    rounded: "{rounded.button}"
    typography: "{typography.body}"
    padding: 0.75rem 0.875rem
  chip:
    backgroundColor: "{colors.bg-chip}"
    textColor: "{colors.text}"
    rounded: "{rounded.button}"
    typography: "{typography.label}"
    padding: 0.375rem 0.75rem
  chip-active:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.on-accent}"
    rounded: "{rounded.button}"
    typography: "{typography.label}"
    padding: 0.375rem 0.75rem
  navigation:
    backgroundColor: "{colors.bg}"
    textColor: "{colors.text-muted}"
    typography: "{typography.label}"
    height: 4rem
  brand:
    textColor: "{colors.text}"
  poster:
    backgroundColor: "{colors.bg-card}"
    textColor: "{colors.text}"
    rounded: "{rounded.card}"
---
# Système visuel de GameStackr

## Overview

**La pile de lecture**

Le signe de GameStackr empile trois plans et découpe un triangle de lecture dans le premier. On retrouve cette idée en parcourant le site. Les jaquettes servent à choisir un jeu, le triangle indique où lancer la vidéo et un trait citron montre où reprendre.

Les images gardent leurs propres couleurs. Autour d’elles, le fond encre et les filets mats délimitent les commandes. Sur un écran étroit, le titre peut prendre plusieurs lignes et repousser les actions vers le bas sans masquer le haut du panorama.

**Repères**

- Titres ivoire condensés
- Jaquettes verticales et scènes panoramiques
- Commandes et progression citron

## Colors

Le citron ressort sur une échelle de gris bleutés. Les messages ont leurs propres couleurs.

- **Citron** signale l’action principale, la sélection, la progression et le focus. Poser le texte sombre `on-accent` sur les aplats. Pour signaler une ligne en cours de lecture, utiliser le fond translucide `accent-muted`.
- **Encre** couvre la page et la navigation. Passer à `bg-elevated` pour les panneaux, à `bg-card` pour les cartes et à `bg-chip` pour les commandes secondaires.
- **Ivoire** porte les titres et le texte courant. Réserver `text-muted` aux informations secondaires, `text-dim` aux précisions et `text-faint` aux contours de champ.
- **Rose, menthe et ambre** distinguent erreur, succès et avertissement. Employer les variantes `status-*` pour le texte et préciser le résultat en toutes lettres.

## Typography

Barlow Condensed en capitales donne de la place aux titres longs. Le titre du panorama d’accueil est plus serré et plus gras que celui des fiches. Employer `h-display-xl` pour une fiche et `h-display-lg` pour une section.

Geist garde la casse du texte courant, des actions et des noms sous les jaquettes. Pour les métadonnées, les chiffres tabulaires de `text-meta` alignent les durées. Geist Mono distingue les raccourcis clavier et les codes de connexion.

## Layout

La page centrée atteint 1 680 px au maximum. Les marges intérieures passent de 1 rem à 1,5 rem dès 40 rem, puis à 2 rem dès 64 rem. Espacer les commandes proches de 0,5 rem.

La grille du catalogue passe de deux à trois colonnes à 40 rem, puis à quatre à 48 rem. À partir de 64 rem, elle remplit la largeur disponible avec des colonnes de 10,5 rem minimum. Les gouttières horizontales passent de 0,75 à 1,25 rem dès 40 rem et les espacements verticaux de 1,5 à 2 rem dès 64 rem.

## Elevation & Depth

Un filet de 1 px suffit à séparer les surfaces opaques. L’ombre courte de `shadow-card` détache le bouton de retour en haut. L’ombre plus étendue de `shadow-popover` situe les menus et dialogues devant le contenu. Sur le panorama, un dégradé assombrit la zone de lecture et laisse le reste du visuel dégagé.

## Shapes

Les commandes, champs et filtres partagent le rayon `button`. Découper les jaquettes au rayon `card` et les panoramas au rayon `modal`. Garder le contour de focus à l’extérieur du cadre de l’image. Le cercle identifie notamment les avatars et la pause du carrousel.

## Motion

Le trait citron du panorama donne le temps restant avant le jeu suivant. Le reste de l’interface réagit au geste qui vient d’être fait. Garder les commandes à leur place pendant les transitions.

| Durée | Jeton CSS | Exemples |
| --- | --- | --- |
| 140 ms | `--duration-fast` | Couleur au survol, ouverture d’un menu, disparition d’un résultat |
| 200 ms | `--duration-normal` | Fond du sélecteur, chevron et panneau dépliant, entrée d’un dialogue |
| 320 ms | `--duration-slow` | Fondu des illustrations de l’accueil, retour ponctuel sur un code invalide |

Utiliser `--ease-out` pour ralentir à l’arrivée. Pour Framer Motion, importer `motionDuration` et `easeOut` depuis [motion.ts](src/lib/motion.ts). [Le test des jetons](src/tests/lib/designTokens.test.ts) vérifie leur accord avec [le thème](src/styles/globals.css). La progression chronométrée reste linéaire.

- Les actions réagissent à la pression en 60 ms, puis reprennent leur taille. Appliquer `pressable` aux commandes personnalisées. Les styles `action-*` incluent déjà ce comportement.
- Le panorama conserve le temps restant au survol, au focus clavier, en pause manuelle, hors écran et quand l’onglet est masqué. Un changement de jeu relance un cycle de 7 secondes.
- Avec la réduction des animations, afficher directement l’état final et laisser le choix du jeu à la personne. Lire cette préférence avec `useReducedMotion` et utiliser `motion-safe:` en CSS. Conserver les changements de couleur, les textes d’état et le focus visible.

## Images et stabilité visuelle

- Utiliser `GameImage` pour le panorama et les jaquettes. Indiquer la largeur du cadre dans `sizes`, en pixels CSS. Le navigateur tient compte de la densité de l’écran. Réserver `priority` au panorama du premier écran.
- Dans un carrousel, conserver les liens, le titre et le cadre 2:3 de chaque jeu. `Carousel` rend les huit premières images et prépare les suivantes à proximité. Le marque-page du panorama change de cible sans se démonter à chaque rotation.
- Reprendre `GameResultsSkeleton` avec le même mode de vue et le nombre connu de résultats. Quand une section facultative peut être vide, éviter de déplacer le contenu pour afficher un bloc provisoire.
- Vérifier le chargement direct, le retour arrière, le passage grille/liste et les sauts au clavier jusqu’à la dernière carte. Comparer les résultats au [relevé de performance](../../docs/superpowers/reviews/web-performance.md).

## Chargements, écrans vides et retours

| Situation | Composant | Comportement attendu |
| --- | --- | --- |
| Premier affichage | `Skeleton`, `GameResultsSkeleton`, `CatalogSkeleton` | Réserver la place des éléments selon le format choisi. Annoncer la zone une seule fois avec `role="status"` et `aria-busy`. Le reflet respecte la réduction des animations. |
| Liste reçue sans résultat | `EmptyState` | Nommer le contenu absent. Selon le contexte, permettre d’effacer les filtres ou de découvrir le catalogue. Le pictogramme citron identifie l’état vide. |
| Échec sans contenu exploitable | `QueryError` | Identifier la ressource indisponible. Le pictogramme rose et le message en alerte accompagnent la commande « Réessayer ». Réserver `fullHeight` aux pages sans autre titre. |
| Résultat partiel ou actualisation en échec | `RetryNotice` | Garder les données visibles et la sélection intacte. Limiter la relance aux sources en échec. |
| Chargement de la suite | `LoadMore` | Garder le bouton et son focus. Suspendre le chargement automatique après une erreur et permettre une nouvelle tentative manuelle. |
| Erreur de page | `ServiceMessage` | Utiliser un lien vers une destination utile pour une ressource absente ou un accès refusé. Réserver le rafraîchissement aux erreurs récupérables par rechargement. |

Pendant une soumission, `PrimaryButton` accepte un `loadingLabel` visible et conserve son nom accessible. Après un refus de saisie, relier l’erreur au champ concerné avec `TextField`, `PasswordField` ou `MessageField`. Utiliser `AuthAlert` pour une difficulté commune au formulaire. Conserver la saisie lors d’une panne et placer l’explication dans la fenêtre active.

Les notifications brèves passent par `notify`. Une action importante comme l’envoi d’un message laisse également une confirmation sur la page. Pour le détail des parcours, voir la [revue des états de l’interface](../../docs/superpowers/reviews/web-states.md).

## Accessibilité et clavier

Sur les cinq fonds opaques, viser au moins 4,5 pour 1 pour le texte courant et 3 pour 1 pour les contours des champs et le focus. Garder les liens en ligne soulignés au repos. Sur une image, protéger toute la largeur du texte avec le voile du panorama ou le fond `overlay-strong` des numéros et durées.

- **Focus visible.** Le contour citron de 2 px est décalé de 3 px. Un liseré encre le détache des images et des boutons clairs. Rentrer le contour de 4 px dans les barres et les cadres susceptibles de le couper. En couleurs forcées, conserver le contour système.
- **Changement de page.** Le lien « Aller au contenu » et `RouteFocus` ciblent `#contenu`. Laisser les ancres et les champs qui reçoivent déjà le focus gérer leur destination. Pour un changement de filtre, conserver la commande active. Pour une recherche validée, rejoindre les résultats.
- **Navigation dans la page.** Si toutes les sections restent affichées, utiliser des liens d’ancrage, `aria-current="location"` et une destination nommée avec `tabIndex={-1}`. Réserver les onglets aux panneaux alternés. Conserver un titre principal pendant les états vides et les chargements de l’accueil.
- **Dialogues.** Seul le dialogue au premier plan retient Tab et Maj + Tab. Laisser le contrôle interne traiter Échap en premier. Au retour, viser la commande d’origine ou fournir à `fallbackFocus` une cible visible si la commande peut disparaître après une rotation.
- **Rangées.** Dans `CarouselTrack`, Tab rejoint les cartes de la page sélectionnée. Les flèches permettent de passer à la suivante ou à la précédente. Préserver la carte ciblée lors d’un changement de largeur.

Voir le [relevé des vérifications sur mobile et ordinateur](../../docs/superpowers/reviews/web-accessibility.md).

## Components

- **Navigation.** `Header` reste en haut sur fond opaque. Dès 64 rem, les liens principaux occupent la hauteur de la barre (4 rem) et un trait citron de 3 px souligne la page active. En dessous, le menu regroupe les destinations. `Brand` laisse le choix du lien à son parent.
- **Panorama.** `HomeHero` présente jusqu’à cinq jeux. Dès 48 rem, aligner le texte à gauche sur 61 % de la largeur, puis 56 % dès 64 rem. Sur mobile, placer les commandes sous le texte. Les flèches du clavier changent la sélection. Le survol, le focus et la pause manuelle suspendent la rotation de 7 secondes. La réduction des animations désactive la rotation.
- **Jaquette.** `GamePoster` affiche le nom sur deux lignes au plus sous une image au format 2/3. Le survol ajoute un contour citron et agrandit l’image de 4 % si les animations sont autorisées. Le triangle apparaît quand le lien mène à la lecture. `GameImage` essaie les visuels disponibles avant de passer à `PlaceholderImage`.
- **Actions.** Les boutons mesurent au moins 2,75 rem de haut. Au survol, le citron s’éclaircit et les commandes secondaires passent à `bg-chip-active`. Réserver `action-danger` à la confirmation d’une suppression. Le bouton désactivé passe à 50 % d’opacité. `PrimaryButton` occupe toute la largeur, mesure au moins 3 rem de haut et conserve son nom accessible pendant le chargement.
- **Sélection.** Pour un choix exclusif entre deux ou trois présentations, utiliser `SegmentedControl`. Le fond suit l’option active. Les flèches, Début et Fin déplacent le focus et la sélection. Pour changer de section, utiliser `nav-indicator` avec `aria-current` ou `aria-selected`.
- **Panneaux.** Associer `useDisclosure`, `DisclosureButton` et `DisclosurePanel` pour les playlists, les décennies et les détails. Échap depuis le contenu rend le focus à la commande. Dès le début du repli, le panneau est inerte.
- **Dialogues.** Monter `DialogSurface` à l’ouverture. Choisir `variant="sheet"` pour les filtres mobiles. Dans une confirmation destructive, placer le focus sur Annuler. Pour une surface avec sa propre animation de sortie, partager `useFocusTrap` et `useScrollLock`.
- **Favoris.** Le marque-page confirme le geste sur place. En cas d’échec, rétablir l’état précédent et prévenir la personne même si elle a changé de jeu. Après un retrait au clavier, viser l’élément voisin ou l’action de l’état vide.
- **Filtres.** `Chip` devient un lien avec `to` et un bouton à état pressé sans destination. La sélection reprend les couleurs de l’action principale. Garder la taille compacte pour les métadonnées.
- **Saisie.** `TextField` associe un libellé visible au champ. La bordure s’éclaircit au survol et devient citron au focus. Une erreur ajoute une bordure rose et un message relié au champ. Un champ désactivé conserve 60 % d’opacité.
- **Accès au compte.** `PasswordField` ajoute une commande de visibilité de 44 px à `TextField`. Donner à chaque commande un nom propre au champ. Laisser vides les mots de passe et les codes tant que la personne n’a rien saisi. `AuthHeading` indique l’étape en cours dans les parcours à deux étapes.
- **Recherche.** Le texte du bouton `GlobalSearch` dépend de sa largeur disponible. Distinguer « Effacer » de « Fermer ». Le champ `combobox` garde le focus. Relier la suggestion active par `aria-activedescendant` et conserver son identité quand une autre catégorie arrive. Échap rend le focus au déclencheur.
- **Répertoires.** `CatalogHeading` réunit le titre, le total et l’éventuel filtre. Utiliser `FilterableIndex` pour une grille ou des groupes et `DirectoryIndex` pour une liste alphabétique. `TaxonomyLetterNav` affiche toutes les lettres à partir de 64 rem. Sur petit écran, le bouton A–Z ouvre une grille de touches de 44 px.
- **Fiches.** `EntityHeader` aligne la marque et le titre des franchises. Les informations passent sous ce duo sur mobile. `StatBanner` aligne trois valeurs de front ou répartit quatre valeurs sur deux rangées. Sur les fiches de catégorie, reprendre le pictogramme du répertoire quand il existe.
- **Studios.** `StudioHero` associe la marque et le titre à un décor GameStackr. Le total compte chaque jeu une fois. `StudioGamesSection` partage une seule grille entre les rôles du studio. Le trait citron indique le rôle actif. Sur téléphone, deux sélecteurs natifs regroupent le tri et les périodes. L’histoire et les studios liés se lisent côte à côte dès que la largeur le permet.
- **Illustrations de secours.** `coverIndices` privilégie les thèmes proches des genres du jeu. La sélection dépend ensuite des visuels déjà employés dans la grille. Conserver l’ordre quand une nouvelle page arrive. Le signe monochrome distingue les illustrations maison sur les grandes jaquettes. Voir [la planche et ses références](../../docs/superpowers/art-web.md).
- **Lecture.** Placer les commandes précédent et suivant avant la vidéo. `VideoThumbnail` réserve l’emplacement de l’image. Pour un épisode sans vignette exploitable, présenter son numéro sur le décor de remplacement. `VideoRow` communique aussi ce numéro au lecteur d’écran.
- **Documents.** `LegalDocument` présente le sommaire en colonne dès 64 rem et le replie sur les écrans plus étroits. Préserver les identifiants techniques dans les cellules de tableau.

## Do's and Don'ts

### Do

- **Conserver** le contour citron de 2 px décalé de 3 px pour la navigation au clavier.
- **Tester** la grille avec des titres longs et des jaquettes manquantes.

### Don't

- **Ne pas** afficher une durée ou une note absente des données.
- **Ne pas** relancer la rotation automatique quand la réduction des animations est active.

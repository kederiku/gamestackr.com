/**
 * Constantes de dimensions partagées (px) — source de vérité pour les magic numbers.
 *
 * WHY : centralisé ici pour éviter les magic numbers dispersés dans le code
 *   et faciliter les ajustements globaux (responsive, design). Quand un
 *   designer demande "diminue le hero", on touche `HERO_HEIGHT` et tous les
 *   composants qui s'en servent (GameHero parallax, GameDetailSkeleton anti-CLS)
 *   restent cohérents.
 * NOTE : `HERO_HEIGHT` reste la référence du parallax même si le hero
 *   visuel est en `h-[clamp(...)]` ; le calcul du décalage de scroll utilise
 *   cette valeur (légèrement off sur très grand écran, imperceptible).
 */

/** Hauteur du hero parallax sur la page Detail. Allégé (vs 360 historique)
 * pour rapprocher le contenu utile (tabs + playlists) du fold. */
export const HERO_HEIGHT = 280;

/** Largeur d'une card dans le Carousel horizontal Home. */
export const CARD_WIDTH = 160;

/** Distance scrollée par les flèches gauche/droite du Carousel (≈ 4 cards). */
export const CAROUSEL_SCROLL_AMOUNT = CARD_WIDTH * 4;

/** Seuil de scroll (px) après lequel le bouton Back-to-top apparaît. */
export const BACK_TO_TOP_THRESHOLD = 800;

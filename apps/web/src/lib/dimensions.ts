/**
 * Dimensions partagées de l'app web. Centralisées ici pour éviter les magic
 * numbers dispersés et faciliter les ajustements globaux (responsive, design).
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

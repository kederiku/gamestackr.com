/**
 * Dimensions partagées de l'app mobile. Centralisées ici pour éviter les
 * magic numbers dispersés et faciliter les ajustements globaux.
 */

/** Largeur d'une card dans les Carousels Home. */
export const CARD_WIDTH = 140;

/** Espacement horizontal entre cards (Carousel + grille Browse). */
export const CARD_GAP = 12;

/** Largeur d'une thumbnail vidéo dans VideoRow / VideoStackedList. */
export const THUMB_WIDTH = 96;

/** Hauteur d'une thumbnail vidéo (16:9 sur THUMB_WIDTH). */
export const THUMB_HEIGHT = 54;

/** Padding de la grille Browse (left/right). */
export const GRID_PADDING = 16;

/** Espacement entre cards dans la grille Browse. */
export const GRID_GAP = 12;

/**
 * Ratio de largeur écran alloué au player vidéo en mode landscape.
 * Le reste (1 - PLAYER_RATIO) est pour la stacked list à droite.
 */
export const PLAYER_RATIO = 0.6;

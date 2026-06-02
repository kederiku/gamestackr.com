import { Easing } from "react-native-reanimated";

// Constantes partagées des onglets fiche jeu. Centralisées ici car
// `TIMING_CONFIG` est utilisé à la fois par `useGameTabsState` (slide au tap)
// et `GameTabsPanels` (slide au release du swipe) — les dupliquer
// désynchroniserait l'underline et le slide.

// Timing commun : 200ms, easing "standard" Material (Apple Music / Spotify /
// Material Top Tabs). Sans rebond — le spring désynchronisait l'underline
// (qui change instantanément au tap).
export const TIMING_CONFIG = { duration: 200, easing: Easing.bezier(0.4, 0, 0.2, 1) };

// Seuils de déclenchement du swipe : distance OU vitesse — évite les
// déclenchements accidentels sur micro-mouvements.
export const SWIPE_DISTANCE_THRESHOLD = 60;
export const SWIPE_VELOCITY_THRESHOLD = 400;

// Géométrie du tablist (Pressables équidistribués flex-1 → underline calculé
// en JS sans dépendre du onLayout asynchrone).
export const TABLIST_PADDING_X = 16; // px-4 sur le View tablist
export const TAB_GAP = 4; // gap-1 entre les Pressables

// Délai avant de monter proactivement les tabs non encore visités (après le
// 1ʳᵉ paint) pour éliminer la pop au tap sur un tab non-adjacent.
export const PRELOAD_REMAINING_TABS_MS = 300;

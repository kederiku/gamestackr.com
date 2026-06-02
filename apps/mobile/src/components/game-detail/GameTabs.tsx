/**
 * Onglets de la fiche jeu (mobile) — barrel.
 *
 * Le composant monolithique a été éclaté dans `game-tabs/` :
 * - `useGameTabsState` : hook d'état (composition dynamique des tabs + translateX)
 * - `GameTablist`      : barre d'onglets (sticky natif côté consommateur)
 * - `GameTabsPanels`   : panels swipables (pan gesture + mount progressif)
 * - `constants`        : timing/swipe partagés
 *
 * Ce barrel préserve l'import historique `@/components/game-detail/GameTabs`.
 */

export { GameTablist } from "./game-tabs/GameTablist";
export { GameTabsPanels } from "./game-tabs/GameTabsPanels";
export {
  type GameTabId,
  type GameTabsState,
  useGameTabsState,
} from "./game-tabs/useGameTabsState";

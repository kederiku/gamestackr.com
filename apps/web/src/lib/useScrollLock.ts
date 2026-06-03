import { useEffect } from "react";

/**
 * Verrouille le scroll du `<body>` tant que `active` vaut `true`.
 *
 * WHY : factorise le scroll-lock dupliqué dans les modales (FilterSheet,
 *   CoverLightbox, GlobalSearch). Sans lock, l'utilisateur peut scroller le
 *   contenu derrière une modale (double-scroll) — déroutant au clavier comme
 *   au swipe tactile.
 * STRUCTURE : à l'activation, sauvegarde `document.body.style.overflow` puis
 *   force `"hidden"`. Au cleanup (désactivation ou démontage), restaure la
 *   valeur sauvegardée.
 * SSR-safe : no-op si `document` est indéfini (rendu serveur).
 * LIMITE : approche save/restore simple, non « ref-counted ». Si deux modales
 *   se superposent, la fermeture de la première restaure l'overflow d'avant
 *   ELLE (donc `"hidden"`, posé par la seconde) — la fermeture de la seconde
 *   restaurera la valeur originale. L'empilement reste donc correct dans ce
 *   sens. Aucun empilement de modales scroll-lockées n'existe aujourd'hui.
 */
export function useScrollLock(active = true): void {
  useEffect(() => {
    if (!active || typeof document === "undefined") return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [active]);
}

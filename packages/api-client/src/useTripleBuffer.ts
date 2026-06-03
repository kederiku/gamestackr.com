import { useMemo } from "react";

/** Données d'un triple-buffer pour le seamless loop des carrousels.
 *
 * En mode loop, on rend `[...items, ...items, ...items]` (3 blocs identiques).
 * Le scroll démarre au début du 2e bloc. Quand l'utilisateur dépasse les
 * frontières du 2e bloc, on snap silencieusement à la même position visuelle
 * dans le bloc précédent → loop infini sans saut visible. */
export interface TripleBuffer<T> {
  /** Items à rendre : soit le tableau original, soit `[...items, ...items, ...items]`. */
  renderedItems: T[];
  /** Taille d'un bloc — utile pour calculer les offsets de snap. */
  blockSize: number;
  /** True si on est en mode loop (sinon mode pagination standard). */
  isLooping: boolean;
}

/** Construit le triple-buffer partagé entre les Carousel web et mobile.
 *
 * En mode pagination (`isLooping=false`), retourne directement les items.
 * En mode loop, retourne `[...items, ...items, ...items]` (3 blocs identiques).
 *
 * Le résultat est mémoïsé sur la **référence** du tableau d'items : tant que
 * la référence ne change pas (cache react-query stable), pas de recalcul. */
export function useTripleBuffer<T>(items: T[], isLooping: boolean): TripleBuffer<T> {
  return useMemo(() => {
    if (!isLooping || items.length === 0) {
      return { renderedItems: items, blockSize: items.length, isLooping: false };
    }
    return {
      renderedItems: [...items, ...items, ...items],
      blockSize: items.length,
      isLooping: true,
    };
  }, [items, isLooping]);
}

/** Calcule l'offset cible pour le snap silent. Retourne `null` si on est dans
 * la zone safe du 2e bloc et qu'aucun snap n'est nécessaire.
 *
 * - Si on dépasse le 2e bloc à droite (`offset >= 2 * blockWidth`), on snap
 *   un bloc en arrière → même rendu visuel mais offset shifté.
 * - Si on est encore dans le 1er bloc (`offset < blockWidth`, ce qui inclut
 *   `offset <= 0`), on snap un bloc en avant vers la position équivalente du
 *   2e bloc. Le test `< blockWidth` (et non `<= 0`) couvre le drag lent qui
 *   s'arrête à l'intérieur du 1er bloc tampon — sans quoi le carrousel reste
 *   coincé sans téléportation.
 *
 * Partagé entre web (DOM `scrollLeft = X`) et mobile (`FlatList.scrollToOffset`). */
export function getLoopSnapOffset(offset: number, blockWidth: number): number | null {
  if (blockWidth <= 0) return null;
  if (offset >= 2 * blockWidth) return offset - blockWidth;
  if (offset < blockWidth) return offset + blockWidth;
  return null;
}

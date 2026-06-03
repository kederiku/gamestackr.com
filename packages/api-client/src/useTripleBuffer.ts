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
 * - Si on revient au tout début (`offset <= 0`), on snap au début du 2e bloc
 *   (cible FIXE `blockWidth`, toujours une position de scroll valide).
 *
 * NB : on NE snap PAS pour `0 < offset < blockWidth`. Tentant pour couvrir le
 * drag lent qui s'arrête dans le 1er bloc, mais `offset + blockWidth` peut
 * dépasser le scroll max (`scrollWidth - clientWidth`) quand un bloc est plus
 * étroit que le viewport (rangée avec peu de cartes sur grand écran) : le
 * navigateur clampe alors la valeur et la boucle se bloque. Le cas du drag lent
 * devra être traité côté Carousel (en désactivant le loop quand le contenu tient
 * dans le viewport), pas ici.
 *
 * Partagé entre web (DOM `scrollLeft = X`) et mobile (`FlatList.scrollToOffset`). */
export function getLoopSnapOffset(offset: number, blockWidth: number): number | null {
  if (blockWidth <= 0) return null;
  if (offset >= 2 * blockWidth) return offset - blockWidth;
  if (offset <= 0) return blockWidth;
  return null;
}

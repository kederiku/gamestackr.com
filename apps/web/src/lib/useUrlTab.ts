import { useCallback } from "react";
import { useSearchParams } from "react-router";

/**
 * Drop-in replacement de `useTabs` (api-client) pour le web : l'onglet actif
 * vit dans la query string (`?tab=<id>`) au lieu de useState. Bénéfices :
 *
 * - Deep link partageable : `/games/witcher-3?tab=about` ouvre la fiche
 *   directement sur l'onglet "À propos".
 * - Bouton back du navigateur : retourne à l'onglet précédent (cohérent
 *   avec l'historique des clics utilisateur).
 * - SEO : Google peut potentiellement indexer une variante par tab si elle
 *   matche un contenu suffisamment distinct (le canonical reste sur l'URL
 *   sans `?tab`, donc pas de duplicates).
 *
 * Mobile (Expo / RN) reste sur `useTabs` (memory) — pas de notion d'URL.
 *
 * Convention : si l'URL contient un `tab` non reconnu, on bascule sur le
 * fallback (premier de la liste) sans modifier l'URL — pas de redirect, ça
 * éviterait de casser les vieux liens.
 */
export function useUrlTab<T extends string>(
  tabs: readonly [T, ...T[]],
  options: { paramName?: string; fallback?: T } = {},
) {
  const { paramName = "tab", fallback = tabs[0] } = options;
  const [searchParams, setSearchParams] = useSearchParams();

  const fromUrl = searchParams.get(paramName);
  const active: T = (tabs as readonly string[]).includes(fromUrl ?? "")
    ? (fromUrl as T)
    : fallback;

  const select = useCallback(
    (id: T) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (id === fallback) {
            // URL propre : pas de `?tab=playlists` (default implicite).
            next.delete(paramName);
          } else {
            next.set(paramName, id);
          }
          return next;
        },
        // `preventScrollReset` : on reste sur la même page, juste un
        // changement de tab in-page. Sans ça, ScrollRestoration scroll
        // en haut à chaque click tab → comportement non désiré.
        { replace: false, preventScrollReset: true },
      );
    },
    [setSearchParams, paramName, fallback],
  );

  const isActive = useCallback((id: T) => id === active, [active]);

  return { active, select, isActive, tabs };
}

import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { useReducedMotion } from "@/lib/useReducedMotion";

/**
 * Hook scroll-spy + URL sync pour les pages avec sections empilées et barre de
 * navigation sticky. Drop-in remplacement de `useUrlTab` côté API publique
 * (`active`, `select`, `isActive`) mais l'état provient à la fois de l'URL
 * (`?tab=<id>`) ET du scroll : la section visible à l'écran devient active.
 *
 * Pourquoi ce pattern (vs tabs cachés) :
 * - SEO : toutes les sections sont dans le DOM (Google les voit).
 * - Ctrl+F : l'utilisateur trouve le contenu sans avoir à switcher de tab.
 * - Plus éditorial : "document avec sommaire" plutôt que "app avec onglets".
 *
 * Comportement :
 * - Au montage, lit `?tab=` ; si présent et reconnu, smooth-scroll vers la
 *   section correspondante. Si absent, l'active est la première section.
 * - Au scroll, un IntersectionObserver met à jour l'active dès qu'une section
 *   franchit la zone "top + 120px". L'URL est mise à jour avec `replace: true`
 *   pour ne pas polluer l'historique browser (sinon chaque scroll = entrée
 *   history et le bouton back devient inutilisable).
 * - Au click sur la nav (`select(id)`), on smooth-scroll vers l'ancre ET on
 *   met l'URL à jour avec `replace: false` (l'utilisateur a manifesté une
 *   intention de navigation, on garde l'historique).
 *
 * Compat ancienne URL : `aliases` permet de mapper `?tab=about` → `details`
 * sans casser les vieux liens partagés.
 */
export interface UseScrollSpyTabOptions<T extends string> {
  paramName?: string;
  fallback?: T;
  /** Map d'anciens ids vers nouveaux (`{ about: "details" }`) pour la
   * backward-compat des URLs partagées avant le rename. */
  aliases?: Partial<Record<string, T>>;
}

export function useScrollSpyTab<T extends string>(
  tabs: readonly [T, ...T[]],
  options: UseScrollSpyTabOptions<T> = {},
) {
  const { paramName = "tab", fallback = tabs[0], aliases } = options;
  const [searchParams, setSearchParams] = useSearchParams();
  // Respecte `prefers-reduced-motion` : smooth-scroll devient instant.
  const reduceMotion = useReducedMotion();

  // Résolution de l'ID initial depuis l'URL (avec alias).
  const resolveFromUrl = useCallback(
    (raw: string | null): T => {
      if (!raw) return fallback;
      if ((tabs as readonly string[]).includes(raw)) return raw as T;
      const aliased = aliases?.[raw];
      if (aliased && (tabs as readonly string[]).includes(aliased)) return aliased;
      return fallback;
    },
    [tabs, fallback, aliases],
  );

  const initialActive = resolveFromUrl(searchParams.get(paramName));
  const [active, setActive] = useState<T>(initialActive);

  // Référence du dernier active pour éviter les writes URL inutiles dans
  // l'observer (IO peut firer plusieurs fois consécutivement avec la même
  // section gagnante).
  const lastWrittenRef = useRef<T>(initialActive);

  // Synchronise l'URL avec l'active (sans pousser d'entrée d'historique :
  // c'est juste un reflet du scroll, pas une intention de navigation).
  const syncUrl = useCallback(
    (id: T, opts: { replace: boolean }) => {
      // Skip si la valeur écrite n'a pas changé : l'IntersectionObserver peut
      // firer plusieurs fois avec la même section gagnante — inutile de
      // re-writer dans l'history à chaque fois.
      if (lastWrittenRef.current === id) return;
      lastWrittenRef.current = id;
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (id === fallback) {
            next.delete(paramName);
          } else {
            next.set(paramName, id);
          }
          return next;
        },
        // `preventScrollReset` : la mise à jour de l'URL ne doit JAMAIS
        // déclencher de scroll-to-top via ScrollRestoration — c'est juste
        // un reflet du scroll en cours (sinon boucle infinie : user scroll
        // → URL update → scroll top → user re-scroll → ...).
        { replace: opts.replace, preventScrollReset: true },
      );
    },
    [setSearchParams, paramName, fallback],
  );

  // Click sur la nav : update URL + smooth-scroll vers l'ancre.
  const select = useCallback(
    (id: T) => {
      setActive(id);
      syncUrl(id, { replace: false });
      const target = document.getElementById(`section-${id}`);
      if (target) {
        target.scrollIntoView({
          behavior: reduceMotion ? "auto" : "smooth",
          block: "start",
        });
      }
    },
    [syncUrl, reduceMotion],
  );

  // Deep-link au MONTAGE uniquement : si l'URL pointe sur une section
  // non-fallback, smooth-scroll vers elle une seule fois.
  // `initialActive` est recalculé à CHAQUE render (reflet de l'URL courante).
  // Sans le garde `hasDeepLinkedRef`, cet effet se redéclencherait à chaque
  // sync d'URL faite par le scroll-spy lui-même (l'observer écrit `?tab=` en
  // scrollant) → un scrollIntoView retardé ramènerait l'utilisateur sur la
  // section précédente pendant qu'il scrolle (effet "rubber-band" vers le haut).
  const hasDeepLinkedRef = useRef(false);
  useEffect(() => {
    if (hasDeepLinkedRef.current) return undefined;
    hasDeepLinkedRef.current = true;
    if (initialActive === fallback) return undefined;
    const target = document.getElementById(`section-${initialActive}`);
    // Léger délai pour laisser le DOM finir de monter les sections.
    const t = setTimeout(() => {
      target?.scrollIntoView({ behavior: "auto", block: "start" });
    }, 50);
    return () => clearTimeout(t);
  }, [initialActive, fallback]);

  // Scroll-spy : observe les <section id="section-<id>"> et active la section
  // que l'utilisateur est en train de lire (la plus basse à avoir franchi la
  // bande de détection, sous le Header + la nav sticky).
  useEffect(() => {
    if (typeof window === "undefined" || typeof IntersectionObserver === "undefined") {
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        // Parmi les sections en intersection avec la bande, on retient la plus
        // BASSE (le plus grand `top`) : c'est celle dont le titre vient d'entrer
        // dans la zone de lecture, donc la section courante. Prendre la plus
        // haute (ancien comportement) gardait l'indicateur sur la section
        // précédente tant qu'elle effleurait encore la bande → lag perçu
        // (on était dans « Let's Play » mais l'onglet affichait « Détails »).
        const intersecting = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        const winner = intersecting[intersecting.length - 1];
        if (!winner) return;
        const id = winner.target.id.replace(/^section-/, "") as T;
        if (!(tabs as readonly string[]).includes(id)) return;
        setActive(id);
        syncUrl(id, { replace: true });
      },
      {
        // Bande de détection = [120px ; 30% du viewport]. `-120px` en haut :
        // sous le Header + la nav sticky. `-70%` en bas : une section devient
        // candidate dès que son titre franchit le tiers supérieur de l'écran
        // (et non plus seulement quand il atteint la barre tout en haut), ce
        // qui aligne l'indicateur sur ce que l'utilisateur voit réellement.
        rootMargin: "-120px 0px -70% 0px",
        threshold: 0,
      },
    );

    for (const id of tabs) {
      const el = document.getElementById(`section-${id}`);
      if (el) observer.observe(el);
    }

    return () => observer.disconnect();
  }, [tabs, syncUrl]);

  const isActive = useCallback((id: T) => id === active, [active]);

  return { active, select, isActive, tabs };
}

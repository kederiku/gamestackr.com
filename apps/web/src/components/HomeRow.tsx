import type { InfiniteFilters } from "@gamestackr/api-client";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { useHomeRowQuery } from "@/api/queries";
import type { HomeRow as HomeRowType } from "@/home/store";
import { cn } from "@/lib/cn";
import { Carousel } from "./Carousel";
import { CreatorRow } from "./home/CreatorRow";

interface HomeRowProps {
  row: HomeRowType;
  /** Row "featured" (typiquement la 1ère de la home) : titre plus gros +
   *  petit eyebrow "À la une" pour créer une hiérarchie éditoriale. Le
   *  carousel sous-jacent reste identique — c'est juste le header qui
   *  signale l'importance. */
  featured?: boolean;
}

/**
 * Row éditoriale de la home — dispatch tag / genre / franchise vers `FilteredRow`.
 *
 * WHY : chaque row de la home est un "carousel filtré" (tous les jeux d'un
 *   tag, genre ou franchise). Le dispatcher construit les bons filtres
 *   selon le `kind` de la row. Les jeux récents ne sont plus une row ici —
 *   ils alimentent le HomeHero (carousel auto-slide en haut).
 * STRUCTURE : 3 branches (tag/genre/franchise) → `FilteredRow` avec les
 *   filtres adéquats. `FilteredRow` lazy-mount (vue viewport) puis fetch.
 * DEPS :
 *   - `useHomeRowQuery` (TanStack Query infinite)
 *   - `Carousel` (sous-composant)
 *   - Store : type `HomeRow` (home/store)
 */
export function HomeRow({ row, featured = false }: HomeRowProps) {
  if (row.kind === "creator") {
    return <CreatorRow slug={row.slug} title={row.title} playlistsCount={row.playlistsCount} />;
  }
  if (row.kind === "tag") {
    return (
      <FilteredRow
        filters={{ ordering: "-created_at", tags: [row.id] }}
        title={row.title}
        to={`/tags/${row.slug}`}
        featured={featured}
      />
    );
  }
  if (row.kind === "genre") {
    return (
      <FilteredRow
        filters={{ ordering: "-created_at", genres: [row.id] }}
        title={row.title}
        to={`/genres/${row.slug}`}
        featured={featured}
      />
    );
  }
  return (
    <FilteredRow
      filters={{ ordering: "-created_at", franchise: row.id }}
      title={row.title}
      to={`/franchises/${row.slug}`}
      featured={featured}
    />
  );
}

interface FilteredRowProps {
  filters: InfiniteFilters;
  title: string;
  /** URL hub canonique (ex: `/genres/rpg`, `/franchises/the-witcher`). Rend
   *  le titre cliquable pour permettre à l'utilisateur d'explorer tous les
   *  jeux du tag/genre/franchise au-delà du carousel. */
  to: string;
  featured?: boolean;
}

/** Wrapper "lazy mount" : la row réserve sa place dans le scroll AVANT
 *  d'être montée (placeholder min-h), puis dès qu'elle entre dans le
 *  viewport on déclenche le fetch. Si le fetch revient avec 0 jeux, on
 *  collapse complètement (return null) — sans ça, on laisserait des
 *  bandes vides de 280px sur la home pour chaque tag/genre/franchise
 *  sans contenu seedé. */
function FilteredRow(props: FilteredRowProps) {
  const reduceMotion = useReducedMotion();
  // `mounted` reste true une fois passé : l'utilisateur peut scroller au-
  // dessus et la row reste rendue, pas de re-fetch.
  const [mounted, setMounted] = useState(props.featured ?? false);

  // La 1ère row (`featured`) est montée immédiatement — c'est le LCP de la
  // home, pas la peine d'attendre un viewport enter sur quelque chose qui
  // est déjà dans le viewport. Pour les autres : lazy mount comme avant.
  if (!mounted) {
    return (
      <motion.section
        className="mb-7 min-h-[280px]"
        initial={reduceMotion ? false : { opacity: 0, y: 12 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-50px 0px" }}
        onViewportEnter={() => setMounted(true)}
        transition={{ duration: 0.3, ease: "easeOut" }}
      />
    );
  }

  // Une fois mounted : on délègue à FilteredRowContent qui peut renvoyer
  // null si la row est vide (et collapse l'espace).
  return <FilteredRowContent {...props} />;
}

/** Seuil minimum de jeux pour qu'une row apparaisse sur la home. Sous ce
 *  seuil le carousel paraît squelettique (2-3 covers + beaucoup de vide
 *  visuel) — pas digne d'une "row éditoriale". Notez que la 1ère page
 *  serveur fait 20 jeux : si `hasNextPage` est true, on a au moins
 *  20 jeux dispo et la row passe. */
const MIN_GAMES_PER_ROW = 10;

function FilteredRowContent({ filters, title, to, featured }: FilteredRowProps) {
  const { games, isLoading, onLoadMore, hasNextPage, isFetchingNextPage } =
    useHomeRowQuery(filters);

  // Row trop maigre (< 10 jeux ET pas d'autre page → on a vu le total) →
  // on collapse entièrement au lieu de garder un trou de 280px. Si
  // `hasNextPage` est true, on a au moins page_size (20) jeux dispo,
  // donc on garde la row même si `games.length` n'a pas encore atteint
  // le seuil. Pendant `isLoading` on garde le placeholder (anti-flash).
  if (!isLoading && games.length < MIN_GAMES_PER_ROW && !hasNextPage) return null;

  return (
    <section className={featured ? "mb-14" : "mb-11"}>
      <header className="mb-4 px-4 sm:px-6 lg:px-8">
        {featured ? (
          <span className="mb-1.5 inline-block font-semibold font-mono text-[10px] text-accent-to uppercase tracking-[0.14em]">
            À la une
          </span>
        ) : null}
        <div className="flex items-baseline gap-3.5">
          {/* Titre cliquable : Link wrappe titre + arrow. Hover :
           *  - texte reste neutre (cohérent avec design "row-title")
           *  - arrow translate-x + color accent-to (signale clickable). */}
          <Link to={to} className="group/rowtitle inline-flex items-baseline gap-2">
            <h2
              className={cn(
                "font-display font-semibold text-text -tracking-[0.02em]",
                featured ? "text-[26px] sm:text-[30px]" : "text-[22px]",
              )}
            >
              {title}
            </h2>
            {/* Arrow ↗ animé : translate-x 2px + color accent-to au hover. */}
            <ArrowUpRight
              size={featured ? 22 : 18}
              strokeWidth={2.25}
              aria-hidden="true"
              className="text-text-dim transition-[transform,color] duration-200 group-hover/rowtitle:translate-x-0.5 group-hover/rowtitle:text-accent-to"
            />
          </Link>
          {games.length > 0 ? (
            <span className="font-medium font-mono text-[12px] text-text-dim tabular-nums">
              {games.length}
            </span>
          ) : null}
        </div>
      </header>
      <Carousel
        games={games}
        isLoading={isLoading}
        onLoadMore={onLoadMore}
        hasNextPage={hasNextPage}
        isFetchingNextPage={isFetchingNextPage}
        loop
      />
    </section>
  );
}

import type { InfiniteFilters } from "@gamestackr/api-client";
import { motion, useReducedMotion } from "framer-motion";
import { ChevronRight } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { useHomeRowQuery } from "@/api/queries";
import type { HomeRow as HomeRowType } from "@/home/store";
import { Carousel } from "./Carousel";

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
    <section className={featured ? "mb-10" : "mb-7"}>
      <header className="mb-3 flex items-baseline justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link to={to} className="group inline-flex flex-col gap-0.5">
          {/* Featured row : eyebrow "À la une" en small caps accent +
           *  titre 1 cran au-dessus. Hiérarchie visuelle qui marque la
           *  1ère row comme "édito du jour" vs les rows suivantes plus
           *  standards (pattern Apple Music / Spotify "Made For You"). */}
          {featured ? (
            <span className="font-semibold text-[10px] text-accent-to uppercase tracking-[0.12em]">
              À la une
            </span>
          ) : null}
          <span className="inline-flex items-center gap-1.5">
            {/* Gradient hover : au survol, le texte bascule en `bg-clip-text`
             *  avec le gradient accent-from → accent-to (identique aux CTAs
             *  primaires). Le pattern (bg-clip-text + text-transparent +
             *  bg-gradient) n'est pas transitionnable nativement, donc le
             *  changement est instantané — visuellement net et reconnaissable. */}
            <h2
              className={
                featured
                  ? "font-semibold text-2xl text-text tracking-tight transition-colors group-hover:bg-gradient-to-r group-hover:from-accent-from group-hover:to-accent-to group-hover:bg-clip-text group-hover:text-transparent sm:text-3xl"
                  : "font-semibold text-text text-xl tracking-tight transition-colors group-hover:bg-gradient-to-r group-hover:from-accent-from group-hover:to-accent-to group-hover:bg-clip-text group-hover:text-transparent sm:text-2xl"
              }
            >
              {title}
            </h2>
            {/* Chevron animé : opacité initiale faible + translate au hover —
             *  signale visuellement que le titre est cliquable sans dominer
             *  l'éditorial. Couleur passe à accent-to (fin du gradient du
             *  titre) pour la cohérence avec le hover. */}
            <ChevronRight
              size={featured ? 24 : 20}
              strokeWidth={2}
              aria-hidden="true"
              className="text-text-dim opacity-60 transition-all group-hover:translate-x-0.5 group-hover:text-accent-to group-hover:opacity-100"
            />
          </span>
        </Link>
        <span className="font-medium text-text-dim text-xs tabular-nums">
          {games.length || ""}
        </span>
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

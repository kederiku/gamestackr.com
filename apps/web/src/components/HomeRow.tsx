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
}

/** Dispatcher : route chaque type de row vers son `FilteredRow`. Les jeux
 *  récents ne sont plus rendus comme une row ici — ils alimentent désormais
 *  le HomeHero (carousel auto-slide en haut de page). */
export function HomeRow({ row }: HomeRowProps) {
  if (row.kind === "tag") {
    return (
      <FilteredRow
        filters={{ ordering: "-created_at", tags: [row.id] }}
        title={row.title}
        to={`/tags/${row.slug}`}
      />
    );
  }
  if (row.kind === "genre") {
    return (
      <FilteredRow
        filters={{ ordering: "-created_at", genres: [row.id] }}
        title={row.title}
        to={`/genres/${row.slug}`}
      />
    );
  }
  return (
    <FilteredRow
      filters={{ ordering: "-created_at", franchise: row.id }}
      title={row.title}
      to={`/franchises/${row.slug}`}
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
}

/** Wrapper "lazy mount" : la row réserve sa place dans le scroll (min-h)
 *  mais ne monte son contenu (et donc ne fetch les jeux) qu'une fois entrée
 *  dans le viewport. Évite N×fetch au mount initial pour les rows scrollées
 *  loin en dessous. */
function FilteredRow(props: FilteredRowProps) {
  const reduceMotion = useReducedMotion();
  // `mounted` reste true une fois passé : l'utilisateur peut scroller au-
  // dessus et la row reste rendue, pas de re-fetch.
  const [mounted, setMounted] = useState(false);

  return (
    <motion.section
      // min-h-[280px] : hauteur approximative d'une row (header + carousel
      // 140-160px cards + gap). Réserve la place pour ne pas faire de saut
      // de layout au moment où le contenu se monte.
      className="mb-7 min-h-[280px]"
      initial={reduceMotion ? false : { opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      // `margin: "-50px 0px 0px 0px"` : déclenche l'anim ET le mount juste
      // avant que la row entre vraiment dans le viewport.
      viewport={{ once: true, margin: "-50px 0px" }}
      onViewportEnter={() => setMounted(true)}
      transition={{ duration: 0.3, ease: "easeOut" }}
    >
      {mounted ? <FilteredRowContent {...props} /> : null}
    </motion.section>
  );
}

function FilteredRowContent({ filters, title, to }: FilteredRowProps) {
  const { games, isLoading, onLoadMore, hasNextPage, isFetchingNextPage } =
    useHomeRowQuery(filters);

  // On masque proprement les rows vides : un tag/genre/franchise sans jeu
  // dans le catalogue actuel ne mérite pas d'occuper l'espace. Le
  // min-h-[280px] du parent reste cependant — acceptable, peu fréquent.
  if (!isLoading && games.length === 0) return null;

  return (
    <>
      <header className="mb-3 flex items-baseline justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link to={to} className="group inline-flex items-center gap-1.5">
          {/* Gradient hover : au survol, le texte bascule en `bg-clip-text`
           *  avec le gradient accent-from → accent-to (identique aux CTAs
           *  primaires). Le pattern (bg-clip-text + text-transparent +
           *  bg-gradient) n'est pas transitionnable nativement, donc le
           *  changement est instantané — visuellement net et reconnaissable. */}
          <h2 className="font-semibold text-text text-xl tracking-tight transition-colors group-hover:bg-gradient-to-r group-hover:from-accent-from group-hover:to-accent-to group-hover:bg-clip-text group-hover:text-transparent sm:text-2xl">
            {title}
          </h2>
          {/* Chevron animé : opacité initiale faible + translate au hover —
           *  signale visuellement que le titre est cliquable sans dominer
           *  l'éditorial. Couleur passe à accent-to (fin du gradient du
           *  titre) pour la cohérence avec le hover. */}
          <ChevronRight
            size={20}
            strokeWidth={2}
            aria-hidden="true"
            className="text-text-dim opacity-60 transition-all group-hover:translate-x-0.5 group-hover:text-accent-to group-hover:opacity-100"
          />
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
    </>
  );
}

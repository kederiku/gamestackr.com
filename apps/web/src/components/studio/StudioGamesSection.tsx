import type { components } from "@gamestackr/api-types";
import { Loader2 } from "lucide-react";
import { motion } from "framer-motion";
import { useEffect, useRef } from "react";
import { GameCardGrid } from "@/components/GameCardGrid";

type Game = components["schemas"]["Game"];

interface StudioGamesSectionProps {
  /** Titre de la section : "Développés par X" ou "Édités par X". */
  title: string;
  /** Compteur total servi par l'API (count_developed / count_published
   *  annotés sur CompanyDetail). Indépendant de ce qui est chargé. */
  totalCount: number;
  games: readonly Game[];
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  onLoadMore: () => void;
}

/** Section "Jeux développés" ou "Jeux édités" — pattern miroir de
 *  CreatorPlaylistsSection avec sentinel IntersectionObserver pour scroll
 *  infini. Si totalCount = 0, la section ne se rend pas (gracieux).
 *
 *  Le compteur total est passé en prop (depuis CompanyDetail.developed_count
 *  / published_count) pour afficher le vrai cardinal même quand seule la
 *  1ʳᵉ page est chargée. */
export function StudioGamesSection({
  title,
  totalCount,
  games,
  hasNextPage,
  isFetchingNextPage,
  onLoadMore,
}: StudioGamesSectionProps) {
  const sentinelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!hasNextPage || isFetchingNextPage) return;
    const el = sentinelRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) onLoadMore();
      },
      { rootMargin: "200px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, onLoadMore]);

  if (totalCount === 0) return null;

  return (
    <section>
      <header className="mb-4">
        <h2 className="font-semibold text-text text-2xl tracking-tight">
          {title}{" "}
          <span className="ml-1 font-normal text-text-dim text-base tabular-nums">
            ({totalCount})
          </span>
        </h2>
      </header>

      <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7">
        {games.map((g) => (
          <GameCardGrid
            key={g.id}
            slug={g.slug ?? ""}
            name={g.name}
            assets={g.assets}
          />
        ))}
      </div>

      {hasNextPage ? (
        <div
          ref={sentinelRef}
          className="mt-6 flex items-center justify-center py-4"
          aria-live="polite"
        >
          {isFetchingNextPage ? (
            <span className="inline-flex items-center gap-2 text-text-muted text-sm">
              <Loader2 size={14} className="animate-spin" aria-hidden="true" />
              Chargement…
            </span>
          ) : (
            <PulsingDots />
          )}
        </div>
      ) : null}
    </section>
  );
}

/** 3 dots qui pulsent — signal d'attente subtil identique à
 *  CreatorPlaylistsSection. */
function PulsingDots() {
  return (
    <span className="inline-flex items-center gap-1.5" aria-label="Plus de jeux à charger">
      {[0, 1, 2].map((i) => (
        <motion.span
          // biome-ignore lint/suspicious/noArrayIndexKey: 3 static dots
          key={i}
          animate={{ opacity: [0.25, 0.9, 0.25] }}
          transition={{
            duration: 1.4,
            repeat: Number.POSITIVE_INFINITY,
            delay: i * 0.18,
            ease: "easeInOut",
          }}
          className="size-1.5 rounded-full bg-text-dim"
          aria-hidden="true"
        />
      ))}
    </span>
  );
}

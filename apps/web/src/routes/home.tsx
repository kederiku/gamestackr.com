import { useEffect, useRef } from "react";
import { useGenres, useMe } from "@/api/queries";
import { HomeRow } from "@/components/HomeRow";
import { SkeletonCard } from "@/components/Skeleton";
import { useHomeStore } from "@/home/store";
import { getGreeting } from "@/lib/greeting";

export default function HomeRoute() {
  const { data: user } = useMe();
  const { data: genres } = useGenres();
  const rowOrder = useHomeStore((s) => s.rowOrder);
  const visibleCount = useHomeStore((s) => s.visibleCount);
  const generate = useHomeStore((s) => s.generate);
  const loadMore = useHomeStore((s) => s.loadMore);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  // Génère la queue dès qu'on a les genres et qu'elle n'existe pas
  useEffect(() => {
    if (!rowOrder && genres && genres.length > 0) {
      const valid = genres
        .filter((g): g is typeof g & { slug: string } => Boolean(g.slug))
        .map((g) => ({ slug: g.slug, name: g.name }));
      if (valid.length > 0) generate(valid);
    }
  }, [rowOrder, genres, generate]);

  // Intersection Observer pour charger plus de lignes
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const first = entries[0];
        if (first?.isIntersecting) loadMore();
      },
      { rootMargin: "300px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [loadMore]);

  const visibleRows = rowOrder?.slice(0, visibleCount) ?? [];

  return (
    <div className="mx-auto max-w-7xl pb-8">
      <header className="px-4 pt-6 pb-6 sm:px-6 lg:px-8">
        <p className="font-medium text-sm text-text-muted">{getGreeting()},</p>
        <p className="font-bold text-2xl text-text">{user?.username ?? "joueur"}</p>
        <h1 className="mt-3 font-bold text-3xl text-text sm:text-4xl">À découvrir</h1>
      </header>

      {rowOrder === null ? (
        <HomeSkeleton />
      ) : (
        <>
          {visibleRows.map((row) => (
            <HomeRow key={row.key} row={row} />
          ))}
          <div ref={sentinelRef} className="h-1" />
        </>
      )}
    </div>
  );
}

function HomeSkeleton() {
  return (
    <div>
      {[0, 1, 2].map((i) => (
        <section key={i} className="mb-7">
          <div className="mb-3 px-4 sm:px-6 lg:px-8">
            <div className="h-5 w-40 animate-pulse rounded bg-bg-chip" />
          </div>
          <div className="flex gap-3 overflow-hidden px-4 sm:gap-4 sm:px-6 lg:px-8">
            {[0, 1, 2, 3, 4, 5].map((j) => (
              <SkeletonCard key={j} className="w-[140px] shrink-0 sm:w-[160px]" />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

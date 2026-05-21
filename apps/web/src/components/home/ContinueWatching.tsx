import type { components } from "@gamestackr/api-types";
import { Play } from "lucide-react";
import { useMemo } from "react";
import { Link } from "react-router";
import { useGamesInfinite } from "@/api/queries";
import { GameImage } from "@/components/GameImage";
import { Skeleton } from "@/components/Skeleton";
import { CREATOR_GRADIENTS } from "@/lib/colors";

type Game = components["schemas"]["Game"];

/** Stub creator — Continue Watching dépend du profil utilisateur (jeux en
 *  cours, épisode courant, % vu) qui n'a pas d'endpoint backend pour
 *  l'instant. On affiche des données plausibles dérivées des jeux récents
 *  pour donner la "preview" de la section dans le design. À brancher quand
 *  l'API user-profile sera disponible — la section retournera alors un
 *  `null` si l'historique de l'user est vide. */
interface CreatorStub {
  initials: string;
  name: string;
  gradient: string;
}

const CREATOR_STUBS: readonly CreatorStub[] = [
  { initials: "V", name: "Vykker", gradient: CREATOR_GRADIENTS.vykker },
  { initials: "L", name: "Loot Vault", gradient: CREATOR_GRADIENTS["loot-vault"] },
  { initials: "K", name: "Kael", gradient: CREATOR_GRADIENTS.kael },
  { initials: "PA", name: "Pixel Academy", gradient: CREATOR_GRADIENTS["pixel-academy"] },
] as const;

/** Snapshots de progression mockés. Une fois l'API user-profile branchée, ces
 *  valeurs viendront de `GET /v1/me/continue-watching/` (à créer côté API). */
const PROGRESS_STUBS = [
  { epNum: 4, progress: 0.42, timeLeft: "1h 38min" },
  { epNum: 12, progress: 0.18, timeLeft: "2h 14min" },
  { epNum: 2, progress: 0.78, timeLeft: "27min" },
  { epNum: 7, progress: 0.91, timeLeft: "8min" },
  { epNum: 5, progress: 0.55, timeLeft: "1h 12min" },
] as const;

const MAX_ITEMS = 5;

/**
 * Section "Continue à regarder" de la home — refonte design.
 *
 * WHY : signature Netflix/YouTube — reprendre le walkthrough commencé. Pour
 *   l'instant **mock** (pas d'API user-profile), branchée sur les jeux
 *   récents du catalogue avec un progress fake + creator stub. La section
 *   est rendue identique au futur état "branché" — quand l'API sera prête,
 *   il suffira d'échanger la source de données et la section retournera
 *   `null` si l'historique de l'user est vide.
 * STRUCTURE :
 *   - Header row-style (titre cliquable + arrow + count) — cohérent avec
 *     les autres rows de la home
 *   - Track horizontal scroll-snap, cards 320px width
 *   - ContinueCard : thumb 16/9 hero + EP badge + time-left + play hover
 *     + progress bar bottom + body avec creator avatar + title + meta
 * DEPS : `useGamesInfinite({ ordering: "-created_at" })`, `GameImage`,
 *   `Link` react-router.
 */
export function ContinueWatching() {
  const { data, isLoading } = useGamesInfinite({ ordering: "-created_at" });

  // 5 jeux récents zippés avec les progress + creator stubs. Memo pour
  // figer la sélection pendant la vie du composant (sinon chaque re-render
  // remixerait les stubs → progress qui sautent).
  const items = useMemo(() => {
    const games = (data?.pages.flatMap((p) => p.results) ?? []).slice(0, MAX_ITEMS);
    return games.map((game, i) => ({
      game,
      creator: CREATOR_STUBS[i % CREATOR_STUBS.length] as CreatorStub,
      ...(PROGRESS_STUBS[i % PROGRESS_STUBS.length] as (typeof PROGRESS_STUBS)[number]),
    }));
  }, [data]);

  if (isLoading) return <ContinueWatchingSkeleton />;
  if (items.length === 0) return null;

  return (
    <section className="mb-14">
      <header className="mb-4 px-4 sm:px-6 lg:px-8">
        {/* Eyebrow "Reprends là où tu t'étais arrêté" — donne le contexte
         *  utilisateur sans dépendre d'un nom de compte (l'app est aussi
         *  consultable sans login). Note : pas de Link sur le titre — pas
         *  de page "see all" pour l'historique user pour l'instant. */}
        <span className="mb-1.5 inline-block font-semibold font-mono text-[10px] text-accent-to uppercase tracking-[0.14em]">
          Reprends là où tu t'étais arrêté
        </span>
        <div className="flex items-baseline gap-3.5">
          <h2 className="font-display font-semibold text-[22px] text-text -tracking-[0.02em]">
            Continue à regarder
          </h2>
          <span className="font-medium font-mono text-[12px] text-text-dim tabular-nums">
            {items.length}
          </span>
        </div>
      </header>
      <div className="no-scrollbar flex snap-x snap-proximity gap-4 overflow-x-auto scroll-px-4 px-4 py-1 sm:scroll-px-6 sm:px-6 lg:scroll-px-8 lg:px-8">
        {items.map((it) => (
          <ContinueCard key={it.game.id} item={it} />
        ))}
      </div>
    </section>
  );
}

interface ContinueCardItem {
  game: Game;
  creator: CreatorStub;
  epNum: number;
  progress: number;
  timeLeft: string;
}

/** Card individuelle "Continue à regarder" — thumb 16/9 + body 12px gap. */
function ContinueCard({ item }: { item: ContinueCardItem }) {
  const { game, creator, epNum, progress, timeLeft } = item;
  const slug = game.slug ?? "";
  return (
    <Link
      to={`/games/${slug}`}
      className="group/continue block w-[320px] shrink-0 snap-start transition-transform duration-200 hover:-translate-y-0.5"
    >
      <div className="relative aspect-video overflow-hidden rounded-card bg-bg-card">
        <GameImage
          slug={slug}
          name={game.name}
          assets={game.assets}
          preferredType="HERO"
          fallbackTypes={["BANNER", "LIBRARY"]}
          aspectRatio="landscape"
          className="size-full rounded-none transition-transform duration-500 ease-[var(--ease-out)] group-hover/continue:scale-[1.05]"
        />
        {/* Vignette bottom pour lisibilité du time-left + progress bar */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[linear-gradient(to_top,rgba(0,0,0,0.8),transparent_40%)]"
        />
        {/* EP badge top-left */}
        <span className="absolute top-2 left-2 rounded-[4px] bg-black/70 px-1.5 py-0.5 font-semibold font-mono text-[10px] text-white tracking-[0.06em] backdrop-blur-md">
          EP {String(epNum).padStart(2, "0")}
        </span>
        {/* Time left bottom-right */}
        <span className="absolute right-2 bottom-3 rounded-[4px] bg-black/70 px-1.5 py-0.5 font-medium font-mono text-[11px] text-white backdrop-blur-md">
          {timeLeft} restantes
        </span>
        {/* Play overlay center — hover only, blanc 95% opaque */}
        <span
          aria-hidden="true"
          className="-translate-x-1/2 -translate-y-1/2 pointer-events-none absolute top-1/2 left-1/2 flex size-[52px] scale-[0.85] items-center justify-center rounded-full bg-white/95 text-bg opacity-0 transition-[transform,opacity] duration-200 ease-[var(--ease-spring)] group-hover/continue:scale-100 group-hover/continue:opacity-100"
        >
          <Play size={22} strokeWidth={0} fill="currentColor" />
        </span>
        {/* Progress bar bottom — gradient accent-from → accent-to */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-1 overflow-hidden bg-white/20"
        >
          <div
            className="h-full bg-gradient-to-r from-accent-from to-accent-to"
            style={{ width: `${Math.round(progress * 100)}%` }}
          />
        </div>
      </div>
      {/* Body : creator chip + title + meta */}
      <div className="pt-3 pr-1 pl-1">
        <div className="mb-1 inline-flex items-center gap-1.5 font-mono text-[11px] text-text-dim">
          <span
            aria-hidden="true"
            className="flex size-4 items-center justify-center rounded-full font-semibold text-[9px] text-white"
            style={{ background: creator.gradient }}
          >
            {creator.initials}
          </span>
          <span>{creator.name}</span>
        </div>
        <p className="mb-1 truncate font-medium text-[13px] text-text leading-[1.3]">
          {game.name}
        </p>
        <p className="font-mono text-[11px] text-accent-to">
          {Math.round(progress * 100)}% · Reprendre →
        </p>
      </div>
    </Link>
  );
}

function ContinueWatchingSkeleton() {
  return (
    <section aria-hidden="true" className="mb-14">
      <div className="mb-4 px-4 sm:px-6 lg:px-8">
        <Skeleton className="h-6 w-48" />
      </div>
      <div className="flex gap-4 overflow-hidden px-4 sm:px-6 lg:px-8">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="w-[320px] shrink-0">
            <Skeleton className="aspect-video w-full rounded-card" />
            <div className="pt-3">
              <Skeleton className="mb-1.5 h-3 w-24" />
              <Skeleton className="mb-1.5 h-3.5 w-40" />
              <Skeleton className="h-3 w-32" />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

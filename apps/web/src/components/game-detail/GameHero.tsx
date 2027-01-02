import { requireSlug } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import {
  CATEGORY_EYEBROW_LABELS_FR,
  formatDurationLong,
  gameParentLabel,
  getOriginalName,
} from "@gamestackr/utils";
import { ChevronLeft, Clock3 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { ReportTrigger } from "@/feedback/ReportTrigger";
import { cn } from "@/lib/cn";
import { gameScene } from "@/lib/gameScene";
import { GameImage } from "../GameImage";
import { HeroPrimaryCTA } from "./HeroPrimaryCTA";

type GameDetail = components["schemas"]["GameDetail"];

/** Le panorama reste visible au-dessus du titre sur mobile. Les actions suivent la hauteur du texte. */
export function GameHero({ game }: { game: GameDetail }) {
  const navigate = useNavigate();
  // La clé de navigation peut déjà être définie avant l’hydratation,
  // même en accès direct. Seul l’index indique une page précédente dans l’app.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const canGoBack = mounted && window.history.state?.idx > 0;
  const studio = game.companies?.find((c) => c.role === "DEVELOPER")?.company.name;
  const franchise = game.franchises?.[0];
  const rating = game.age_ratings?.[0]?.age_rating;
  const originalName = getOriginalName(game.alternative_names, game.name);
  const parentLabel = gameParentLabel(game.category, game.parent_game?.name);
  const seconds = game.total_playlists_duration_seconds ?? 0;

  return (
    <header className="spotlight spotlight-panel">
      <div className="spotlight-art" aria-hidden="true">
        <GameImage
          slug={requireSlug(game)}
          name={game.name}
          assets={game.assets}
          preferredType="HERO"
          fallbackTypes={["BANNER", "KEY_ART", "LIBRARY"]}
          illustrationIndex={gameScene(game)}
          aspectRatio="landscape"
          sizes="(min-width: 1680px) 1616px, 100vw"
          className="size-full rounded-none"
          priority
        />
      </div>
      {!canGoBack ? (
        <Link
          to="/browse"
          className="action-icon absolute top-3 left-3 bg-overlay-strong md:hidden"
          aria-label="Retour au catalogue"
        >
          <ChevronLeft size={22} aria-hidden />
        </Link>
      ) : (
        <button
          type="button"
          className="action-icon absolute top-3 left-3 bg-overlay-strong md:hidden"
          aria-label="Retour à la page précédente"
          onClick={() => navigate(-1)}
        >
          <ChevronLeft size={22} aria-hidden />
        </button>
      )}
      <div className="spotlight-body wrap-anywhere pb-5 md:py-10">
        <h1 className="h-display-xl text-shadow-hero">{game.name}</h1>
        {originalName && (
          <p className="mt-2 text-sm text-text-muted">
            Titre original <span>{originalName.name}</span>
          </p>
        )}
        <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 font-medium text-sm text-text">
          {game.first_release_year ? <span>{game.first_release_year}</span> : null}
          {studio && <span>{studio}</span>}
          <span>{franchise?.name ?? CATEGORY_EYEBROW_LABELS_FR[game.category ?? "MAIN_GAME"]}</span>
          {seconds > 0 && (
            <span className="inline-flex items-center gap-1.5 tabular-nums">
              <Clock3 size={15} aria-hidden />
              {formatDurationLong(seconds)} de Let's Play
            </span>
          )}
          {rating && (
            <span className="rounded border border-white/40 px-1.5 py-0.5 text-xs">
              {rating.organization.code} {rating.code}
            </span>
          )}
        </div>
        {parentLabel && game.parent_game && (
          <button
            type="button"
            onClick={() => navigate(`/games/${game.parent_game?.slug}`)}
            className="inline-flex min-h-11 items-center gap-1 text-left text-sm text-accent hover:underline"
          >
            <ChevronLeft size={16} aria-hidden className="shrink-0" />
            <span>{parentLabel}</span>
          </button>
        )}
        {game.description && <GameDescription key={game.id} description={game.description} />}
        <HeroPrimaryCTA game={game} />
        <div className="mt-1 sm:mt-3">
          <ReportTrigger
            className="min-h-11"
            target={{ kind: "game", id: game.id, label: game.name }}
          />
        </div>
      </div>
    </header>
  );
}

function GameDescription({ description }: { description: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [clamped, setClamped] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const check = () => setClamped(element.scrollHeight > element.clientHeight + 1);
    check();
    const observer = new ResizeObserver(check);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="mt-4 max-w-prose">
      <p
        ref={ref}
        id="game-hero-description"
        className={cn(
          "text-sm text-text-muted leading-relaxed md:text-base",
          !expanded && "line-clamp-3",
        )}
      >
        {description}
      </p>
      {(clamped || expanded) && (
        <button
          type="button"
          onClick={() => setExpanded((value) => !value)}
          aria-expanded={expanded}
          aria-controls="game-hero-description"
          className="min-h-11 font-medium text-accent text-sm hover:underline"
        >
          {expanded ? "Voir moins" : "Voir plus"}
        </button>
      )}
    </div>
  );
}

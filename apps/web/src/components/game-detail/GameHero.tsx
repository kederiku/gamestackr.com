import { requireSlug } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { motion, useScroll, useTransform } from "framer-motion";
import { ChevronLeft } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";
import {
  type AlternativeName,
  getOriginalName,
} from "@/lib/alternative-names";
import { HERO_HEIGHT } from "@/lib/dimensions";
import { GameImage } from "../GameImage";
import { MetaBadges } from "./MetaBadges";

type GameDetail = components["schemas"]["GameDetail"];

interface GameHeroProps {
  game: GameDetail;
}

const DESCRIPTION_LINES = 3;

/** Hero compact + titre + ligne meta condensée + description tronquée. Premier
 * bloc visible de la fiche détail, juste avant les onglets.
 *
 * - Une seule ligne meta : année · studio principal · mini-badges classifications.
 * - Lien parent_game si DLC/expansion/remake (au-dessus du titre).
 * - Description coupée à 3 lignes par défaut, "Voir plus" déplie en place. */
export function GameHero({ game }: GameHeroProps) {
  const navigate = useNavigate();
  const [descriptionExpanded, setDescriptionExpanded] = useState(false);

  const { scrollY } = useScroll();
  const heroScale = useTransform(scrollY, [-HERO_HEIGHT, 0], [1.5, 1], { clamp: true });
  const heroY = useTransform(scrollY, [0, HERO_HEIGHT], [0, HERO_HEIGHT * 0.4], { clamp: true });

  const developers = (game.companies ?? []).filter((c) => c.role === "DEVELOPER");
  const primaryStudio = developers[0]?.company.name;

  // `alternative_names` est exposé par GameDetailSerializer mais pas encore
  // typé dans api-types (régénérer via `make gen-types` après le déploiement
  // backend). On caste vers le type local en attendant.
  const alternativeNames = (
    game as unknown as { alternative_names?: AlternativeName[] }
  ).alternative_names;
  const originalName = getOriginalName(alternativeNames, game.name);

  const parentLabel =
    game.category === "DLC" || game.category === "EXPANSION"
      ? `DLC de ${game.parent_game?.name ?? ""}`
      : game.category === "REMAKE"
        ? `Remake de ${game.parent_game?.name ?? ""}`
        : null;

  return (
    <>
      <div className="relative mx-auto max-w-7xl">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="absolute top-4 left-4 z-10 flex size-10 items-center justify-center rounded-full bg-overlay text-white backdrop-blur transition-opacity hover:opacity-80"
          aria-label="Retour"
        >
          <ChevronLeft size={22} strokeWidth={2.5} />
        </button>
        <div className="relative overflow-hidden" style={{ height: HERO_HEIGHT }}>
          <motion.div style={{ scale: heroScale, y: heroY }} className="size-full">
            <GameImage
              slug={requireSlug(game)}
              name={game.name}
              assets={game.assets}
              preferredType="HERO"
              aspectRatio="landscape"
              className="size-full rounded-none"
              priority
            />
          </motion.div>
          <div className="absolute right-0 bottom-0 left-0 h-2/3 bg-gradient-to-t from-bg via-bg/70 to-transparent" />
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "radial-gradient(ellipse at center, transparent 50%, var(--color-overlay-vignette) 100%)",
            }}
          />
        </div>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: "easeOut" }}
        className="relative z-10 mx-auto -mt-20 max-w-4xl px-4 sm:px-6 lg:px-8"
      >
        {parentLabel && game.parent_game ? (
          <button
            type="button"
            onClick={() => navigate(`/games/${game.parent_game?.slug}`)}
            className="mb-1.5 inline-flex items-center gap-1 text-accent-from text-sm underline-offset-4 hover:underline"
          >
            <ChevronLeft size={14} />
            <span>{parentLabel}</span>
          </button>
        ) : null}

        <h1 className="text-shadow-hero font-bold text-3xl text-text sm:text-4xl">{game.name}</h1>
        {originalName ? (
          <p className="mt-1 text-sm text-text-muted italic">
            aka <span className="not-italic">{originalName.name}</span>
          </p>
        ) : null}

        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-text-muted">
          {game.first_release_year ? <span>{game.first_release_year}</span> : null}
          {primaryStudio ? <span>{primaryStudio}</span> : null}
          <MetaBadges ageRatings={game.age_ratings ?? []} />
        </div>

        {game.description ? (
          <div className="mt-4">
            <p
              className="text-base text-text-muted leading-7"
              style={
                descriptionExpanded
                  ? undefined
                  : {
                      display: "-webkit-box",
                      WebkitLineClamp: DESCRIPTION_LINES,
                      WebkitBoxOrient: "vertical",
                      overflow: "hidden",
                    }
              }
            >
              {game.description}
            </p>
            <button
              type="button"
              onClick={() => setDescriptionExpanded((v) => !v)}
              className="mt-1 text-accent-from text-sm underline-offset-4 hover:underline"
            >
              {descriptionExpanded ? "Voir moins" : "Voir plus"}
            </button>
          </div>
        ) : null}
      </motion.div>
    </>
  );
}

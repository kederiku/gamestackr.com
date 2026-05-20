import { requireSlug } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { ChevronLeft } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import {
  type AlternativeName,
  getOriginalName,
} from "@/lib/alternative-names";
import { cn } from "@/lib/cn";
import { HERO_HEIGHT } from "@/lib/dimensions";
import { GameImage } from "../GameImage";
import { HeroPrimaryCTA } from "./HeroPrimaryCTA";

type GameDetail = components["schemas"]["GameDetail"];

interface GameHeroProps {
  game: GameDetail;
}

/**
 * Hero court de la fiche jeu — image HERO + titre + CTA primaire + description.
 *
 * WHY : signal visuel d'entrée pas une destination. Hauteur clamped (court
 *   mobile, modérée desktop) pour laisser la place au contenu en dessous.
 *   La grille 2-col de la route ne s'applique qu'au-dessous du hero ; ici
 *   on garde max-w-7xl full-bleed pour l'image et max-w-4xl pour le bloc
 *   titre (lisibilité prose).
 * STRUCTURE :
 *   - Image hero avec parallax léger (useScroll/useTransform), désactivé en
 *     reduced-motion
 *   - Bouton "Retour" (navigate -1)
 *   - Titre + alt name original (si différent) + meta line + CTA primaire
 *     (`HeroPrimaryCTA`) + description avec toggle "Voir plus" si clamped
 *   - Detection dynamique du clamp via ResizeObserver (vs seuil char-based)
 * DEPS :
 *   - Props : `game` (GameDetail)
 *   - `HERO_HEIGHT` (lib/dimensions), `getOriginalName` (lib/alternative-names)
 *   - `GameImage`, `HeroPrimaryCTA` (composants frères)
 *   - framer-motion : `useScroll`, `useTransform`, `useReducedMotion`
 */
export function GameHero({ game }: GameHeroProps) {
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();
  const [descriptionExpanded, setDescriptionExpanded] = useState(false);

  // Détection dynamique du clamp : on mesure si le `<p>` dépasse sa hauteur
  // visible (line-clamp via -webkit-line-clamp). C'est plus juste qu'un
  // seuil char-based — un titre de jeu avec une description de 150 chars
  // bien clampée mérite un "Voir plus", et inversement une description
  // courte qui rentre dans 3 lignes ne mérite pas le bouton.
  const descriptionRef = useRef<HTMLParagraphElement>(null);
  const [isClamped, setIsClamped] = useState(false);
  useEffect(() => {
    const el = descriptionRef.current;
    if (!el) return;
    const check = () => {
      // +1 pour absorber les sub-pixels d'arrondi qui faussent l'égalité.
      setIsClamped(el.scrollHeight > el.clientHeight + 1);
    };
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
  }, [game.description, descriptionExpanded]);
  // Le bouton apparaît quand le texte est clampé OU déplié (pour permettre
  // "Voir moins" même après expansion).
  const showToggle = isClamped || descriptionExpanded;

  const { scrollY } = useScroll();
  // useTransform doit toujours être appelé (règle des hooks). Quand
  // reduceMotion est true, on n'applique simplement pas les transforms au DOM.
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
        {/* Back button : utile uniquement sur mobile — sur desktop les
         * breadcrumbs au-dessus du hero servent le même but, le doublon est
         * inutile. md:hidden cache à partir de 768px. */}
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="absolute top-4 left-4 z-10 flex size-10 items-center justify-center rounded-full bg-overlay text-white backdrop-blur transition-opacity hover:opacity-80 md:hidden"
          aria-label="Retour à la page précédente"
        >
          <ChevronLeft size={22} strokeWidth={2.5} />
        </button>
        <div className="relative h-[clamp(220px,38vh,520px)] overflow-hidden">
          <motion.div
            style={reduceMotion ? undefined : { scale: heroScale, y: heroY }}
            className="size-full"
          >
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

      {/* Title block aligné avec la grille 2-col en-dessous (max-w-7xl) :
       * le contenu démarre au même rail gauche que les sections, donnant la
       * continuité visuelle "document éditorial" (style Letterboxd) au lieu
       * du précédent centrage 4xl qui désalignait. La description elle-même
       * est limitée à max-w-prose à l'intérieur pour rester lisible (~65ch). */}
      <motion.div
        initial={reduceMotion ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease: "easeOut" }}
        className="relative z-10 mx-auto -mt-20 max-w-7xl px-4 sm:px-6 lg:px-8"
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

        <h1 className="text-shadow-hero font-bold text-3xl text-text leading-tight -tracking-tight sm:text-4xl lg:text-5xl">
          {game.name}
        </h1>
        {originalName ? (
          <p className="mt-1 text-sm text-text-muted italic sm:text-base">
            aka <span className="not-italic">{originalName.name}</span>
          </p>
        ) : null}

        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-text-muted">
          {game.first_release_year ? (
            <span className="tabular-nums">{game.first_release_year}</span>
          ) : null}
          {primaryStudio ? <span>{primaryStudio}</span> : null}
          {/* Durée totale de Let's Play disponibles sur ce jeu (somme des
           * durations des videos des playlists visibles). Masquée si < 1h
           * (peu informative). Donne un signal de volume de contenu créateur. */}
          {(game.total_playlists_duration_seconds ?? 0) >= 3600 ? (
            <span className="tabular-nums">
              ~{Math.round((game.total_playlists_duration_seconds ?? 0) / 3600)}h
              {" "}de Let's Play
            </span>
          ) : null}
        </div>

        <HeroPrimaryCTA game={game} />

        {game.description ? (
          <div className="mt-5 max-w-prose">
            <p
              ref={descriptionRef}
              id="game-hero-description"
              className={cn(
                "text-base text-text-muted leading-relaxed",
                // Clamp 3 lignes mobile, 6 lignes desktop — au-delà, le user
                // déplie. Évite que les descriptions fleuves (50+ lignes)
                // mangent tout l'écran avant la nav.
                !descriptionExpanded && "line-clamp-3 lg:line-clamp-6",
              )}
            >
              {game.description}
            </p>
            {/* Bouton "Voir plus" affiché seulement si le `<p>` est réellement
             * tronqué (scrollHeight > clientHeight, mesuré dynamiquement) OU
             * si on est en mode déplié (pour permettre "Voir moins"). Évite
             * un bouton trompeur sur les descriptions courtes.
             * Pattern disclosure : aria-expanded + aria-controls vers le <p>
             * → les SR annoncent l'état (déplié/replié) et le contrôle. */}
            {showToggle ? (
              <button
                type="button"
                onClick={() => setDescriptionExpanded((v) => !v)}
                aria-expanded={descriptionExpanded}
                aria-controls="game-hero-description"
                className="mt-1 text-accent-from text-sm underline-offset-4 hover:underline"
              >
                {descriptionExpanded ? "Voir moins" : "Voir plus"}
              </button>
            ) : null}
          </div>
        ) : null}
      </motion.div>
    </>
  );
}

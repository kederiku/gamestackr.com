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
 * Hero de la fiche jeu — refonte design "GameStackr Redesign".
 *
 * WHY : signal visuel d'entrée pas une destination. Backdrop landscape avec
 *   parallax + cover portrait à gauche (signature Letterboxd / IMDb), méta
 *   enrichie, CTAs dynamiques (cf. `HeroPrimaryCTA`). Le bloc texte garde
 *   toute son intelligence (eyebrow franchise, alt name "aka", parent
 *   label DLC/Remake, description voir-plus).
 * STRUCTURE :
 *   - Image hero landscape (parallax désactivé en reduced-motion)
 *   - Bouton "Retour" (mobile only)
 *   - Layout content 2 cols desktop : cover portrait sticky-ish + texte
 *     - Cover portrait 2:3 ~200px wide (signature fiche jeu)
 *     - Bloc texte :
 *       - Eyebrow franchise mono uppercase ("Franchise · The Witcher")
 *       - Parent label (DLC de X / Remake de X) si applicable
 *       - Titre display + "aka original-name" en italic
 *       - Meta line enrichie : year · studio · ~Xh de Let's Play · age (accent)
 *       - CTAs dynamiques (HeroPrimaryCTA)
 *       - Description avec toggle voir plus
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
  const primaryFranchise = game.franchises?.[0];

  // Eyebrow line — choix éditorial selon contexte :
  // - Franchise présente → "Franchise · {Nom}"
  // - Sinon catégorie → "Jeu vidéo" / "Extension" / "Remake" / "Compilation"
  const categoryLabel: Record<string, string> = {
    MAIN_GAME: "Jeu vidéo",
    DLC: "DLC",
    EXPANSION: "Extension",
    REMAKE: "Remake",
    COLLECTION: "Compilation",
  };
  const eyebrowLabel = primaryFranchise
    ? `Franchise · ${primaryFranchise.name}`
    : (categoryLabel[game.category ?? "MAIN_GAME"] ?? "Jeu vidéo");

  // Age rating : 1er rating attaché, format compact "{org} {code}" (ex
  // "PEGI 18") — aligné sur le pattern home/cards. Affiché en accent-to
  // dans la meta line pour signaler le contenu sensible.
  const firstRating = game.age_ratings?.[0]?.age_rating;
  const ageRatingLabel = firstRating
    ? `${firstRating.organization.code} ${firstRating.code}`
    : null;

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

  const totalHours =
    (game.total_playlists_duration_seconds ?? 0) >= 3600
      ? Math.round((game.total_playlists_duration_seconds ?? 0) / 3600)
      : null;

  return (
    <>
      {/* Image hero — full-bleed à l'intérieur du container 1680px. */}
      <div className="relative mx-auto max-w-[1680px]">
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
        <div className="relative h-[clamp(260px,42vh,540px)] overflow-hidden">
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
          {/* Multi-gradient overlay : vertical noir bottom → transparent,
           *  horizontal left noir → transparent (lisibilité texte sur côté
           *  gauche), radial vignette centrale. Cohérent avec le hero home. */}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[linear-gradient(to_top,var(--color-bg)_0%,rgba(10,10,10,0.85)_30%,rgba(10,10,10,0.4)_60%,rgba(10,10,10,0.1)_100%),linear-gradient(to_right,rgba(10,10,10,0.85)_0%,rgba(10,10,10,0.4)_55%,rgba(10,10,10,0.1)_100%)]"
          />
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "radial-gradient(ellipse at center, transparent 50%, var(--color-overlay-vignette) 100%)",
            }}
          />
        </div>
      </div>

      {/* Bloc content remonté sur l'image (signature fiche jeu Letterboxd).
       *  Layout 2 cols desktop : cover portrait à gauche (~190px) + texte
       *  à droite. Mobile : cover masquée (gain de place), texte full width. */}
      <motion.div
        initial={reduceMotion ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease: "easeOut" }}
        className="relative z-10 mx-auto -mt-32 flex max-w-[1680px] flex-col gap-7 px-4 sm:px-6 lg:-mt-40 lg:flex-row lg:items-end lg:gap-8 lg:px-8"
      >
        {/* Cover portrait 2:3 — signature fiche jeu vs hero landscape seul.
         *  Hidden mobile (gain d'espace, le hero landscape suffit). Aspect
         *  fixe via aspect-[2/3], width fixe ~190px en desktop pour caler
         *  avec la grille interne. */}
        <div className="hidden w-[190px] shrink-0 overflow-hidden rounded-card shadow-[0_24px_48px_-12px_rgba(0,0,0,0.8),0_0_0_1px_rgba(255,255,255,0.06)] lg:block">
          <GameImage
            slug={requireSlug(game)}
            name={game.name}
            assets={game.assets}
            preferredType="LIBRARY"
            fallbackTypes={["BANNER", "HERO"]}
            aspectRatio="portrait"
            className="size-full rounded-none"
            priority
          />
        </div>

        <div className="min-w-0 flex-1">
          {/* Eyebrow franchise/catégorie — mono uppercase tracking-wide, sur
           *  une ligne avec le parent label (DLC de X / Remake de X) si
           *  applicable. */}
          <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-medium font-mono text-[11px] text-text-dim uppercase tracking-[0.12em]">
              {eyebrowLabel}
            </span>
            {parentLabel && game.parent_game ? (
              <button
                type="button"
                onClick={() => navigate(`/games/${game.parent_game?.slug}`)}
                className="inline-flex items-center gap-1 font-mono text-[11px] text-accent-to underline-offset-4 transition-opacity hover:opacity-80 hover:underline"
              >
                <ChevronLeft size={13} aria-hidden="true" />
                <span>{parentLabel}</span>
              </button>
            ) : null}
          </div>

          <h1 className="text-shadow-hero font-display font-semibold text-[clamp(2rem,4.5vw,3.75rem)] text-text leading-[1] -tracking-[0.03em]">
            {game.name}
          </h1>
          {originalName ? (
            <p className="mt-2 text-text-muted text-sm italic sm:text-base">
              aka <span className="not-italic">{originalName.name}</span>
            </p>
          ) : null}

          {/* Meta line enrichie : year · studio · ~Xh de Let's Play · age
           *  (en accent-to). Dividers `·` en text-faint. Wrap si étroit. */}
          <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1 font-medium font-mono text-[12px] text-text-muted tracking-[0.04em]">
            {game.first_release_year ? (
              <span className="tabular-nums">{game.first_release_year}</span>
            ) : null}
            {primaryStudio ? (
              <>
                <span aria-hidden="true" className="text-text-faint">
                  ·
                </span>
                <span>{primaryStudio}</span>
              </>
            ) : null}
            {totalHours ? (
              <>
                <span aria-hidden="true" className="text-text-faint">
                  ·
                </span>
                <span className="tabular-nums">~{totalHours}h de Let's Play</span>
              </>
            ) : null}
            {ageRatingLabel ? (
              <>
                <span aria-hidden="true" className="text-text-faint">
                  ·
                </span>
                <span className="text-accent-to">{ageRatingLabel}</span>
              </>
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
                  className="mt-1 text-accent-to text-sm underline-offset-4 hover:underline"
                >
                  {descriptionExpanded ? "Voir moins" : "Voir plus"}
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      </motion.div>
    </>
  );
}

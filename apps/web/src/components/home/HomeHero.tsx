import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Bookmark, Compass, Pause, Play } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { useGame, useGamesInfinite } from "@/api/queries";
import { GameImage } from "@/components/GameImage";
import { Skeleton } from "@/components/Skeleton";
import { cn } from "@/lib/cn";

/** Délai entre 2 slides en mode auto. 7s = aligné sur la durée de
 *  l'animation `hero-progress` (cf. globals.css). Assez long pour lire
 *  le titre + meta + description, assez court pour ne pas s'endormir. */
const SLIDE_INTERVAL_MS = 7000;
/** Nombre max de jeux affichés dans le carousel hero. Au-delà, l'attention
 *  se dilue et les utilisateurs ratent les dernières slides. */
const MAX_HERO_SLIDES = 5;

/**
 * Hero featured de la home — refonte design "GameStackr Redesign".
 *
 * WHY : passage de l'ancien hero "carte landscape" (aspect 16/9 dans un
 *   container) à un vrai hero **fullscreen** (88vh) avec backdrop
 *   full-bleed sous le header sticky transparent. Pose le ton premium
 *   dès l'arrivée sur le site : gros titre, description longue, CTAs
 *   clairs. Le bloc texte interne reste contraint à `max-w-[1680px]`
 *   pour rester aligné avec le reste de l'app.
 * STRUCTURE :
 *   - Fond image + multi-gradients (overlay bottom→bg, left→bg, radial
 *     center) + glow accent bottom-left + grain noise (du body)
 *   - Eyebrow mono uppercase avec dot pulsant accent (signale "live")
 *   - Titre display clamp(40px, 6.5vw, 84px), letter-spacing -0.035em
 *   - Méta enrichie : year · studio · durée walkthrough · age rating
 *   - Description longue (du GameDetail) limitée à 560px
 *   - 2 CTAs : "Voir la fiche" (primaire gradient) + secondaire (franchise
 *     ou catalogue) + bouton bookmark icon-only (glass)
 *   - Dots de pagination bottom-right + bouton pause/play
 *   - Crossfade AnimatePresence en mode wait
 *   - Preload des 2 prochaines slides via `<link rel="preload">`
 *   - Pause sur hover/focus/clic-pause, reduced-motion neutralise tout
 * DEPS :
 *   - `useGamesInfinite({ ordering: "-created_at" })` (TanStack Query)
 *   - `useGame(slug)` pour récupérer companies/age_ratings/duration du
 *     slide courant (champs absents du GameList, présents sur GameDetail).
 *     Cache TanStack → 0 surcoût sur les slides déjà visités.
 *   - `useReducedMotion` (framer-motion)
 */
export function HomeHero() {
  const query = useGamesInfinite({ ordering: "-created_at" });
  const reduceMotion = useReducedMotion();
  const [index, setIndex] = useState(0);
  // 2 states distincts pour le pause : `hoverPaused` est temporaire (hover/
  // focus implicite), `manuallyPaused` est explicite (clic bouton pause).
  // Le user qui clique pause veut garder sa pause même après son
  // mouvement de souris — d'où la séparation.
  const [hoverPaused, setHoverPaused] = useState(false);
  const [manuallyPaused, setManuallyPaused] = useState(false);
  const isPaused = hoverPaused || manuallyPaused;

  const slides = useMemo(() => {
    const all = query.data?.pages.flatMap((p) => p.results) ?? [];
    return all.slice(0, MAX_HERO_SLIDES);
  }, [query.data]);

  const isLoading = query.isLoading;

  // Si l'index dépasse la longueur (les jeux ont changé), on reset.
  useEffect(() => {
    if (slides.length > 0 && index >= slides.length) {
      setIndex(0);
    }
  }, [slides.length, index]);

  // Auto-rotation : intervalle qui avance l'index toutes les SLIDE_INTERVAL_MS.
  // Désactivée si : reduced-motion / paused (hover ou clic) / 0-1 slide.
  useEffect(() => {
    if (reduceMotion || isPaused || slides.length <= 1) return;
    const id = window.setInterval(() => {
      setIndex((i) => (i + 1) % slides.length);
    }, SLIDE_INTERVAL_MS);
    return () => window.clearInterval(id);
  }, [reduceMotion, isPaused, slides.length]);

  // Preload des 2 prochaines slides : injecte des `<link rel="preload">` dans
  // le `<head>` pour démarrer le téléchargement de leurs images HERO bien
  // avant la transition. Évite le clignotement / flash blanc au crossfade
  // sur les connexions lentes. Nettoyage au démontage ou changement d'index.
  useEffect(() => {
    if (typeof document === "undefined" || slides.length <= 1) return;
    const links: HTMLLinkElement[] = [];
    for (let offset = 1; offset <= Math.min(2, slides.length - 1); offset++) {
      const nextSlide = slides[(index + offset) % slides.length];
      const heroAsset = nextSlide?.assets?.find((a) => a.type === "HERO");
      if (!heroAsset?.image) continue;
      const link = document.createElement("link");
      link.rel = "preload";
      link.as = "image";
      link.href = heroAsset.image;
      document.head.appendChild(link);
      links.push(link);
    }
    return () => {
      for (const l of links) l.remove();
    };
  }, [index, slides]);

  // Fetch le détail du slide courant pour récupérer companies + age_ratings
  // + total_playlists_duration_seconds + franchise + description (champs
  // absents du GameList, exposés par GameDetail). Cache TanStack Query →
  // 0 surcoût sur les slides déjà visités, et l'utilisateur qui clique
  // "Voir la fiche" trouve le détail déjà en cache.
  const currentSlug = slides[index]?.slug;
  const { data: currentDetail } = useGame(currentSlug);
  const primaryFranchise = currentDetail?.franchises?.[0];

  if (isLoading) return <HomeHeroSkeleton />;
  if (slides.length === 0) return null;

  const current = slides[index];
  if (!current) return null;

  // Studio principal = la 1ère company avec rôle DEVELOPER. Si absent,
  // fallback sur la 1ère company tout court (ex: PUBLISHER only).
  const developer =
    currentDetail?.companies?.find((c) => c.role === "DEVELOPER")?.company.name ??
    currentDetail?.companies?.[0]?.company.name;

  // Durée totale des walkthroughs en heures. Arrondi entier pour matcher
  // l'esthétique "14h de Let's Play" du design (vs 13.7h). On affiche
  // uniquement si > 0 — un jeu sans playlist n'a rien d'utile à montrer.
  const totalDurationSeconds = currentDetail?.total_playlists_duration_seconds ?? null;
  const totalHours =
    totalDurationSeconds && totalDurationSeconds > 0
      ? Math.round(totalDurationSeconds / 3600)
      : null;

  // Age rating : 1er rating exposé, ex "PEGI 18". On compose
  // `{organization.code} {code}` — `code` côté organisation est l'acronyme
  // court ("PEGI", "ESRB", "USK") tandis que `name` est le libellé long
  // ("Pan European Game Information") qui alourdirait la meta-line.
  // Optionnel — un jeu seedé récemment peut ne pas avoir de rating.
  const firstRating = currentDetail?.age_ratings?.[0]?.age_rating;
  const ageRatingLabel = firstRating
    ? `${firstRating.organization.code} ${firstRating.code}`
    : undefined;

  const eyebrowLabel = buildEyebrow({
    year: current.first_release_year ?? undefined,
    developer,
    franchiseName: primaryFranchise?.name,
  });

  return (
    <motion.section
      aria-label="Jeux à découvrir"
      aria-roledescription="carousel"
      // `group/hero` nommé pour ne pas conflicter avec les `group` des
      // composants enfants (CTAs avec hover icon shift, dots, etc.).
      className="group/hero relative isolate overflow-hidden"
      // -64px = remonte sous le header sticky transparent (h-16). Le
      // header sticky a `bg-bg-glass` + `backdrop-blur` → reste lisible
      // mais laisse passer la couleur de l'image dessous.
      style={{ marginTop: "-64px" }}
      onMouseEnter={() => setHoverPaused(true)}
      onMouseLeave={() => setHoverPaused(false)}
      onFocus={() => setHoverPaused(true)}
      onBlur={() => setHoverPaused(false)}
      initial={reduceMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.4, ease: "easeOut" }}
    >
      {/* Hauteur fullscreen : `min` au cas où l'écran est très court
       *  (laptop 13" en barre OS = ~620px), `max` plafonne sur ultra-wide
       *  pour éviter un hero de 1200px sur un 4K. */}
      <div className="relative h-[clamp(540px,88vh,820px)] w-full">
        {/* Crossfade entre les slides : seul le current est dans le DOM,
         *  exit → fade-out, le nouveau current → fade-in. `mode="wait"` évite
         *  l'overlap pendant la transition. */}
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={current.slug ?? current.id}
            initial={reduceMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={reduceMotion ? { opacity: 1 } : { opacity: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.6, ease: "easeInOut" }}
            className="absolute inset-0"
          >
            <GameImage
              slug={current.slug ?? ""}
              name={current.name}
              assets={current.assets}
              preferredType="HERO"
              fallbackTypes={["BANNER", "LIBRARY"]}
              aspectRatio="landscape"
              className="size-full rounded-none"
              priority={index === 0}
            />
            {/* Multi-gradients overlay du design pour profondeur + lisibilité :
             *  - vertical : noir bottom → transparent top (texte en bas)
             *  - horizontal : noir left → transparent right (CTAs à gauche)
             *  - radial center → noir 40% en bas (vignette texte) */}
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-[linear-gradient(to_top,var(--color-bg)_0%,rgba(10,10,10,0.85)_30%,rgba(10,10,10,0.4)_60%,rgba(10,10,10,0.1)_100%),linear-gradient(to_right,rgba(10,10,10,0.92)_0%,rgba(10,10,10,0.5)_45%,rgba(10,10,10,0.15)_100%),radial-gradient(ellipse_at_30%_60%,rgba(10,10,10,0.4),transparent_70%)]"
            />
          </motion.div>
        </AnimatePresence>

        {/* Glow accent bottom-left — signature visuelle du design qui
         *  donne le ton "premium violet". Très flou (blur-3xl) pour ne pas
         *  paraître comme un blob mais comme une "lumière dans la salle". */}
        <div
          aria-hidden="true"
          className="-bottom-32 pointer-events-none absolute left-[5%] z-[1] size-[600px] rounded-full bg-accent-to/25 blur-3xl"
        />

        {/* Bloc texte ancré en bottom-left, par-dessus l'image. */}
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={`text-${current.slug ?? current.id}`}
            initial={reduceMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? { opacity: 1 } : { opacity: 0, y: -8 }}
            transition={{ duration: reduceMotion ? 0 : 0.5, ease: "easeOut" }}
            className="absolute inset-x-0 bottom-0 z-10 mx-auto flex max-w-[1680px] flex-col px-4 pb-16 sm:px-6 lg:px-8"
          >
            {/* Eyebrow : dot pulsant + label mono uppercase tracking-wide.
             *  Glow halo 8px (vs 12px précédent) — plus discret, le pulse
             *  porte déjà l'attention sans surbrillance trop forte. */}
            <div className="mb-4 inline-flex items-center gap-2.5 font-medium font-mono text-[11px] text-text uppercase tracking-[0.12em]">
              <span
                aria-hidden="true"
                className="size-1.5 animate-[pulse-dot_2.4s_ease-in-out_infinite] rounded-full bg-accent-to shadow-[0_0_8px_rgba(168,85,247,0.65)]"
              />
              {eyebrowLabel}
            </div>

            {/* Titre display : très grand, line-height tight, max-w pour
             *  éviter une ligne unique qui s'étire sur tout le viewport. */}
            <h1 className="text-shadow-hero font-display font-semibold text-[clamp(2.5rem,6.5vw,5.25rem)] text-text leading-[0.95] -tracking-[0.035em]">
              {current.name}
            </h1>

            {/* Méta line — wrap si écran étroit, dividers `·` en text-faint */}
            <HeroMetaLine
              year={current.first_release_year ?? undefined}
              developer={developer}
              totalHours={totalHours}
              ageRatingLabel={ageRatingLabel}
            />

            {/* Description longue depuis GameDetail. Max 3 lignes en clamp
             *  pour éviter un mur de texte qui mange le bouton. Skip si
             *  description vide (jeu pas seedé complètement). */}
            {currentDetail?.description ? (
              <p className="mt-5 max-w-[560px] text-shadow-card text-[15px] text-text-muted leading-[1.55] line-clamp-3 sm:text-base">
                {currentDetail.description}
              </p>
            ) : null}

            {/* CTAs — primaire gradient + secondaire glass + bookmark icon
             *  (placeholder, pas encore branché sur un store). */}
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                to={`/games/${current.slug}`}
                className="inline-flex h-[52px] items-center gap-2 rounded-button bg-gradient-to-br from-accent-from to-accent-to px-7 font-medium text-[15px] text-white shadow-[0_4px_16px_rgba(124,58,237,0.35),inset_0_1px_0_rgba(255,255,255,0.2)] transition-all hover:brightness-110 active:translate-y-px"
              >
                <Play size={18} strokeWidth={0} fill="currentColor" aria-hidden="true" />
                <span>Voir la fiche</span>
              </Link>
              {/* CTA secondaire ghost : pointe vers la franchise du jeu si
               *  existante (priorité éditoriale — l'utilisateur peut creuser
               *  l'univers du jeu featured), sinon fallback générique
               *  "Explorer le catalogue" → /browse. */}
              {primaryFranchise ? (
                <Link
                  to={`/franchises/${primaryFranchise.slug}`}
                  className="inline-flex h-[52px] items-center gap-2 rounded-button border border-white/10 bg-white/10 px-6 font-medium text-[15px] text-text backdrop-blur-md transition-colors hover:border-white/15 hover:bg-white/15 active:translate-y-px"
                >
                  <Compass size={16} strokeWidth={2} aria-hidden="true" />
                  <span>Découvrir la franchise</span>
                </Link>
              ) : (
                <Link
                  to="/browse"
                  className="inline-flex h-[52px] items-center gap-2 rounded-button border border-white/10 bg-white/10 px-6 font-medium text-[15px] text-text backdrop-blur-md transition-colors hover:border-white/15 hover:bg-white/15 active:translate-y-px"
                >
                  <Compass size={16} strokeWidth={2} aria-hidden="true" />
                  <span>Explorer le catalogue</span>
                </Link>
              )}
              {/* Bouton bookmark icon-only — placeholder. Pas encore
               *  fonctionnel (pas de store wishlist côté front). On le
               *  laisse pour matcher le design ; il faudra le brancher
               *  quand la feature wishlist arrivera. */}
              <button
                type="button"
                aria-label="Sauvegarder (bientôt disponible)"
                title="Bientôt disponible"
                className="flex size-11 items-center justify-center rounded-button border border-white/10 bg-white/[0.08] text-text backdrop-blur-md transition-colors hover:bg-white/15"
              >
                <Bookmark size={18} strokeWidth={2} aria-hidden="true" />
              </button>
            </div>
          </motion.div>
        </AnimatePresence>

        {/* Dots de pagination bottom-right + bouton pause/play. WCAG 2.2.2 :
         *  tout contenu auto-rotatif > 5s doit fournir un contrôle pour
         *  mettre en pause. */}
        {slides.length > 1 ? (
          <div className="absolute right-6 bottom-8 z-20 flex items-center gap-2 sm:right-8">
            <div
              className="flex items-center gap-2"
              role="tablist"
              aria-label="Sélectionner un jeu"
            >
              {slides.map((slide, i) => {
                const isActive = i === index;
                return (
                  <button
                    key={slide.slug ?? slide.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    aria-label={`Jeu ${i + 1} sur ${slides.length} : ${slide.name}`}
                    onClick={() => setIndex(i)}
                    className={cn(
                      "relative h-[3px] overflow-hidden rounded-[2px] transition-all",
                      // Active = barre 36px qui contient l'animation de
                      // progression. Inactive = barre 36px gris 20%, hover 30%.
                      isActive ? "w-9 bg-white/25" : "w-9 bg-white/20 hover:bg-white/30",
                    )}
                  >
                    {/* Barre de progression dans le dot actif : remplit le
                     *  rectangle en SLIDE_INTERVAL_MS. Le `key` change avec
                     *  l'index → remount → animation redémarre proprement.
                     *  En pause (hover/clic) ou reduced-motion : freeze. */}
                    {isActive && !reduceMotion ? (
                      <span
                        key={`progress-${index}-${manuallyPaused}`}
                        aria-hidden="true"
                        className="absolute inset-0 origin-left bg-white"
                        style={{
                          animation: "hero-progress 7s linear forwards",
                          animationPlayState: isPaused ? "paused" : "running",
                        }}
                      />
                    ) : isActive ? (
                      <span aria-hidden="true" className="absolute inset-0 bg-white" />
                    ) : null}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => setManuallyPaused((p) => !p)}
              aria-label={
                manuallyPaused ? "Reprendre le carousel" : "Mettre en pause le carousel"
              }
              className="ml-1.5 flex size-7 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur-md transition-colors hover:bg-white/20"
            >
              {manuallyPaused ? (
                <Play size={11} strokeWidth={0} fill="currentColor" aria-hidden="true" />
              ) : (
                <Pause size={11} strokeWidth={2.5} aria-hidden="true" />
              )}
            </button>
          </div>
        ) : null}
      </div>
    </motion.section>
  );
}

/** Construit le label eyebrow du hero — heuristique simple :
 *  - franchise présente ET sortie récente (≤ 1 an) → "Nouveau · {Franchise}"
 *  - franchise présente seule → "Du studio · {Studio}" si studio connu,
 *    sinon "Franchise · {Franchise}"
 *  - rien → "À l'affiche · Tendance" (fallback générique du design)
 *  Le but : créer une variété éditoriale sans demander à l'API un champ
 *  `editorial_label` qu'on n'a pas. */
function buildEyebrow({
  year,
  developer,
  franchiseName,
}: {
  year?: number;
  developer?: string;
  franchiseName?: string;
}): string {
  const currentYear = new Date().getFullYear();
  if (year && year >= currentYear - 1) return "À l'affiche · Nouveauté";
  if (franchiseName) return `Franchise · ${franchiseName}`;
  if (developer) return `Du studio · ${developer}`;
  return "À l'affiche · Tendance";
}

/** Ligne meta enrichie sous le titre — year · studio · durée · age rating.
 *  Items conditionnels (skip si valeur absente). Wrap si écran étroit pour
 *  éviter l'overflow. */
function HeroMetaLine({
  year,
  developer,
  totalHours,
  ageRatingLabel,
}: {
  year?: number;
  developer?: string;
  totalHours: number | null;
  ageRatingLabel?: string;
}) {
  const parts: string[] = [];
  if (year) parts.push(String(year));
  if (developer) parts.push(developer);
  if (totalHours) parts.push(`${totalHours}h de Let's Play`);
  if (ageRatingLabel) parts.push(ageRatingLabel);

  if (parts.length === 0) return null;

  return (
    <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1 font-medium font-mono text-[12px] text-text-muted tracking-[0.04em]">
      {parts.map((part, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: liste statique d'une ligne meta, pas de réordering
        <span key={`${i}-${part}`} className="inline-flex items-center gap-4">
          {i > 0 ? (
            <span aria-hidden="true" className="text-text-faint">
              ·
            </span>
          ) : null}
          <span>{part}</span>
        </span>
      ))}
    </div>
  );
}

/** Skeleton du HomeHero pendant le fetch. Reprend les dimensions exactes
 *  pour minimiser le CLS au moment de la résolution. */
function HomeHeroSkeleton() {
  return (
    <section
      className="relative overflow-hidden"
      style={{ marginTop: "-64px" }}
      aria-hidden="true"
    >
      <Skeleton className="h-[clamp(540px,88vh,820px)] w-full rounded-none" />
      <div className="absolute inset-x-0 bottom-0 z-10 mx-auto flex max-w-[1680px] flex-col px-4 pb-16 sm:px-6 lg:px-8">
        <Skeleton className="mb-4 h-3 w-40" />
        <Skeleton className="mb-5 h-12 w-2/3 sm:h-16 lg:h-20" />
        <Skeleton className="mb-5 h-4 w-72" />
        <Skeleton className="mb-7 h-16 w-[560px] max-w-full" />
        <div className="flex gap-3">
          <Skeleton className="h-[52px] w-44 rounded-button" />
          <Skeleton className="h-[52px] w-52 rounded-button" />
          <Skeleton className="size-11 rounded-button" />
        </div>
      </div>
    </section>
  );
}

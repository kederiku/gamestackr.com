import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ChevronLeft, ChevronRight, Compass, Pause, Play } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { useGame, useGamesInfinite, useMe } from "@/api/queries";
import { GameImage } from "@/components/GameImage";
import { Skeleton } from "@/components/Skeleton";
import { cn } from "@/lib/cn";

/** Délai entre 2 slides en mode auto. 6s = assez long pour lire le titre,
 *  assez court pour ne pas s'endormir sur le hero. */
const SLIDE_INTERVAL_MS = 6000;
/** Nombre max de jeux affichés dans le carousel hero. Au-delà, l'attention
 *  se dilue et les utilisateurs ratent les dernières slides. */
const MAX_HERO_SLIDES = 5;

/**
 * Hero featured de la home — carousel "Netflix-like" auto-rotatif.
 *
 * WHY : première impression visuelle de la home, remplace l'ancien greeting
 *   + H1. Met en avant les jeux récents avec leur cover HERO en arrière-
 *   plan, eyebrow "À découvrir", titre, meta courte, 2 CTAs. Auto-rotate
 *   pour signaler la profondeur du catalogue sans demander d'interaction.
 * STRUCTURE :
 *   - Auto-rotate 6s entre slides (off si prefers-reduced-motion / hover
 *     / focus / pause manuelle)
 *   - Crossfade via `AnimatePresence` (skip si reduced-motion)
 *   - Dots de pagination en bas + boutons prev/next desktop
 *   - Bouton pause/play discret (manuallyPaused override le hoverPaused)
 *   - Preload des 2 slides suivantes via `<link rel="preload">` injecté
 *     dynamiquement (évite le flash blanc au crossfade)
 *   - Sélection : `MAX_HERO_SLIDES` plus récents AVEC asset HERO
 * DEPS :
 *   - `useGamesInfinite({ ordering: "-created_at" })` (TanStack Query)
 *   - `useMe()` (greeting personnalisé si user connecté)
 *   - `useReducedMotion` (framer-motion)
 */
export function HomeHero() {
  const { data: user } = useMe();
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

  const goPrev = useCallback(() => {
    setIndex((i) => (i - 1 + slides.length) % slides.length);
  }, [slides.length]);
  const goNext = useCallback(() => {
    setIndex((i) => (i + 1) % slides.length);
  }, [slides.length]);

  // Fetch le détail du slide courant pour récupérer sa franchise (non exposée
  // par GameListSerializer). Cache TanStack Query → 0 surcoût sur les slides
  // déjà visités, et l'utilisateur qui clique "Voir la fiche" trouve le
  // détail déjà en cache. `useGame` gère le slug undefined (early return).
  const currentSlug = slides[index]?.slug;
  const { data: currentDetail } = useGame(currentSlug);
  const primaryFranchise = currentDetail?.franchises?.[0];

  if (isLoading) return <HomeHeroSkeleton />;
  if (slides.length === 0) return null;

  const current = slides[index];
  if (!current) return null;
  const isLoggedIn = Boolean(user);

  return (
    <motion.section
      aria-label="Jeux à découvrir"
      aria-roledescription="carousel"
      className="group/hero relative mx-auto max-w-7xl overflow-hidden rounded-card"
      onMouseEnter={() => setHoverPaused(true)}
      onMouseLeave={() => setHoverPaused(false)}
      onFocus={() => setHoverPaused(true)}
      onBlur={() => setHoverPaused(false)}
      // Entrée du hero au mount de la page : fade-in + translate-y léger
      // pour matcher l'animation des rows (whileInView dans HomeRow), donne
      // une cohérence de "tout glisse en place" au chargement.
      initial={reduceMotion ? false : { opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: "easeOut" }}
    >
      <div className="relative h-[clamp(260px,46vh,460px)]">
        {/* Crossfade entre les slides : seul le current est dans le DOM, exit
         *  → fade-out, le nouveau current → fade-in. AnimatePresence gère le
         *  cycle de vie. `mode="wait"` évite l'overlap pendant la transition. */}
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={current.slug ?? current.id}
            initial={reduceMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={reduceMotion ? { opacity: 1 } : { opacity: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.5, ease: "easeInOut" }}
            className="absolute inset-0"
          >
            <GameImage
              slug={current.slug ?? ""}
              name={current.name}
              assets={current.assets}
              preferredType="HERO"
              aspectRatio="landscape"
              className="size-full rounded-none"
              priority={index === 0}
            />
            {/* Gradients overlay pour lisibilité texte sur image */}
            <div className="absolute inset-0 bg-gradient-to-t from-bg via-bg/40 to-transparent" />
            <div className="absolute inset-0 bg-gradient-to-r from-bg/70 via-transparent to-transparent" />
          </motion.div>
        </AnimatePresence>

        {/* Bloc texte ancré en bas-gauche, par-dessus l'image. On utilise un
         *  second AnimatePresence pour faire crossfader le texte en synchro
         *  avec l'image (sinon le texte changerait abruptement). */}
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={`text-${current.slug ?? current.id}`}
            initial={reduceMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? { opacity: 1 } : { opacity: 0, y: -4 }}
            transition={{ duration: reduceMotion ? 0 : 0.5, ease: "easeOut" }}
            className="absolute inset-x-0 bottom-0 z-10 p-5 pb-14 sm:p-8 sm:pb-16 lg:p-10 lg:pb-20"
          >
            <p className="mb-2 font-medium text-text-dim text-xs uppercase tracking-wider">
              À découvrir
            </p>
            <h1 className="text-shadow-hero font-bold text-2xl text-text leading-tight -tracking-tight sm:text-3xl lg:text-5xl">
              {current.name}
            </h1>
            <HeroMetaLine
              year={current.first_release_year ?? undefined}
              category={current.category}
            />
            {!isLoggedIn ? (
              <p className="mt-2 max-w-prose text-shadow-hero text-sm text-text-muted sm:text-base">
                Découvre les Let's Play de creators YouTube sur 300+ jeux.
              </p>
            ) : null}
            <div className="mt-5 flex flex-wrap gap-3">
              <Link
                to={`/games/${current.slug}`}
                className="inline-flex h-12 items-center gap-2 rounded-button bg-gradient-to-r from-accent-from to-accent-to px-6 font-medium text-white shadow-md transition-all hover:brightness-110 active:scale-[0.98]"
              >
                <Play size={18} strokeWidth={2.25} aria-hidden="true" />
                <span>Voir la fiche</span>
              </Link>
              {/* CTA secondaire ghost : pointe vers la franchise du jeu si
               *  existante (priorité éditoriale — l'utilisateur peut creuser
               *  l'univers du jeu featured), sinon fallback générique
               *  "Explorer le catalogue" → /browse. */}
              {primaryFranchise ? (
                <Link
                  to={`/franchises/${primaryFranchise.slug}`}
                  className="inline-flex h-12 items-center gap-2 rounded-button border border-bg-divider/60 bg-bg-elevated/60 px-5 font-medium text-text backdrop-blur transition-colors hover:border-text-dim hover:bg-bg-elevated active:scale-[0.98]"
                >
                  <Compass size={18} strokeWidth={2} aria-hidden="true" />
                  <span>Découvrir la franchise</span>
                </Link>
              ) : (
                <Link
                  to="/browse"
                  className="inline-flex h-12 items-center gap-2 rounded-button border border-bg-divider/60 bg-bg-elevated/60 px-5 font-medium text-text backdrop-blur transition-colors hover:border-text-dim hover:bg-bg-elevated active:scale-[0.98]"
                >
                  <Compass size={18} strokeWidth={2} aria-hidden="true" />
                  <span>Explorer le catalogue</span>
                </Link>
              )}
            </div>
          </motion.div>
        </AnimatePresence>

        {/* Flèches prev/next : visible au hover, focus-visible pour le clavier.
         *  Pas affichées s'il y a 1 seul slide. */}
        {slides.length > 1 ? (
          <>
            <button
              type="button"
              onClick={goPrev}
              aria-label="Jeu précédent"
              className="absolute top-1/2 left-2 z-20 hidden size-10 -translate-y-1/2 items-center justify-center rounded-full bg-bg-elevated/90 text-text opacity-0 shadow-lg backdrop-blur transition-opacity focus-visible:opacity-100 group-hover/hero:opacity-100 md:flex"
            >
              <ChevronLeft size={22} strokeWidth={2} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="Jeu suivant"
              className="absolute top-1/2 right-2 z-20 hidden size-10 -translate-y-1/2 items-center justify-center rounded-full bg-bg-elevated/90 text-text opacity-0 shadow-lg backdrop-blur transition-opacity focus-visible:opacity-100 group-hover/hero:opacity-100 md:flex"
            >
              <ChevronRight size={22} strokeWidth={2} aria-hidden="true" />
            </button>
          </>
        ) : null}

        {/* Dots de pagination + bouton pause/play. WCAG 2.2.2 : tout contenu
         *  auto-rotatif > 5s doit fournir un contrôle pour mettre en pause. */}
        {slides.length > 1 ? (
          <div className="absolute inset-x-0 bottom-3 z-20 flex items-center justify-center gap-3 sm:bottom-4">
            <div
              className="flex items-center gap-1.5"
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
                      "relative h-1.5 rounded-full transition-all",
                      isActive
                        ? "w-8 overflow-hidden bg-white/30"
                        : "w-1.5 bg-white/40 hover:bg-white/60",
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
                          animation: "hero-progress 6s linear forwards",
                          animationPlayState: isPaused ? "paused" : "running",
                        }}
                      />
                    ) : isActive ? (
                      // Reduced-motion : dot actif rempli en plein blanc sans
                      // animation.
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
              className="flex size-6 items-center justify-center rounded-full bg-white/20 text-white backdrop-blur transition-colors hover:bg-white/30"
            >
              {manuallyPaused ? (
                <Play size={12} strokeWidth={2.5} aria-hidden="true" className="ml-0.5" />
              ) : (
                <Pause size={12} strokeWidth={2.5} aria-hidden="true" />
              )}
            </button>
          </div>
        ) : null}
      </div>
    </motion.section>
  );
}

/** Ligne meta courte sous le titre du hero : année · catégorie traduite.
 *  Toujours sur 1 ligne — l'éditorial du hero doit rester aéré. */
function HeroMetaLine({ year, category }: { year?: number; category?: string }) {
  const parts: string[] = [];
  if (year) parts.push(String(year));
  if (category && category !== "MAIN_GAME") {
    const label =
      category === "DLC"
        ? "DLC"
        : category === "EXPANSION"
          ? "Extension"
          : category === "REMAKE"
            ? "Remake"
            : category === "COLLECTION"
              ? "Compilation"
              : category;
    parts.push(label);
  }
  if (parts.length === 0) return null;
  return (
    <p className="mt-2 text-shadow-hero text-sm text-text-muted tabular-nums">
      {parts.join(" · ")}
    </p>
  );
}

/** Skeleton du HomeHero pendant le fetch. Reprend les dimensions exactes
 *  pour minimiser le CLS au moment de la résolution. */
function HomeHeroSkeleton() {
  return (
    <section className="relative mx-auto max-w-7xl overflow-hidden rounded-card">
      <Skeleton className="h-[clamp(260px,46vh,460px)] w-full rounded-none" />
      <div className="absolute inset-x-0 bottom-0 z-10 p-5 pb-14 sm:p-8 sm:pb-16 lg:p-10 lg:pb-20">
        <Skeleton className="mb-3 h-3 w-24" />
        <Skeleton className="mb-3 h-8 w-2/3 sm:h-10 lg:h-14" />
        <Skeleton className="mb-5 h-4 w-32" />
        <div className="flex gap-3">
          <Skeleton className="h-12 w-44 rounded-button" />
          <Skeleton className="h-12 w-52 rounded-button" />
        </div>
      </div>
    </section>
  );
}

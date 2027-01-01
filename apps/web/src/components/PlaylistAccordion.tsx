import { requireSlug } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { formatDurationLong, pluralize } from "@gamestackr/utils";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ChevronDown, Youtube } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { cn } from "@/lib/cn";
import { useWatchedVideos } from "@/watch/useWatchedVideos";
import { CreatorAvatar } from "./CreatorAvatar";
import { GameImage } from "./GameImage";
import { VideoStackedList } from "./VideoStackedList";

type Playlist = components["schemas"]["Playlist"];
type Video = components["schemas"]["Video"];

interface PlaylistAccordionProps {
  playlist: Playlist;
  /** "creator" : avatar+nom du créateur (page Detail jeu).
   *  "game" : image library + nom du jeu (page Creator). */
  variant?: "creator" | "game";
}

/**
 * Carte playlist repliable — header avec visuel + meta, vidéos au déploiement.
 *
 * WHY : composant partagé entre fiche jeu (variant "creator" → avatar/nom
 *   créateur) et fiche créateur (variant "game" → cover/nom du jeu). Header
 *   toujours visible, vidéos chargées dans le DOM dès le mount mais
 *   collapse via height auto + AnimatePresence (anim douce open/close).
 * STRUCTURE :
 *   - Wrapper section avec liseré gradient gauche quand open
 *   - Header : visuel cliquable (lien vers jeu/créateur) + titre + meta button
 *   - Bouton toggle (aria-expanded) avec chevron rotatif
 *   - Content : `VideoStackedList`, anim height/opacity (skip si reduced-motion)
 * DEPS :
 *   - Props : `playlist` (Playlist API), `variant` ("creator" | "game")
 *   - `formatDurationLong` (lib/duration)
 *   - Sous-composants : `CreatorAvatar`, `GameImage`, `VideoStackedList`
 */
export function PlaylistAccordion({ playlist, variant = "creator" }: PlaylistAccordionProps) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const reduceMotion = useReducedMotion();

  const totalSeconds = playlist.videos.reduce((sum, v) => sum + v.duration_seconds, 0);
  const videoCount = playlist.videos.length;
  // Indicateurs « vu » / « en cours » par vidéo. Source automatique : API
  // pour user connecté, localStorage côté visiteur anonyme.
  const { completed: watchedIds, progressByYoutubeId } = useWatchedVideos(playlist.id);
  const watchedCount = playlist.videos.reduce(
    (n, v) => n + (watchedIds.has(v.youtube_id) ? 1 : 0),
    0,
  );

  const handleSelectVideo = (video: Video) => {
    navigate(`/playlists/${playlist.id}/videos/${video.youtube_id}`);
  };

  const isGameVariant = variant === "game";
  const headerTitle = isGameVariant ? playlist.game.name : playlist.creator.name;

  const visual = isGameVariant ? (
    <div
      style={{ width: 44, height: 44 }}
      className={cn(
        "shrink-0 overflow-hidden rounded-lg transition-all duration-200",
        open
          ? "ring-2 ring-accent-to/40 ring-offset-2 ring-offset-bg-elevated"
          : "ring-1 ring-bg-divider/40",
      )}
    >
      <GameImage
        slug={requireSlug(playlist.game)}
        name={playlist.game.name}
        assets={playlist.game.assets}
        preferredType="ICON"
        placeholderVariant="initial"
        aspectRatio="square"
      />
    </div>
  ) : (
    <CreatorAvatar name={playlist.creator.name} avatarUrl={playlist.creator.avatar_url} size={44} />
  );

  const visualLink = isGameVariant
    ? playlist.game.slug
      ? `/games/${playlist.game.slug}`
      : null
    : playlist.creator.slug
      ? `/creators/${playlist.creator.slug}`
      : null;

  // Affiche un suffixe "· X/Y vues" si l'user a déjà vu au moins une vidéo
  // de la playlist (pas de bruit visuel sinon).
  const watchedSuffix = watchedCount > 0 ? ` · ${watchedCount}/${videoCount} vues` : "";
  const metaText = `${videoCount} ${pluralize(videoCount, "vidéo")} · ${formatDurationLong(totalSeconds)}${watchedSuffix}`;

  return (
    <section
      className={cn(
        // group/accordion : permet aux enfants (chevron, ring icône) de
        // réagir au hover du conteneur sans cascade vers d'autres groups.
        "group/accordion relative overflow-hidden rounded-card border transition-[border-color,background-color,transform] duration-200",
        open
          ? "border-accent-to/25 bg-bg-card shadow-card"
          : "border-white/[0.05] bg-bg-card/70 hover:-translate-y-px hover:border-white/10 hover:bg-bg-card",
      )}
    >
      {/* Liseré gradient à gauche quand l'accordéon est ouvert — signal
       *  d'état actif discret façon Letterboxd / Linear. */}
      <AnimatePresence>
        {open ? (
          <motion.span
            key="active-bar"
            initial={{ opacity: 0, scaleY: 0.4 }}
            animate={{ opacity: 1, scaleY: 1 }}
            exit={{ opacity: 0, scaleY: 0.4 }}
            transition={{ duration: reduceMotion ? 0 : 0.18 }}
            className="absolute top-0 bottom-0 left-0 w-[3px] origin-center bg-gradient-to-b from-accent-from to-accent-to"
            aria-hidden="true"
          />
        ) : null}
      </AnimatePresence>

      {/* Header en bouton complet : le toggle s'étend sur toute la zone (le
       *  visuel + le titre restent cliquables via leur propre Link grâce à
       *  stopPropagation — Link prend la priorité sur le bouton parent en
       *  capture). Plus généreux verticalement (py-4 vs py-3.5) pour matcher
       *  la respiration du design. */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={`playlist-accordion-${playlist.id}`}
        aria-label={
          open
            ? `Réduire la playlist ${playlist.name}`
            : `Développer la playlist ${playlist.name} (${videoCount} ${pluralize(videoCount, "vidéo")})`
        }
        className="flex w-full cursor-pointer items-center gap-3.5 px-4 py-4 text-left sm:px-5"
      >
        {visualLink ? (
          <Link
            to={visualLink}
            onClick={(e) => e.stopPropagation()}
            className="shrink-0 transition-opacity hover:opacity-80"
          >
            {visual}
          </Link>
        ) : (
          visual
        )}
        <div className="min-w-0 flex-1">
          {/* Titre cliquable séparément (Link) — stopPropagation évite que
           *  le clic toggle l'accordéon. Le bouton parent capture le reste
           *  de la ligne. */}
          <h3 className="truncate font-display font-semibold text-[15px] text-text -tracking-[0.01em]">
            {visualLink ? (
              <Link
                to={visualLink}
                onClick={(e) => e.stopPropagation()}
                className="underline decoration-transparent underline-offset-4 transition-colors hover:decoration-text-dim/60"
              >
                {headerTitle}
              </Link>
            ) : (
              headerTitle
            )}
          </h3>
          <p className="mt-1 truncate font-mono text-[11.5px] text-text-dim tabular-nums tracking-[0.02em]">
            {metaText}
          </p>
        </div>

        {/* Icon YouTube discret variant "creator" — signal "playlist YouTube
         *  de creator", aligné avec le design. Masqué sur variant "game"
         *  (sur la fiche creator, on est déjà dans le contexte créateur,
         *  le badge serait redondant). */}
        {!isGameVariant ? (
          <Youtube
            size={20}
            strokeWidth={2}
            aria-hidden="true"
            className={cn(
              "shrink-0 transition-colors",
              open ? "text-text-muted" : "text-text-dim group-hover/accordion:text-text-muted",
            )}
          />
        ) : null}

        <motion.span
          animate={{ rotate: open ? 180 : 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.22, ease: "easeOut" }}
          className={cn(
            "shrink-0 transition-colors",
            open ? "text-accent-to" : "text-text-muted group-hover/accordion:text-text",
          )}
        >
          <ChevronDown size={18} strokeWidth={2.25} aria-hidden="true" />
        </motion.span>
      </button>

      {/* Anim douce ouvre/ferme : height: auto + fade. AnimatePresence
       *  monte/démonte le contenu après transition. Respecte
       *  prefers-reduced-motion. */}
      <AnimatePresence initial={false}>
        {open ? (
          <motion.div
            key="content"
            id={`playlist-accordion-${playlist.id}`}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{
              duration: reduceMotion ? 0 : 0.22,
              ease: [0.32, 0.72, 0, 1], // ease-out-expo light
            }}
            className="overflow-hidden"
          >
            <div className="border-white/[0.04] border-t bg-bg/40 p-3 sm:p-4">
              <VideoStackedList
                videos={playlist.videos}
                onSelect={handleSelectVideo}
                watchedIds={watchedIds}
                progressByYoutubeId={progressByYoutubeId}
              />
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </section>
  );
}

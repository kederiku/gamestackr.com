import { requireSlug } from "@gamestackr/api-client";
import type { components } from "@gamestackr/api-types";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ChevronRight } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { cn } from "@/lib/cn";
import { formatDurationLong } from "@/lib/duration";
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

  const metaText = `${videoCount} vidéo${videoCount > 1 ? "s" : ""} · ${formatDurationLong(totalSeconds)}`;

  return (
    <section
      className={cn(
        // group/accordion : permet aux enfants (chevron, ring icône) de
        // réagir au hover du conteneur sans cascade vers d'autres groups.
        "group/accordion relative overflow-hidden rounded-xl border transition-all duration-200",
        open
          ? "border-accent-to/25 bg-bg-elevated shadow-sm"
          : "border-bg-divider/30 bg-bg-elevated/60 hover:-translate-y-px hover:border-bg-divider/60 hover:bg-bg-elevated hover:shadow-sm",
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
            className="absolute top-0 bottom-0 left-0 w-0.5 origin-center bg-gradient-to-b from-accent-from to-accent-to"
            aria-hidden="true"
          />
        ) : null}
      </AnimatePresence>

      <div className="flex items-center gap-3 px-4 py-3.5">
        {visualLink ? (
          <Link
            to={visualLink}
            className="shrink-0 transition-opacity hover:opacity-80"
          >
            {visual}
          </Link>
        ) : (
          visual
        )}
        <div className="min-w-0 flex-1">
          {/* Le titre (nom du jeu ou du créateur) est cliquable et mène à
           *  l'entité — ne plus capturer ce clic dans le toggle accordion.
           *  Le toggle accordion se déclenche sur la ligne meta + chevron. */}
          <h3 className="truncate font-semibold text-[15px] text-text tracking-tight">
            {visualLink ? (
              <Link
                to={visualLink}
                className="underline decoration-text-dim/0 underline-offset-4 transition-colors hover:decoration-text-dim/60"
              >
                {headerTitle}
              </Link>
            ) : (
              headerTitle
            )}
          </h3>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls={`playlist-accordion-${playlist.id}`}
            aria-label={
              open
                ? `Réduire la playlist ${playlist.name}`
                : `Développer la playlist ${playlist.name} (${videoCount} vidéo${videoCount > 1 ? "s" : ""})`
            }
            className="-mx-1 mt-0.5 flex w-[calc(100%+0.5rem)] cursor-pointer items-center gap-2 rounded px-1 text-left text-[11.5px] text-text-dim tracking-wide transition-colors hover:text-text-muted"
          >
            <span className="flex-1 tabular-nums">{metaText}</span>
            <motion.span
              animate={{ rotate: open ? 90 : 0 }}
              transition={{ duration: reduceMotion ? 0 : 0.18, ease: "easeOut" }}
              className={cn(
                "shrink-0 transition-colors",
                open
                  ? "text-accent-to"
                  : "text-text-muted group-hover/accordion:text-text",
              )}
            >
              <ChevronRight size={18} strokeWidth={2.25} aria-hidden="true" />
            </motion.span>
          </button>
        </div>
      </div>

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
            <div className="border-bg-divider/40 border-t bg-bg/40 p-3">
              <VideoStackedList videos={playlist.videos} onSelect={handleSelectVideo} />
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </section>
  );
}

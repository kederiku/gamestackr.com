import type { Game } from "@gamestackr/api-client";
import { useId, useLayoutEffect, useRef, useState } from "react";
import { GameImage } from "@/components/GameImage";
import { cn } from "@/lib/cn";
import { gameScene } from "@/lib/gameScene";

/** Fond commun des fiches, masqué aux lecteurs d’écran. */
export function EntityPanorama({
  slug,
  game,
  alignBottom,
}: {
  slug: string;
  game?: Game;
  alignBottom?: boolean;
}) {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 -z-10 overflow-hidden rounded-[inherit]"
    >
      <GameImage
        slug={slug}
        assets={game?.assets}
        preferredType="HERO"
        fallbackTypes={["BANNER", "KEY_ART"]}
        illustrationIndex={game?.genres?.length ? gameScene(game) : undefined}
        name=""
        aspectRatio="landscape"
        className="absolute inset-y-0 right-0 h-full w-full rounded-none md:w-3/5"
        sizes="(min-width: 1680px) 970px, (min-width: 768px) 60vw, 100vw"
      />
      <div
        className={cn(
          "absolute inset-0 bg-linear-to-r from-bg-elevated via-bg-elevated/85 to-bg-elevated/60 md:from-40% md:via-70% md:to-transparent md:to-95% lg:via-62% lg:to-85%",
          alignBottom && "max-md:hidden",
        )}
      />
      {!alignBottom && (
        <div className="absolute inset-0 bg-linear-to-t from-bg-elevated via-bg-elevated/70 to-transparent md:hidden" />
      )}
    </div>
  );
}

export function EntityDescription({ description }: { description: string }) {
  const id = useId();
  // Description : tronquée à 3 lignes par défaut. Si le contenu déborde,
  // on expose un bouton "Lire plus" → "Réduire". Mesure via `scrollHeight
  // > clientHeight` quand line-clamp-3 est actif (pattern standard).
  const descriptionRef = useRef<HTMLParagraphElement>(null);
  const [isOverflowing, setIsOverflowing] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);

  useLayoutEffect(() => {
    const el = descriptionRef.current;
    if (!el || !description) return;
    // Mesure uniquement quand le clamp est actif (état non-expanded).
    // +1 pour rounding subpixel : line-height float / device pixel ratio.
    if (isExpanded) return;
    const measure = () => setIsOverflowing(el.scrollHeight > el.clientHeight + 1);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [description, isExpanded]);

  return (
    <>
      <p
        id={id}
        ref={descriptionRef}
        className={cn(
          "text-pretty text-sm text-text-muted leading-relaxed sm:text-base",
          !isExpanded && "line-clamp-3",
        )}
      >
        {description}
      </p>
      {isOverflowing ? (
        <button
          type="button"
          onClick={() => setIsExpanded((v) => !v)}
          aria-controls={id}
          aria-expanded={isExpanded}
          className="min-h-11 font-medium text-accent text-sm hover:underline"
        >
          {isExpanded ? "Réduire" : "Lire plus"}
        </button>
      ) : null}
    </>
  );
}

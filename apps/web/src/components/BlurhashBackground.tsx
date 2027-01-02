import { decode } from "blurhash";
import { useEffect, useRef } from "react";

interface BlurhashBackgroundProps {
  hash: string;
  /** Taille de décodage interne. Plus petit = plus rapide ; le canvas est
   *  ensuite étiré en CSS, donc 32×32 est largement suffisant. */
  decodeWidth?: number;
  decodeHeight?: number;
  className?: string;
}

// Un seul observateur pour les grilles et les carrousels. Une image chargée
// avant son entrée à l'écran retire le canvas et évite tout décodage.
const previews = new WeakMap<Element, () => void>();
let observer: IntersectionObserver | undefined;

function paintWhenVisible(canvas: HTMLCanvasElement, paint: () => void) {
  if (typeof IntersectionObserver === "undefined") return paint();
  observer ??= new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      previews.get(target)?.();
      previews.delete(target);
      observer?.unobserve(target);
    }
  });
  previews.set(canvas, paint);
  observer.observe(canvas);
  return () => {
    previews.delete(canvas);
    observer?.unobserve(canvas);
  };
}

/** Décor temporaire derrière l'image, étiré en CSS après décodage. */
export function BlurhashBackground({
  hash,
  decodeWidth = 32,
  decodeHeight = 32,
  className,
}: BlurhashBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    return paintWhenVisible(canvas, () => {
      try {
        const pixels = decode(hash, decodeWidth, decodeHeight);
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        const imageData = ctx.createImageData(decodeWidth, decodeHeight);
        imageData.data.set(pixels);
        ctx.putImageData(imageData, 0, 0);
      } catch {
        // Hash malformé, le fond du parent reste visible.
      }
    });
  }, [hash, decodeWidth, decodeHeight]);

  return (
    // `aria-hidden` + `role="presentation"` : canvas purement décoratif. Les SR l'ignorent (pas d'annonce "image"). Doublon intentionnel cross-browser.
    // biome-ignore lint/a11y/noAriaHiddenOnFocusable: canvas sans tabIndex n'est PAS focusable — faux positif
    // biome-ignore lint/a11y/noInteractiveElementToNoninteractiveRole: canvas n'est PAS interactif par défaut — faux positif
    <canvas
      ref={canvasRef}
      width={decodeWidth}
      height={decodeHeight}
      aria-hidden="true"
      role="presentation"
      className={className}
    />
  );
}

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

/**
 * Décode un blurhash dans un canvas absolu. À placer derrière l'image en
 * position absolute pour servir de placeholder pendant le chargement.
 * Le canvas est étiré via CSS (object-fit: cover) — pas besoin de matcher
 * l'aspect ratio.
 */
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
    try {
      const pixels = decode(hash, decodeWidth, decodeHeight);
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const imageData = ctx.createImageData(decodeWidth, decodeHeight);
      imageData.data.set(pixels);
      ctx.putImageData(imageData, 0, 0);
    } catch {
      // hash malformé → on laisse le canvas vide, le bg parent prend le relais
    }
  }, [hash, decodeWidth, decodeHeight]);

  return (
    <canvas
      ref={canvasRef}
      width={decodeWidth}
      height={decodeHeight}
      aria-hidden
      className={className}
    />
  );
}

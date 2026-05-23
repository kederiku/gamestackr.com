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
 * Décode un blurhash dans un canvas HTML — placeholder visuel pendant le load.
 *
 * WHY : sans blurhash, on aurait un grey rectangle ou un flash blanc pendant
 *   le téléchargement de l'image. Avec blurhash (string compressé ~30 chars
 *   stocké côté backend dans `Asset.blurhash`), on affiche une représentation
 *   floue cohérente du contenu (couleurs dominantes + structure générale) →
 *   la transition vers l'image finale est imperceptible. Pattern Wolt /
 *   Instagram / Pinterest. Anti-CLS et anti-flash.
 * STRUCTURE :
 *   - `useEffect` décode au mount via lib `blurhash.decode(hash, w, h)`
 *   - Le décodage produit un Uint8ClampedArray de pixels RGBA qu'on injecte
 *     dans `canvas.getContext("2d").createImageData(...)` puis `putImageData`
 *   - Le canvas est dimensionné petit (32×32 par défaut) car son rôle est
 *     juste de fournir des couleurs floues étirées via CSS object-cover —
 *     décoder plus grand ralentirait le rendu sans gain visuel
 *   - `aria-hidden` : c'est purement décoratif, le SR n'a rien à annoncer
 *   - `try/catch` sur le decode : hash malformé → canvas vide, pas de crash
 * USAGE : placé en `absolute inset-0` derrière l'image, retiré (display:none
 *   ou unmount) une fois `loaded === true`. Cf. `GameImage` qui orchestre.
 * DEPS : `blurhash` (npm, ~3kb), API DOM `<canvas>` 2d context.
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

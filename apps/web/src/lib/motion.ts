/** Équivalents en secondes des jetons CSS de globals.css, pour Framer Motion. */
export const motionDuration = { fast: 0.14, normal: 0.2, slow: 0.32 } as const;
export const easeOut: [number, number, number, number] = [0.2, 0.8, 0.2, 1];

export const reducedMotionQuery = "(prefers-reduced-motion: reduce)";

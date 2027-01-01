const rawApiUrl = import.meta.env.VITE_API_URL;

// En dev, valeur vide acceptée : le proxy /v1 de vite.config.ts redirige vers Django.
// En build prod, VITE_API_URL doit être définie explicitement au moment du build.
if (import.meta.env.PROD && !rawApiUrl) {
  throw new Error(
    "VITE_API_URL est manquant. Définissez-le au build (ex: https://api.gamestackr.com).",
  );
}

/** Origin de l'API. Vide en dev (proxy Vite), absolu en prod (sous-domaine
 *  `api.*`). Exporté pour les usages qui ne passent pas par `apiFetch` —
 *  typiquement `navigator.sendBeacon` au unload où on ne peut pas attendre
 *  la résolution de promesses. */
export const API_URL = rawApiUrl ?? "";

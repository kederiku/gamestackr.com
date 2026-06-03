/** Domaine canonique du site (production). Source unique pour construire
 * toutes les URLs absolues : canonical SEO, JSON-LD, URLs légales… Ne jamais
 * hardcoder ce domaine ailleurs (un canonical doit toujours pointer la prod,
 * pas l'origin courant qui diffère en staging/preview). */
export const SITE_URL = "https://gamestackr.com";

/** Domaine canonique du site (pour construire les URLs absolues côté mobile).
 * Alias historique de `SITE_URL` — conservé pour les consommateurs légaux. */
export const LEGAL_BASE_URL = SITE_URL;

/** Construit une URL absolue canonique à partir d'un chemin relatif.
 * `canonicalUrl("/games/zelda")` → `"https://gamestackr.com/games/zelda"`.
 * Tolère un `path` déjà préfixé par `/` ou non. */
export const canonicalUrl = (path: string): string =>
  `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;

/** Chemins relatifs des pages légales — consommés par le router web. */
export const LEGAL_PATHS = {
  privacy: "/confidentialite",
  terms: "/cgu",
  legalNotice: "/mentions-legales",
  cookies: "/cookies",
} as const;

/** URLs absolues des pages légales — consommées par le mobile
 * (`expo-web-browser` exige une URL complète). Source unique de vérité
 * partagée web ↔ mobile : ne jamais hardcoder une URL légale ailleurs. */
export const LEGAL_URLS = {
  privacy: `${LEGAL_BASE_URL}${LEGAL_PATHS.privacy}`,
  terms: `${LEGAL_BASE_URL}${LEGAL_PATHS.terms}`,
  legalNotice: `${LEGAL_BASE_URL}${LEGAL_PATHS.legalNotice}`,
  cookies: `${LEGAL_BASE_URL}${LEGAL_PATHS.cookies}`,
} as const;

/**
 * Durées de fraîcheur React Query partagées.
 * - `user` : court (30s) car les permissions/auth peuvent changer.
 * - `catalog` : long (5 min) car le catalogue change rarement.
 */
export const STALE_TIMES = {
  user: 30_000,
  catalog: 5 * 60 * 1000,
} as const;

/** Taille de page par défaut côté API (DRF). */
export const PAGE_SIZE = 20;

/** Plafond de jeux affichés dans le row "Récemment ajoutés" de la home.
 * Au-delà, on coupe la pagination et le carrousel passe en seamless loop. */
export const HOME_RECENT_CAP = 50;

/** Délai (ms) du debounce sur la SearchBar pour éviter de spammer l'API. */
export const SEARCH_DEBOUNCE_MS = 500;

/** Libellés FR pour les types de cover (ReleaseAsset.type). Utilisés
 * web + mobile pour l'affichage des jaquettes. */
export const COVER_TYPE_LABELS: Record<string, string> = {
  COVER_FRONT: "Recto",
  COVER_BACK: "Verso",
  COVER_SLIPCASE: "Étui",
  COVER_DISC: "Disque",
};

/** Libellés FR pour les statuts de release (GameRelease.status / Game.status). */
export const RELEASE_STATUS_LABELS: Record<string, string> = {
  RELEASED: "Sortie",
  EARLY_ACCESS: "Accès anticipé",
  TBA: "À venir",
  CANCELLED: "Annulé",
  BETA: "Bêta",
  ALPHA: "Alpha",
  RUMORED: "Rumeur",
};

/** Classes Tailwind par statut de release pour l'affichage de badges
 * (utilisé sur le web — sur mobile NativeWind résout les mêmes classes). */
export const RELEASE_STATUS_COLORS: Record<string, string> = {
  RELEASED: "bg-green-500/15 text-green-400",
  EARLY_ACCESS: "bg-amber-500/15 text-amber-400",
  TBA: "bg-blue-500/15 text-blue-400",
  CANCELLED: "bg-red-500/15 text-red-400",
  BETA: "bg-purple-500/15 text-purple-400",
  ALPHA: "bg-purple-500/15 text-purple-400",
  RUMORED: "bg-zinc-500/15 text-zinc-400",
};

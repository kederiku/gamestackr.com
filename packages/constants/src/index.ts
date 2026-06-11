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

/** Chemin relatif de la page contact — consommé par le Footer web et l'écran
 * Profil mobile (router.push). Comme pour LEGAL_PATHS, routes.ts garde son
 * littéral ; partout ailleurs, importer cette constante (pas de `/contact`
 * hardcodé). Miroir Python : sitemap statique (apps/catalogs/sitemap.py). */
export const CONTACT_PATH = "/contact";

/** URL absolue de la page contact (canonical SEO, liens externes). */
export const CONTACT_URL = canonicalUrl(CONTACT_PATH);

/** Délai minimal (ms) entre l'émission du token de formulaire feedback et le
 * POST — miroir de `FEEDBACK_FORM_TOKEN_MIN_AGE` côté API (time-trap
 * anti-spam). Les clients attendent ce délai avant de soumettre pour ne
 * jamais déclencher le rejet « soumission trop rapide » sur un utilisateur
 * légitime rapide (ex: signalement vidéo en 2 clics). */
export const FEEDBACK_FORM_MIN_AGE_MS = 3_000;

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

// NOTE : les libellés/couleurs de statut de jeu (RELEASE_STATUS_LABELS,
// RELEASE_STATUS_COLORS) vivent dans `@gamestackr/utils` (gameLabels.ts),
// typés sur les enums OpenAPI générés — pas ici (ce package n'a pas de
// dépendance vers `@gamestackr/api-types`).

/** Kinds de taxonomies indexables — segments d'URL des hubs web
 * (`/genres/:slug`, `/franchises/:slug`, …) et écrans miroir mobile. */
export type TaxonomyKind =
  | "genres"
  | "franchises"
  | "tags"
  | "studios"
  | "platforms"
  | "age-ratings";

/** Libellés FR singuliers par kind de taxonomy — eyebrow des hubs web
 * (`TaxonomyHubPage`) et mobile (`TaxonomyHubScreen`). Ne pas confondre avec
 * `KIND_LABELS` de `@gamestackr/utils` (kinds de noms alternatifs). */
export const TAXONOMY_KIND_LABELS: Record<TaxonomyKind, string> = {
  genres: "Genre",
  franchises: "Franchise",
  tags: "Tag",
  studios: "Studio",
  platforms: "Plateforme",
  "age-ratings": "Classification",
};

import type { components } from "@gamestackr/api-types";

export type Game = components["schemas"]["Game"];
export type GameDetail = components["schemas"]["GameDetail"];
export type Genre = components["schemas"]["Genre"];
export type GenreDetail = components["schemas"]["GenreDetail"];
export type Franchise = components["schemas"]["Franchise"];
export type FranchiseDetail = components["schemas"]["FranchiseDetail"];
export type Tag = components["schemas"]["Tag"];
export type TagDetail = components["schemas"]["TagDetail"];
export type Creator = components["schemas"]["Creator"];
export type Playlist = components["schemas"]["Playlist"];
export type PlaylistRow = components["schemas"]["PlaylistRow"];
export type Video = components["schemas"]["Video"];
export type User = components["schemas"]["User"];
export type Asset = components["schemas"]["Asset"];
export type Company = components["schemas"]["Company"];
export type CompanyDetail = components["schemas"]["CompanyDetail"];
export type Platform = components["schemas"]["Platform"];
export type PlatformDetail = components["schemas"]["PlatformDetail"];
export type AgeRating = components["schemas"]["AgeRating"];
export type AgeRatingDetail = components["schemas"]["AgeRatingDetail"];
export type ContentDescriptor = components["schemas"]["ContentDescriptor"];
export type Country = components["schemas"]["Country"];
export type RegionGroup = components["schemas"]["RegionGroup"];
export type RegionGroupMini = components["schemas"]["RegionGroupMini"];
export type GameCompanyNested = components["schemas"]["GameCompanyNested"];
export type GameReleaseNested = components["schemas"]["GameReleaseNested"];
export type GameAgeRatingNested = components["schemas"]["GameAgeRatingNested"];
export type WatchSession = components["schemas"]["WatchSession"];
export type PaginatedWatchSessions = components["schemas"]["PaginatedWatchSessionList"];
export type Favorite = components["schemas"]["Favorite"];
export type PaginatedFavorites = components["schemas"]["PaginatedFavoriteList"];
export type FavoriteToggleResponse = components["schemas"]["FavoriteToggleResponse"];
/** Type de cible d'un favori — partagé write (toggle/bulk) + localStorage.
 *  Aliasé sur l'enum généré : suit automatiquement le backend s'il évolue. */
export type FavoriteType = components["schemas"]["FavoriteTargetTypeEnum"];
/** Référence d'une cible de favori (`{type, id}`) — payload toggle/bulk. */
export interface FavoriteTarget {
  type: FavoriteType;
  id: number;
}

export type PaginatedGames = components["schemas"]["PaginatedGameList"];
export type PaginatedCreators = components["schemas"]["PaginatedCreatorList"];
export type PaginatedGenres = components["schemas"]["PaginatedGenreList"];
export type PaginatedFranchises = components["schemas"]["PaginatedFranchiseList"];
export type PaginatedTags = components["schemas"]["PaginatedTagList"];
export type PaginatedPlaylists = components["schemas"]["PaginatedPlaylistList"];
export type PaginatedCompanies = components["schemas"]["PaginatedCompanyList"];
export type PaginatedPlatforms = components["schemas"]["PaginatedPlatformList"];
export type PaginatedAgeRatings = components["schemas"]["PaginatedAgeRatingList"];
export type PaginatedContentDescriptors = components["schemas"]["PaginatedContentDescriptorList"];
export type PaginatedCountries = components["schemas"]["PaginatedCountryList"];

/** Options minimales pour mutation via `ApiFetch`. Sous-ensemble strict de
 *  `RequestInit` partagé entre les implémentations web et mobile — chaque app
 *  étend localement son propre `FetchOptions` (cookies, timeout, retry, …)
 *  mais doit accepter ce shape minimal. */
export interface ApiFetchOptions {
  method?: string;
  body?: string | null;
  headers?: Record<string, string>;
}

/**
 * Signature du `apiFetch` injecté par chaque app pour la majorité des appels
 * (GET pour les lectures, POST/PATCH/DELETE pour quelques mutations user-scoped
 * comme `useUpsertWatchSession`).
 * Web : cookies + auto-refresh via /v1/auth/web/refresh/
 * Mobile : Bearer token + auto-refresh via /v1/auth/token/refresh/
 *
 * Les mutations d'auth (login/logout) restent côté app via l'`AuthAdapter`
 * car leurs options diffèrent par plateforme (credentials, headers, body).
 */
export type ApiFetch = <T = unknown>(path: string, options?: ApiFetchOptions) => Promise<T>;

export interface InfiniteFilters {
  search?: string;
  /** IDs de genres (résolus depuis les slugs côté front via useGenres()). */
  genres?: number[];
  /** ID de franchise (résolu depuis le slug côté front via useFranchises()). */
  franchise?: number;
  /** IDs de tags (résolus depuis les slugs côté front via useTags()). */
  tags?: number[];
  /** IDs de plateformes (PS5, Switch, etc.). */
  platforms?: number[];
  /** IDs de companies (developer ou publisher confondus). */
  companies?: number[];
  /**
   * Année de sortie (first_release_year). Filtre exact.
   * @deprecated Use `year_min` / `year_max` for range filtering instead.
   */
  year?: number;
  /** Borne basse de l'année de sortie (gte). */
  year_min?: number;
  /** Borne haute de l'année de sortie (lte). */
  year_max?: number;
  /** Catégorie : MAIN_GAME | DLC | EXPANSION | REMAKE. */
  category?: "MAIN_GAME" | "DLC" | "EXPANSION" | "REMAKE";
  /** Codes ISO de pays (PL, DE, ...). Multi-valeurs OR. Inclut aussi les releases mondiales. */
  countries?: string[];
  /** Macro-région (EUROPE, NORTH_AMERICA, ...). */
  macroRegion?: string;
  /** Filtrer uniquement les releases mondiales. */
  worldwide?: boolean;
  ordering?: string;
}

export interface LoginInput {
  username: string;
  password: string;
}

/** Entrée de l'inscription publique (`POST /v1/auth/register/`). */
export interface RegisterInput {
  username: string;
  email: string;
  password: string;
  /** Acceptation active des CGU + politique de confidentialité (RGPD art. 7). */
  accept_terms: boolean;
}

/** Confirmation par mot de passe avant l'effacement du compte (art. 17). */
export interface DeleteAccountInput {
  password: string;
}

/** Sous-ensemble modifiable du profil (rectification, art. 16). Le `User`
 *  généré est `readonly` → on hand-type le corps du PATCH. */
export interface UpdateProfileInput {
  /** Requis par le serveur uniquement lors d’un changement d’adresse. */
  current_password?: string;
  email?: string;
  first_name?: string;
  last_name?: string;
}

/** Entrée de la vérification d'e-mail par code (`POST /v1/auth/verify-email/confirm/`). */
export interface VerifyEmailInput {
  email: string;
  code: string;
}

/** Entrée du renvoi d'e-mail de vérification (`POST /v1/auth/resend-verification/`)
 *  et de la demande de code (`POST /v1/auth/verify-email/request/`). */
export interface ResendVerificationInput {
  email: string;
}

/** Demande de réinitialisation de mot de passe (`POST /v1/auth/password/reset/request/`). */
export interface PasswordResetRequestInput {
  email: string;
}

/** Confirmation du reset (`POST /v1/auth/password/reset/confirm/`). */
export interface PasswordResetConfirmInput {
  email: string;
  code: string;
  new_password: string;
}

/** Changement de mot de passe connecté (`POST /v1/auth/password/change/`). */
export interface PasswordChangeInput {
  current_password: string;
  new_password: string;
}

/** Réponse `POST /v1/auth/2fa/setup/` — secret + QR à scanner. */
export interface TwoFactorSetup {
  secret: string;
  provisioning_uri: string;
  /** Data-URL PNG du QR code (généré côté serveur). */
  qr_png: string;
}

/** Confirmation de l'activation 2FA (`POST /v1/auth/2fa/confirm/`) — premier
 *  code TOTP + mot de passe (réauthentification : empêche l'activation depuis
 *  une session volée). */
export interface TwoFactorCodeInput {
  code: string;
  password: string;
}

/** Réauthentification pour désactiver la 2FA ou régénérer les codes de secours. */
export interface TwoFactorDisableInput {
  password: string;
  code?: string;
  recovery_code?: string;
}

/** Entrée de l'enregistrement de consentement (`POST /v1/me/terms-acceptance/`). */
export interface AcceptTermsInput {
  document_type: "terms" | "privacy";
  /** Optionnel : défaut = version courante côté serveur. */
  version?: string;
}

/** Réponse de l'export RGPD (`GET /v1/me/export/`). */
export type DataExport = components["schemas"]["_UserDataExportResponse"];

/** Message de contact créé (`POST /v1/feedback/contact/`). */
export type ContactMessage = components["schemas"]["ContactMessage"];
/** Entrée de la page contact — inclut `form_token` (+ `website`, honeypot à
 *  laisser vide côté clients légitimes). */
export type ContactMessageInput = components["schemas"]["ContactMessageRequest"];
/** Signalement créé (`POST /v1/feedback/reports/`). */
export type Report = components["schemas"]["Report"];
/** Entrée d'un signalement : exactement UNE cible (`game` | `company` |
 *  `video`, PK numérique) + catégorie cohérente avec la cible (cf.
 *  REPORT_CATEGORIES_BY_TARGET dans @gamestackr/utils). */
export type ReportInput = components["schemas"]["ReportRequest"];
/** Réponse de `GET /v1/feedback/form-token/`. */
export type FeedbackFormToken = components["schemas"]["FeedbackFormToken"];

/** Document légal rendu (`GET /v1/legal/{key}/`) — variables déjà substituées. */
export type LegalDoc = components["schemas"]["LegalDocument"];
export type LegalSection = components["schemas"]["LegalSection"];
/** Clés des 4 documents légaux fixes. */
export type LegalDocKey = "privacy" | "terms" | "legal_notice" | "cookies";

/**
 * Résultat d'un login. Union discriminée par `status` :
 * - `authenticated` : session établie (cookies posés / tokens stockés), `user` présent.
 * - `2fa_required` : identifiants valides mais 2FA active — AUCUNE session
 *   n'est établie. `pendingToken` doit être renvoyé à l'étape 2FA
 *   (`completeTwoFactorLogin`) avec le code TOTP ou un code de récupération.
 */
export type LoginResult =
  | { status: "authenticated"; user: User }
  | { status: "2fa_required"; pendingToken: string };

/** Entrée de la complétion d'un login 2FA (`AuthAdapter.completeTwoFactorLogin`). */
export interface TwoFactorLoginInput {
  pendingToken: string;
  /** Code TOTP à 6 chiffres OU code de récupération — l'un des deux. */
  code?: string;
  recoveryCode?: string;
}

export interface AuthAdapter {
  /** Récupère l'utilisateur courant (ou rejette si non authentifié). */
  fetchCurrentUser: () => Promise<User>;
  /**
   * Connecte l'utilisateur. Retourne une union discriminée : session établie
   * (`authenticated`) OU 2FA requise (`2fa_required` + pendingToken), auquel
   * cas AUCUNE session n'est posée tant que `completeTwoFactorLogin` n'a pas
   * réussi.
   */
  login: (input: LoginInput) => Promise<LoginResult>;
  /**
   * Complète un login en attente de 2FA : valide le code TOTP (ou de
   * récupération) contre le `pendingToken` et établit la session
   * (cookies web / tokens mobile). Retourne le `user` connecté.
   */
  completeTwoFactorLogin: (input: TwoFactorLoginInput) => Promise<User>;
  /**
   * Crée un compte (inscription publique). Ne retourne PAS l'utilisateur :
   * pour l'anti-énumération, le backend répond une 200 générique IDENTIQUE que
   * l'e-mail soit déjà inscrit ou non (pas d'objet user distinctif). N'établit
   * pas la session : le compte est inactif tant que l'e-mail n'est pas vérifié
   * par code (cf. `useVerifyEmailCode`).
   */
  register: (input: RegisterInput) => Promise<void>;
  /** Déconnecte l'utilisateur (clear cookies / tokens). */
  logout: () => Promise<void>;
  /**
   * Supprime le compte courant (RGPD art. 17) PUIS purge la session locale.
   * La purge est spécifique à la plateforme : mobile efface le SecureStore ;
   * web n'a rien à faire (la réponse du DELETE efface déjà les cookies httpOnly).
   */
  deleteAccount: (input: DeleteAccountInput) => Promise<void>;
  /**
   * Hook optionnel qui retourne `false` quand `useMe` doit être désactivé
   * (mobile : tant que `status !== "authenticated"`). Web n'en a pas besoin :
   * les cookies sont envoyés automatiquement et un 401 est silencieux.
   */
  useIsAuthEnabled?: () => boolean;
}

import { index, layout, type RouteConfig, route } from "@react-router/dev/routes";

/**
 * Configuration des routes (framework mode) — équivalent de l'ancien
 * `router.tsx` (createBrowserRouter). Les chemins de fichiers sont relatifs à
 * `appDirectory` ("src"). Référencer les modules par chemin (au lieu de
 * `lazy: () => import()`) permet au plugin Vite d'analyser statiquement leurs
 * exports `loader`/`meta`/`links` → indispensable pour le prerender + le head
 * au build.
 *
 * STRUCTURE :
 *   - login / register / verifier-email / mot-de-passe-oublie : hors layout app
 *     (entrée auth nue).
 *   - layout `_layout` : shell app (Header/Footer/Toaster) pour tout le reste.
 *   - layout `_protected` : routes auth-only (redirect /login si non connecté).
 */
export default [
  route("login", "routes/login.tsx"),
  route("register", "routes/register.tsx"),
  route("verifier-email", "routes/verifier-email.tsx"),
  route("mot-de-passe-oublie", "routes/mot-de-passe-oublie.tsx"),

  layout("routes/_layout.tsx", [
    index("routes/home.tsx"),
    route("browse", "routes/browse.tsx"),
    route("games/:slug", "routes/games.$slug.tsx"),
    route("creators/:slug", "routes/creators.$slug.tsx"),

    // Favoris (« Ma file ») — PUBLIQUE (les favoris anonymes vivent en
    // localStorage), donc hors `_protected`. `noindex` côté meta.
    route("favorites", "routes/favorites.tsx"),

    // Index taxonomies (pages-mères qui listent toutes les entrées).
    route("genres", "routes/genres.tsx"),
    route("franchises", "routes/franchises.tsx"),
    route("tags", "routes/tags.tsx"),
    route("studios", "routes/studios.tsx"),
    route("platforms", "routes/platforms.tsx"),
    route("age-ratings", "routes/age-ratings.tsx"),

    // Hubs taxonomies (1 page indexable par slug).
    route("genres/:slug", "routes/genres.$slug.tsx"),
    route("franchises/:slug", "routes/franchises.$slug.tsx"),
    route("tags/:slug", "routes/tags.$slug.tsx"),
    route("studios/:slug", "routes/studios.$slug.tsx"),
    route("platforms/:slug", "routes/platforms.$slug.tsx"),
    route("age-ratings/:slug", "routes/age-ratings.$slug.tsx"),

    route("playlists/:id/videos/:youtubeId", "routes/playlists.$id.videos.$youtubeId.tsx"),

    // Contact — publique + indexable (formulaire ouvert aux anonymes).
    route("contact", "routes/contact.tsx"),

    // Pages légales (RGPD / LCEN) — publiques + indexables.
    route("confidentialite", "routes/confidentialite.tsx"),
    route("mentions-legales", "routes/mentions-legales.tsx"),
    route("cgu", "routes/cgu.tsx"),
    route("cookies", "routes/cookies.tsx"),

    // Routes auth-only.
    layout("routes/_protected.tsx", [
      route("profile", "routes/profile.tsx"),
      route("profile/history", "routes/profile.history.tsx"),
      route("profile/settings", "routes/profile.settings.tsx"),
    ]),

    route("*", "routes/not-found.tsx"),
  ]),
] satisfies RouteConfig;

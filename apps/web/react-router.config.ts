import type { Config } from "@react-router/dev/config";

/**
 * Config React Router framework mode (ex-Remix), mode SPA + prerender.
 *
 * WHY : la web app reste servie en fichiers statiques (o2switch/Passenger, pas
 *   de serveur Node en prod). `ssr: false` désactive le rendu serveur runtime,
 *   mais le build PRÉREND en HTML statique les routes publiques converties
 *   (loader + `meta` export) → head + JSON-LD + contenu visibles des crawlers
 *   IA / Google (1ère vague) / scrapers sociaux qui n'exécutent pas le JS.
 * - `appDirectory: "src"` : on garde l'arborescence existante.
 * - SPA fallback écrit dans build/client/__spa-fallback.html (pour les routes
 *   non prérendues, hydratées côté client).
 */

// API jointe AU BUILD pour énumérer les routes + exécuter les loaders. En
// local : VITE_API_URL=http://localhost:8000. En deploy : injecté par
// deploy-web.sh (API prod).
const API = process.env.VITE_API_URL || "http://localhost:8000";

// Préfixes des types de routes CONVERTIS (loader + meta au build). On ne
// prérend QUE ceux-ci : les autres routes restent en SPA (rendu client) tant
// qu'elles ne sont pas converties — pas de régression, pas de coquille vide.
const PRERENDER_PREFIXES = [
  "/games/",
  "/creators/",
  "/studios/",
  "/genres/",
  "/franchises/",
  "/tags/",
  "/platforms/",
  "/age-ratings/",
];
// Routes à chemin exact converties (meta + loader au build).
const STATIC_PRERENDER = ["/", "/browse", "/genres", "/tags"];

export default {
  appDirectory: "src",
  ssr: false,
  async prerender() {
    try {
      const res = await fetch(`${API}/sitemap.xml`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const xml = await res.text();
      const paths = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)]
        .map((m) => {
          try {
            return new URL(m[1]).pathname;
          } catch {
            return null;
          }
        })
        .filter((p): p is string => !!p && PRERENDER_PREFIXES.some((pre) => p.startsWith(pre)));
      return [...STATIC_PRERENDER, ...paths];
    } catch (e) {
      console.warn(
        `[prerender] sitemap injoignable sur ${API} → fallback routes statiques uniquement (${e}).`,
      );
      return STATIC_PRERENDER;
    }
  },
} satisfies Config;

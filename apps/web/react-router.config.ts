import type { Config } from "@react-router/dev/config";

/**
 * Config React Router framework mode (ex-Remix), en mode SPA + prerender.
 *
 * WHY : la web app reste un SPA client-rendered hébergé en fichiers statiques
 *   (o2switch/Passenger, pas de serveur Node en prod). `ssr: false` désactive
 *   le rendu serveur runtime, mais le build PEUT prérendre des routes en HTML
 *   statique (cf. `prerender` — branché au lot suivant) pour que les crawlers
 *   IA + Google (1ère vague) + scrapers sociaux voient du vrai HTML.
 * - `appDirectory: "src"` : on garde l'arborescence existante (src/), pas de
 *   migration vers app/.
 * - `ssr: false` : pas de bundle serveur de runtime ; la sortie reste des
 *   fichiers statiques (build/client/). Le SPA fallback est écrit dans
 *   build/client/__spa-fallback.html (présence de "/" dans prerender).
 */
export default {
  appDirectory: "src",
  ssr: false,
} satisfies Config;

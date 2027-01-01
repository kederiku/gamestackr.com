import type { Config } from "@react-router/dev/config";

/**
 * Config React Router framework mode — SSR à la demande.
 *
 * WHY : la web app est rendue CÔTÉ SERVEUR à chaque requête (app Node sur
 *   o2switch/Passenger). Chaque page (fiche jeu, hub, etc.) renvoie du HTML réel
 *   (head + JSON-LD + contenu) au 1er octet, lisible des crawlers IA / Google /
 *   scrapers sociaux sans exécuter le JS — tout en restant TOUJOURS frais
 *   (nouveau contenu visible immédiatement, pas de rebuild). Les `loader`
 *   tournent par requête côté serveur ; le cache serveur (`src/ssr/publicFetch.ts`)
 *   + les en-têtes `Cache-Control` (export `headers` des routes) donnent le
 *   comportement « ISR » (sert le cache, régénère quand périmé) et bornent la
 *   charge sur l'API.
 * - `appDirectory: "src"` : arborescence existante.
 * - `ssr: true` : bundle serveur (`build/server`) + client (`build/client`).
 */
export default {
  appDirectory: "src",
  buildDirectory: process.env.GAMESTACKR_SSR_CHECK === "1" ? "dist/ssr-check" : "build",
  ssr: true,
} satisfies Config;

import { Outlet, useLocation } from "react-router";
import { BackToTop } from "@/components/BackToTop";
import { CookieBanner } from "@/components/CookieBanner";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { RouteError } from "@/components/RouteError";
import { SessionExpiredWatcher } from "@/components/SessionExpiredWatcher";
import { useMigrateLocalFavoritesOnLogin } from "@/favorites/useMigrateLocalFavoritesOnLogin";
import { publicCacheHeaders } from "@/lib/routeHeaders";
import { useMigrateLocalWatchOnLogin } from "@/watch/useMigrateLocalWatchOnLogin";

/**
 * Cache-Control public par défaut pour TOUT le shell app (routes indexables) —
 * hérité par les enfants ; les routes perso (`_protected`) et la 404 surchargent
 * en privé. Les fiches le réexportent pour les erreurs des requêtes .data.
 */
export const headers = publicCacheHeaders;

/**
 * Layout racine de l'app — chrome global appliqué à toutes les routes (sauf /login).
 *
 * WHY : héberge le Header + Footer + BackToTop sticky et la
 *   navigation globale. Permet aussi le fade-in CSS pur
 *   sur chaque navigation (pas Framer Motion — Framer casse le glassmorphism
 *   des sticky bars internes via stacking/backdrop-root).
 * STRUCTURE :
 *   - Header (sticky top)
 *   - <main> avec <Outlet> wrappé dans un div keyé par pathname (fade-in)
 *   - Footer
 *   - BackToTop (sticky fab)
 * DEPS : aucune query — pur shell. Les routes consomment leurs propres data.
 */
export default function AppLayout() {
  const location = useLocation();
  // Migration localStorage → backend lors d'un (re)login. No-op si non
  // connecté ou si le storage est déjà vide. Tourne 1x par session.
  useMigrateLocalWatchOnLogin();
  useMigrateLocalFavoritesOnLogin();
  return (
    <div className="flex min-h-screen flex-col bg-bg">
      <Header />
      <main className="flex-1">
        {/* Fade-in léger sur chaque page (clé = pathname → remount à la
         * navigation). Animation CSS pure (pas framer-motion) — sinon
         * `will-change`/opacity créent un stacking/backdrop-root qui
         * isole les sticky bars internes (GameSectionNav, …) du blur
         * global → glassmorphism cassé sur les bars internes. */}
        <div key={location.pathname} className="page-fade-in">
          <Outlet />
        </div>
      </main>
      <Footer />
      <BackToTop />
      <CookieBanner />
      {/* Écoute le signal d'expiration de session émis par apiFetch (toast +
       *  invalidation useMe). Rend null — purement comportemental. */}
      <SessionExpiredWatcher />
    </div>
  );
}

/**
 * ErrorBoundary du shell app — capture les erreurs des ~27 routes enfants (throw
 * de render, chunk error, Response 404/401 d'un loader) AU NIVEAU DU LAYOUT et
 * rend l'écran d'erreur EN PRÉSERVANT le chrome (Header + Footer). Sans elle,
 * l'erreur remonte à l'ErrorBoundary racine (root.tsx) qui remplace tout le
 * sous-arbre → page nue, sans navigation ni maillage interne.
 *
 * En framework mode, une route rend son Component OU son ErrorBoundary (jamais
 * les deux) : `AppLayout` (qui porte Header/Footer) n'est donc PAS monté quand
 * cette boundary rend → on re-pose explicitement le chrome autour de
 * `RouteError`. On évite les hooks de migration pendant le rendu d'erreur.
 */
export function ErrorBoundary() {
  return (
    <div className="flex min-h-screen flex-col bg-bg">
      <Header />
      <main className="flex-1">
        <RouteError />
      </main>
      <Footer />
    </div>
  );
}

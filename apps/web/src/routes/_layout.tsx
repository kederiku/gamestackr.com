import { Outlet, ScrollRestoration, useLocation } from "react-router";
import { Toaster } from "sonner";
import { BackToTop } from "@/components/BackToTop";
import { CookieBanner } from "@/components/CookieBanner";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { RouteError } from "@/components/RouteError";
import { SessionExpiredWatcher } from "@/components/SessionExpiredWatcher";
import { publicCacheHeaders } from "@/lib/routeHeaders";
import { useMigrateLocalFavoritesOnLogin } from "@/lib/useMigrateLocalFavoritesOnLogin";
import { useMigrateLocalWatchOnLogin } from "@/lib/useMigrateLocalWatchOnLogin";

/**
 * Cache-Control public par défaut pour TOUT le shell app (routes indexables) —
 * hérité par les enfants ; les routes perso (`_protected`) et la 404 surchargent
 * en privé. Posé sur le layout pour éviter ~20 exports `headers` redondants.
 */
export const headers = publicCacheHeaders;

/**
 * Layout racine de l'app — chrome global appliqué à toutes les routes (sauf /login).
 *
 * WHY : héberge le Header + Footer + Toaster + BackToTop sticky et la
 *   restauration de scroll React Router. Permet aussi le fade-in CSS pur
 *   sur chaque navigation (pas Framer Motion — Framer casse le glassmorphism
 *   des sticky bars internes via stacking/backdrop-root).
 * STRUCTURE :
 *   - ScrollRestoration (scroll-to-top forward, restore back/forward)
 *   - Header (sticky top)
 *   - <main> avec <Outlet> wrappé dans un div keyé par pathname (fade-in)
 *   - Footer
 *   - BackToTop (sticky fab)
 *   - Toaster sonner (bottom-right, theme dark)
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
      {/* Scroll-to-top sur nav forward + restauration sur back/forward.
       *  Sans ça, naviguer depuis la home scrollée vers /games/:slug
       *  laisse l'utilisateur au milieu de la page détail.
       *
       *  IMPORTANT : tout `setSearchParams` / `navigate` / `<Link>` qui
       *  modifie l'URL SANS être une vraie nav vers une nouvelle page
       *  doit passer `preventScrollReset: true` (filtres browse, tabs
       *  in-page, scroll-spy `?tab=`, etc.) — sinon ScrollRestoration
       *  remet le scroll à zéro à chaque keystroke / clic filtre. */}
      <ScrollRestoration />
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
      <Toaster
        position="bottom-right"
        theme="dark"
        toastOptions={{
          style: {
            background: "var(--color-bg-elevated)",
            border: "1px solid var(--color-bg-divider)",
            color: "var(--color-text)",
          },
        }}
      />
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
 * `RouteError`. Volontairement minimal et défensif (pas de hooks de migration ni
 * de Toaster) pour éviter tout second throw pendant le rendu d'erreur (cf. la
 * recommandation React Router : « be very defensive in your ErrorBoundary »).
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

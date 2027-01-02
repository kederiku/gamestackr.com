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

function SiteFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-bg">
      <a
        href="#contenu"
        className="action-primary fixed top-3 left-3 z-[70] -translate-y-[150%] focus:translate-y-0"
      >
        Aller au contenu
      </a>
      <Header />
      <main id="contenu" tabIndex={-1} className="min-w-0 flex-1">
        {children}
      </main>
      <Footer />
    </div>
  );
}

export default function AppLayout() {
  const location = useLocation();
  useMigrateLocalWatchOnLogin();
  useMigrateLocalFavoritesOnLogin();
  return (
    <SiteFrame>
      <div key={location.pathname}>
        <Outlet />
      </div>
      <BackToTop />
      <CookieBanner />
      <SessionExpiredWatcher />
    </SiteFrame>
  );
}

export function ErrorBoundary() {
  return (
    <SiteFrame>
      <RouteError />
    </SiteFrame>
  );
}

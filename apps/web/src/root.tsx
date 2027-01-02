// Polices auto-hébergées (RGPD : aucune requête vers Google Fonts) + styles
// globaux. Importés dans le module racine du framework → émis via <Links/>
// dans le document (remplace les imports de l'ancien main.tsx).
import "@fontsource/barlow-condensed/latin-700.css";
import "@fontsource/barlow-condensed/latin-800.css";
import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import "./styles/globals.css";

import displayFont from "@fontsource/barlow-condensed/files/barlow-condensed-latin-800-normal.woff2?url";
import textFont from "@fontsource-variable/geist/files/geist-latin-wght-normal.woff2?url";
import { retryPolicy } from "@gamestackr/api-client";
import { STALE_TIMES } from "@gamestackr/constants";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { Links, Meta, Outlet, Scripts, ScrollRestoration, useLocation } from "react-router";
import { Toaster } from "sonner";
import { RouteError, routeErrorContent } from "@/components/RouteError";
import { pageMeta } from "@/lib/routeMeta";

/**
 * `meta` racine — defaults appliqués aux routes SANS `meta` export propre
 * (title "Gamestackr" + description + image OG par défaut + Twitter). Chaque
 * route publique fournit son propre `meta` (via `pageMeta`) qui REMPLACE ceci.
 */
export function meta({ error }: { error?: unknown }) {
  if (error) return pageMeta(routeErrorContent(error));
  return pageMeta({
    description:
      "Gamestackr — catalogue de jeux et Let's play. Découvre les sorties récentes, explore par genre/franchise, accède aux playlists des creators.",
  });
}

/**
 * Document HTML racine (remplace l'ancien index.html).
 *
 * WHY : en framework mode, le shell du document est rendu par ce composant
 *   `Layout` (et non plus un index.html statique). `<Meta/>` / `<Links/>`
 *   injectent les balises issues des exports `meta`/`links` des routes
 *   (rendus AU BUILD pour les routes prérendues → visibles sans JS). Les
 *   balises ci-dessous sont les DEFAULTS, surchargées par route.
 */
export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" data-theme="dark">
      <head>
        <meta charSet="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        {/* Révéler les styles et les deux polices du premier écran avant le JSON-LD. */}
        <Links />
        <link rel="preload" href={textFont} as="font" type="font/woff2" crossOrigin="" />
        <link rel="preload" href={displayFont} as="font" type="font/woff2" crossOrigin="" />
        <meta name="theme-color" content="#0c0f14" />

        {/* Resource hints : connexion API (prod, cross-origin credentialé) +
            DNS du CDN de vignettes YouTube. Sans effet en dev (proxy same-origin). */}
        <link rel="preconnect" href="https://api.gamestackr.com" crossOrigin="" />
        <link rel="dns-prefetch" href="https://i.ytimg.com" />

        {/* Invariants du document (non route-variants). Le head route-variant
            (title, description, canonical, OG/Twitter, JSON-LD) provient des
            exports `meta` des routes, rendus via <Meta/> AU BUILD (prerender)
            → visibles des crawlers non-JS. */}
        <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
        <link rel="apple-touch-icon" href="/favicon.svg" />
        <link rel="mask-icon" href="/favicon.svg" color="#d3fa54" />

        <meta property="og:site_name" content="Gamestackr" />
        <meta property="og:locale" content="fr_FR" />

        <Meta />
      </head>
      <body>
        {children}
        {/* Une seule restauration par navigation. Pour les filtres et onglets,
            utiliser preventScrollReset afin de conserver la position. */}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

/**
 * Composant racine — fournit les providers globaux autour de l'`<Outlet/>`.
 *
 * STRUCTURE : `QueryClient` instancié via `useState` → une instance stable par
 *   client (et une instance NEUVE par rendu au prerender côté build, ce qui
 *   évite tout partage de cache entre pages prérendues).
 */
export default function Root() {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          // `retryPolicy` partagée (api-client) : pas de retry sur les 4xx
          // (déterministes — l'ancien `retry: 1` re-tentait même les 404),
          // 2 tentatives max sur erreurs réseau / 5xx. Alignée avec le mobile.
          queries: { retry: retryPolicy, staleTime: STALE_TIMES.user, refetchOnWindowFocus: false },
          // Une action explicite doit échouer immédiatement hors ligne. La relancer
          // à la reconnexion pourrait envoyer un formulaire déjà abandonné.
          mutations: { networkMode: "always", retry: false },
        },
      }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <Outlet />
      <RouteFocus />
      {/* Les pages d’authentification sont hors du layout avec en-tête et pied de page. */}
      <Toaster
        position="bottom-right"
        theme="dark"
        closeButton
        containerAriaLabel="Notifications"
        mobileOffset={{ bottom: "calc(1.5rem + env(safe-area-inset-bottom))" }}
        toastOptions={{
          closeButtonAriaLabel: "Fermer la notification",
          style: {
            borderRadius: "var(--radius-button)",
            fontFamily: "var(--font-sans)",
            background: "var(--color-bg-elevated)",
            border: "1px solid var(--color-bg-divider)",
            color: "var(--color-text)",
          },
        }}
      />
    </QueryClientProvider>
  );
}

/**
 * Fallback d'hydratation (ssr:false) : rendu dans le HTML statique du SPA
 * fallback pendant que le JS hydrate les routes NON prérendues. `null` =
 * écran vide bref (les routes prérendues, elles, ont déjà leur HTML).
 */
export function HydrateFallback() {
  return null;
}

/** ErrorBoundary racine — réutilise l'écran d'erreur existant (useRouteError). */
export function ErrorBoundary() {
  return (
    <main>
      <RouteError />
    </main>
  );
}

/** Annoncer la nouvelle page sans défaire la restauration du défilement.
 * Laisser les ancres, les filtres et les champs autofocus gérer leur cible. */
function RouteFocus() {
  const { pathname, hash } = useLocation();
  const previous = useRef(pathname);
  useEffect(() => {
    const changed = pathname !== previous.current;
    previous.current = pathname;
    if (!changed || hash) return;
    const main = document.getElementById("contenu");
    if (main && !main.contains(document.activeElement)) {
      main.focus({ preventScroll: true });
    }
  }, [pathname, hash]);
  return null;
}

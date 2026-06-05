// Polices auto-hébergées (RGPD : aucune requête vers Google Fonts) + styles
// globaux. Importés dans le module racine du framework → émis via <Links/>
// dans le document (remplace les imports de l'ancien main.tsx).
import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import "./styles/globals.css";

import { STALE_TIMES } from "@gamestackr/constants";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { Links, Meta, Outlet, Scripts, ScrollRestoration } from "react-router";
import { RouteError } from "@/components/RouteError";

const OG_DEFAULT = "https://gamestackr.com/og-default.png";
const OG_ALT = "Gamestackr — catalogue de jeux et Let's play";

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
        <meta name="theme-color" content="#0a0a0a" />

        {/* Resource hints : connexion API (prod, cross-origin credentialé) +
            DNS du CDN de vignettes YouTube. Sans effet en dev (proxy same-origin). */}
        <link rel="preconnect" href="https://api.gamestackr.com" crossOrigin="" />
        <link rel="dns-prefetch" href="https://i.ytimg.com" />

        {/* Defaults SEO/OG — surchargés par route via `meta`/`useDocumentMeta`. */}
        <title>Gamestackr</title>
        <meta
          name="description"
          content="Gamestackr — catalogue de jeux et Let's play. Découvre les sorties récentes, explore par genre/franchise, accède aux playlists des creators."
        />

        <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
        <link rel="apple-touch-icon" href="/favicon.svg" />
        <link rel="mask-icon" href="/favicon.svg" color="#7c3aed" />

        <meta property="og:site_name" content="Gamestackr" />
        <meta property="og:type" content="website" />
        <meta property="og:locale" content="fr_FR" />
        <meta property="og:image" content={OG_DEFAULT} />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta property="og:image:alt" content={OG_ALT} />

        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:image" content={OG_DEFAULT} />
        <meta name="twitter:image:alt" content={OG_ALT} />

        <Meta />
        <Links />
      </head>
      <body>
        {children}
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
          queries: { retry: 1, staleTime: STALE_TIMES.user, refetchOnWindowFocus: false },
        },
      }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <Outlet />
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
  return <RouteError />;
}

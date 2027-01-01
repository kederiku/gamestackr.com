/**
 * Home SSR (#5) — `prefetchHome` hydrate le hero featured.
 *
 * WHY : la home servait un skeleton sans contenu ni lien interne aux crawlers.
 *   Le loader prefetch les jeux récents (source du hero) + le détail du 1ᵉʳ jeu
 *   → le hero (titre + CTAs internes) est dans le HTML SSR. Ce test verrouille
 *   l'alignement de la clé React Query entre le loader (`prefetchHome`) et le hook
 *   (`useGamesInfinite({ ordering: "-created_at" })`) : on prefetch, on CASSE le
 *   refetch côté client (500), puis on rend `<HomeHero>` avec l'état hydraté — si
 *   la clé du loader divergeait de celle du hook, le hero n'aurait aucune donnée
 *   en cache et afficherait son skeleton (pas de heading) au lieu du jeu.
 */

import { HydrationBoundary } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { describe, expect, it } from "vitest";
import { HomeHero } from "@/components/home/HomeHero";
import { prefetchHome } from "@/lib/routeData";
import { server } from "../msw/server";
import { withQueryClientAndRouter } from "../utils";

const recentGames = [
  {
    id: 1,
    name: "Hollow Knight",
    slug: "hollow-knight",
    description: "Metroidvania",
    category: "MAIN_GAME",
    first_release_year: 2017,
    assets: [{ id: 1, type: "HERO", image: "https://example.com/hk-hero.jpg", alt_text: null }],
  },
  {
    id: 2,
    name: "Celeste",
    slug: "celeste",
    description: "Plateformer",
    category: "MAIN_GAME",
    first_release_year: 2018,
    assets: [
      { id: 2, type: "HERO", image: "https://example.com/celeste-hero.jpg", alt_text: null },
    ],
  },
];

const recentPage = http.get("*/v1/games/", () =>
  HttpResponse.json({
    count: recentGames.length,
    next: null,
    previous: null,
    results: recentGames,
  }),
);

describe("Home SSR — prefetchHome hydrate le hero (clé loader ↔ hook)", () => {
  it("le hero rend depuis le cache hydraté par le loader, refetch client cassé", async () => {
    // 1. Le loader prefetch via l'API (1ʳᵉ page + détail du 1ᵉʳ jeu).
    server.use(
      recentPage,
      http.get("*/v1/games/hollow-knight/", () =>
        HttpResponse.json({
          ...recentGames[0],
          description: "Description de la fiche du jeu",
          companies: [],
          age_ratings: [],
          franchises: [],
        }),
      ),
    );
    const { dehydratedState } = await prefetchHome();

    // 2. On bloque la liste et la fiche côté client. Seule la donnée hydratée par
    //    le loader peut alimenter le hero désormais.
    server.use(
      http.get("*/v1/games/", () => HttpResponse.json({ detail: "boom" }, { status: 500 })),
      http.get("*/v1/games/hollow-knight/", () => new HttpResponse(null, { status: 500 })),
    );

    // 3. Rendu du hero avec l'état hydraté → il lit le cache (clé alignée).
    render(
      withQueryClientAndRouter(
        <HydrationBoundary state={dehydratedState}>
          <HomeHero />
        </HydrationBoundary>,
      ),
    );

    expect(
      await screen.findByRole("heading", { name: /hollow knight/i, level: 1 }),
    ).toBeInTheDocument();
    expect(screen.getByText("Description de la fiche du jeu")).toBeInTheDocument();
    // Maillage interne SSR : le CTA pointe vers la fiche du jeu hydraté.
    const links = screen.getAllByRole("link");
    expect(links.some((l) => l.getAttribute("href")?.includes("/games/hollow-knight"))).toBe(true);
  });

  it("conserve la liste hydratée quand la fiche est indisponible", async () => {
    server.use(
      recentPage,
      http.get("*/v1/games/hollow-knight/", () => new HttpResponse(null, { status: 503 })),
    );
    const { dehydratedState } = await prefetchHome();
    expect(dehydratedState.queries).toHaveLength(1);
    server.use(http.get("*/v1/games/", () => new HttpResponse(null, { status: 500 })));
    render(
      withQueryClientAndRouter(
        <HydrationBoundary state={dehydratedState}>
          <HomeHero />
        </HydrationBoundary>,
      ),
    );
    expect(screen.getByRole("heading", { name: /hollow knight/i, level: 1 })).toBeInTheDocument();
  });
});

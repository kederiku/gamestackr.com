/**
 * Tests d'intégration des routes — chaque route mount = couverture de
 * l'arbre de composants qu'elle utilise. Pattern `renderRoute` + waitFor
 * sur du contenu key. Assertions minimales : on teste le câblage data →
 * rendu, pas le détail des composants (couvert ailleurs).
 *
 * Couvre les routes qui étaient à 0% de coverage avant Phase 5 :
 * home, _layout, not-found, profile, age-ratings (index + slug),
 * platforms (index + slug), franchises.$slug, tags.$slug,
 * creators.$slug, studios.$slug, playlists.$id.videos.$youtubeId.
 *
 * Gap 32 : comportement du garde d'auth ProtectedRoute quand l'utilisateur
 *   n'est PAS connecté — redirect vers /login?next=<destination encodée>.
 * Gap 44 : renforcement des assertions trop faibles dans les tests existants
 *   (home querySelector("div") + spinner sans vérification de l'issue du 401).
 */

import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { describe, expect, it } from "vitest";
import AgeRatingsIndexRoute from "@/routes/age-ratings";
import AgeRatingHubRoute from "@/routes/age-ratings.$slug";
import CreatorRoute from "@/routes/creators.$slug";
import FranchisesIndexRoute from "@/routes/franchises";
import FranchiseHubRoute from "@/routes/franchises.$slug";
import GenreHubRoute from "@/routes/genres.$slug";
import HomeRoute, { meta as homeMeta } from "@/routes/home";
import NotFoundRoute from "@/routes/not-found";
import PlatformsIndexRoute from "@/routes/platforms";
import PlatformHubRoute from "@/routes/platforms.$slug";
import VideoPlayerRoute from "@/routes/playlists.$id.videos.$youtubeId";
import ProfileRoute from "@/routes/profile";
import StudioHubRoute from "@/routes/studios.$slug";
import TagsIndexRoute from "@/routes/tags";
import TagHubRoute from "@/routes/tags.$slug";
import { server } from "../msw/server";
import { renderRoute } from "../utils";

describe("Route home", () => {
  it("rend la page d'accueil (montage + meta titre)", async () => {
    renderRoute([{ path: "/", Component: HomeRoute }]);
    // Le titre vient désormais du `meta` export (rendu par le framework via
    // <Meta/>), plus d'un effet client → on le valide sur la fonction `meta`,
    // et on vérifie que la route se monte (hero carousel) sans crash.
    const titleDesc = homeMeta().find((d) => "title" in d) as { title?: string } | undefined;
    expect(titleDesc?.title).toMatch(/Accueil/);
    // Gap 44 : assertion réelle — le hero carousel est rendu une fois les jeux
    // chargés (MSW retourne des jeux → HomeHero passe du skeleton au carousel).
    await waitFor(() =>
      expect(screen.getByRole("region", { name: /jeux à découvrir/i })).toBeInTheDocument(),
    );
  });
});

describe("Route not-found", () => {
  it("rend EmptyState 'Page introuvable'", () => {
    renderRoute([{ path: "/anything", Component: NotFoundRoute }], {
      initialEntries: ["/anything"],
    });
    expect(screen.getByText("Page introuvable")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /accueil/i })).toHaveAttribute("href", "/");
  });
});

describe("Route profile (auth)", () => {
  it("affiche les infos du user connecté", async () => {
    renderRoute([{ path: "/profile", Component: ProfileRoute }], {
      initialEntries: ["/profile"],
    });
    await waitFor(() => {
      expect(screen.getByRole("heading", { name: /admin/i })).toBeInTheDocument();
    });
    expect(screen.getByRole("button", { name: /se déconnecter/i })).toBeInTheDocument();
  });
});

describe("Routes index taxonomies", () => {
  it("franchises — rend l'index", async () => {
    renderRoute([{ path: "/franchises", Component: FranchisesIndexRoute }], {
      initialEntries: ["/franchises"],
    });
    // `level: 1` requis : depuis la refonte de la page (hero + top + A-Z),
    // plusieurs headings matchent /franchises/i (h1 "Franchises" + h2
    // "Toutes les franchises"). On cible le h1 pour ne pas confondre.
    await waitFor(() =>
      expect(screen.getByRole("heading", { level: 1, name: /franchises/i })).toBeInTheDocument(),
    );
  });

  it("tags — rend l'index", async () => {
    renderRoute([{ path: "/tags", Component: TagsIndexRoute }], { initialEntries: ["/tags"] });
    await waitFor(() => expect(screen.getByRole("heading", { name: /tags/i })).toBeInTheDocument());
  });

  it("platforms — groupage par constructeur", async () => {
    renderRoute([{ path: "/platforms", Component: PlatformsIndexRoute }], {
      initialEntries: ["/platforms"],
    });
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: /plateformes/i, level: 1 })).toBeInTheDocument(),
    );
  });

  it("age-ratings — groupage par organisme", async () => {
    renderRoute([{ path: "/age-ratings", Component: AgeRatingsIndexRoute }], {
      initialEntries: ["/age-ratings"],
    });
    await waitFor(() =>
      expect(
        screen.getByRole("heading", { name: /classifications/i, level: 1 }),
      ).toBeInTheDocument(),
    );
  });
});

describe("Routes hubs taxonomies", () => {
  it("genres/:slug — rend la fiche genre", async () => {
    renderRoute([{ path: "/genres/:slug", Component: GenreHubRoute }], {
      initialEntries: ["/genres/metroidvania"],
    });
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: /metroidvania/i })).toBeInTheDocument(),
    );
  });

  it("franchises/:slug — rend la fiche franchise", async () => {
    renderRoute([{ path: "/franchises/:slug", Component: FranchiseHubRoute }], {
      initialEntries: ["/franchises/hollow-knight"],
    });
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: /hollow knight/i })).toBeInTheDocument(),
    );
  });

  it("tags/:slug — rend la fiche tag", async () => {
    renderRoute([{ path: "/tags/:slug", Component: TagHubRoute }], {
      initialEntries: ["/tags/indie"],
    });
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: /indie/i })).toBeInTheDocument(),
    );
  });

  it("platforms/:slug — rend la fiche plateforme", async () => {
    renderRoute([{ path: "/platforms/:slug", Component: PlatformHubRoute }], {
      initialEntries: ["/platforms/playstation-5"],
    });
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: /playstation 5/i })).toBeInTheDocument(),
    );
  });

  it("age-ratings/:slug — rend la fiche rating", async () => {
    renderRoute([{ path: "/age-ratings/:slug", Component: AgeRatingHubRoute }], {
      initialEntries: ["/age-ratings/pegi-18"],
    });
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: /pegi 18/i })).toBeInTheDocument(),
    );
  });
});

describe("Route creators.$slug", () => {
  it("rend la fiche créateur avec hero", async () => {
    renderRoute([{ path: "/creators/:slug", Component: CreatorRoute }], {
      initialEntries: ["/creators/squeezie"],
    });
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: /squeezie/i, level: 1 })).toBeInTheDocument(),
    );
  });

  it("rend EmptyState quand le slug n'existe pas", async () => {
    renderRoute([{ path: "/creators/:slug", Component: CreatorRoute }], {
      initialEntries: ["/creators/inexistant"],
    });
    await waitFor(() => expect(screen.getByText(/créateur introuvable/i)).toBeInTheDocument());
  });
});

describe("Route studios.$slug", () => {
  it("rend la fiche studio avec hero + stats", async () => {
    renderRoute([{ path: "/studios/:slug", Component: StudioHubRoute }], {
      initialEntries: ["/studios/team-cherry"],
    });
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: /team cherry/i, level: 1 })).toBeInTheDocument(),
    );
  });

  it("rend EmptyState quand le studio n'existe pas", async () => {
    renderRoute([{ path: "/studios/:slug", Component: StudioHubRoute }], {
      initialEntries: ["/studios/inexistant"],
    });
    await waitFor(() => expect(screen.getByText(/studio introuvable/i)).toBeInTheDocument());
  });
});

describe("Route playlists.$id.videos.$youtubeId (player vidéo)", () => {
  it("rend le player avec la vidéo + sidebar", async () => {
    renderRoute(
      [
        {
          path: "/playlists/:id/videos/:youtubeId",
          Component: VideoPlayerRoute,
        },
      ],
      { initialEntries: ["/playlists/1/videos/abc123"] },
    );
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: /hollow knight #1/i })).toBeInTheDocument(),
    );
  });

  it("rend EmptyState quand la playlist n'existe pas", async () => {
    renderRoute(
      [
        {
          path: "/playlists/:id/videos/:youtubeId",
          Component: VideoPlayerRoute,
        },
      ],
      { initialEntries: ["/playlists/999/videos/abc123"] },
    );
    await waitFor(() => expect(screen.getByText(/playlist introuvable/i)).toBeInTheDocument());
  });
});

describe("AppLayout + ProtectedRoute (chrome global)", () => {
  it("mount AppLayout avec un Outlet enfant", async () => {
    const { default: AppLayout } = await import("@/routes/_layout");
    renderRoute(
      [
        {
          path: "/",
          Component: AppLayout,
          children: [{ index: true, element: <div>Page de test</div> }],
        },
      ],
      { initialEntries: ["/"] },
    );
    await waitFor(() => expect(screen.getByText("Page de test")).toBeInTheDocument());
    // Header rendu (logo "Game" / "Stackr" split en 2 spans)
    expect(screen.getAllByText("Game").length).toBeGreaterThan(0);
  });

  it("ProtectedRoute laisse passer si user connecté", async () => {
    const { default: ProtectedRoute } = await import("@/routes/_protected");
    renderRoute(
      [
        {
          path: "/p",
          Component: ProtectedRoute,
          children: [{ index: true, element: <div>Zone privée</div> }],
        },
      ],
      { initialEntries: ["/p"] },
    );
    await waitFor(() => expect(screen.getByText("Zone privée")).toBeInTheDocument());
  });

  it("ProtectedRoute affiche un spinner pendant le loading initial", async () => {
    const { default: ProtectedRoute } = await import("@/routes/_protected");
    // Délai artificiel pour observer le spinner avant la résolution.
    server.use(
      http.get("*/v1/me/", async () => {
        await new Promise((r) => setTimeout(r, 50));
        return HttpResponse.json(null, { status: 401 });
      }),
    );
    const { container } = renderRoute(
      [
        {
          path: "/p",
          Component: ProtectedRoute,
          children: [{ index: true, element: <div>Zone privée</div> }],
        },
        { path: "/login", element: <div>Page de connexion</div> },
      ],
      { initialEntries: ["/p"] },
    );
    // Le spinner role=status est rendu pendant que useMe résout.
    expect(container.querySelector('[role="status"]')).toBeTruthy();
    expect(await screen.findByText("Page de connexion")).toBeInTheDocument();
    expect(container.querySelector('[role="status"]')).toBeFalsy();
    expect(screen.queryByText("Zone privée")).not.toBeInTheDocument();
  });

  const destination = "/p?tab=settings&view=details";

  async function renderPrivatePage(status: number) {
    const { default: ProtectedRoute } = await import("@/routes/_protected");
    server.use(http.get("*/v1/me/", () => HttpResponse.json(null, { status })));
    return renderRoute(
      [
        {
          path: "/p",
          Component: ProtectedRoute,
          children: [{ index: true, element: <div>Zone privée</div> }],
        },
        { path: "/login", element: <div>Page de connexion</div> },
      ],
      { initialEntries: [destination] },
    );
  }

  it("ProtectedRoute conserve la destination dans ?next après un 401", async () => {
    const { router } = await renderPrivatePage(401);
    expect(await screen.findByText("Page de connexion")).toBeInTheDocument();
    expect(new URLSearchParams(router.state.location.search).get("next")).toBe(destination);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(screen.queryByText("Zone privée")).not.toBeInTheDocument();
  });

  it("ProtectedRoute permet de vérifier à nouveau la session sur place après un 500", async () => {
    const { router } = await renderPrivatePage(500);
    // useMe réessaie automatiquement deux fois avant de proposer la reprise.
    const retry = await screen.findByRole("button", { name: "Réessayer" }, { timeout: 5000 });
    expect(router.state.location.pathname).toBe("/p");
    expect(screen.queryByText("Page de connexion")).not.toBeInTheDocument();
    expect(screen.queryByText("Zone privée")).not.toBeInTheDocument();
    server.use(http.get("*/v1/me/", () => HttpResponse.json({ id: 1 })));
    await userEvent.click(retry);
    expect(await screen.findByText("Zone privée")).toBeVisible();
    expect(router.state.location.pathname + router.state.location.search).toBe(destination);
  });
});

describe("MSW handlers d'erreur (404)", () => {
  it("game introuvable affiche l'EmptyState dédié", async () => {
    server.use(
      http.get("*/v1/games/:slug/", () =>
        HttpResponse.json({ detail: "Not found" }, { status: 404 }),
      ),
    );
    const { default: GameDetailRoute } = await import("@/routes/games.$slug");
    renderRoute([{ path: "/games/:slug", Component: GameDetailRoute }], {
      initialEntries: ["/games/any"],
    });
    await waitFor(() => expect(screen.getByText(/jeu introuvable/i)).toBeInTheDocument());
  });
});

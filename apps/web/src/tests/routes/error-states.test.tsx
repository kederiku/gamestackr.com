import { queryKeys } from "@gamestackr/api-client";
import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { describe, expect, it } from "vitest";
import CreatorRoute from "@/routes/creators.$slug";
import GameDetailRoute from "@/routes/games.$slug";
import StudioHubRoute from "@/routes/studios.$slug";
import { server } from "../msw/server";
import { mockApiError, mockNetworkError, renderRoute } from "../utils";

describe.each([
  {
    route: { path: "/games/:slug", Component: GameDetailRoute },
    slug: "hollow-knight",
    name: "Hollow Knight",
    missing: "Jeu introuvable",
    back: "/browse",
    resource: "games",
  },
  {
    route: { path: "/creators/:slug", Component: CreatorRoute },
    slug: "squeezie",
    name: "Squeezie",
    missing: "Créateur introuvable",
    back: "/browse",
    resource: "creators",
  },
  {
    route: { path: "/studios/:slug", Component: StudioHubRoute },
    slug: "team-cherry",
    name: "Team Cherry",
    missing: "Studio introuvable",
    back: "/studios",
    resource: "companies",
  },
] as const)("Fiche $name", ({ route, slug, name, missing, back, resource }) => {
  const endpoint = `/v1/${resource}/:slug/`;
  function open() {
    return renderRoute([route], { initialEntries: [route.path.replace(":slug", slug)] });
  }

  it("annonce le chargement puis permet de réessayer après une panne serveur", async () => {
    server.use(
      http.get(`*${endpoint}`, () => new HttpResponse(null, { status: 500 }), { once: true }),
    );
    const user = userEvent.setup();
    open();
    expect(screen.getByRole("status", { name: /chargement de la fiche/i })).toBeVisible();
    expect(await screen.findByRole("alert")).toHaveTextContent(/impossible de charger/i);
    expect(screen.queryByText(missing)).toBeNull();
    await user.click(screen.getByRole("button", { name: "Réessayer" }));
    expect(await screen.findByRole("heading", { name, level: 1 })).toBeVisible();
  });

  it("une erreur réseau permet aussi de réessayer", async () => {
    mockNetworkError("get", endpoint);
    open();
    expect(await screen.findByRole("button", { name: "Réessayer" })).toBeVisible();
    expect(screen.queryByText(missing)).toBeNull();
  });

  it("propose une autre destination sur 404", async () => {
    mockApiError("get", endpoint, 404);
    open();
    expect(await screen.findByRole("heading", { name: missing })).toBeVisible();
    expect(screen.getByRole("link")).toHaveAttribute("href", back);
    expect(screen.queryByRole("button", { name: "Réessayer" })).toBeNull();
  });

  it("conserve la fiche précédente si son actualisation échoue", async () => {
    const { queryClient } = open();
    const title = await screen.findByRole("heading", { name, level: 1 });
    mockApiError("get", endpoint, 503);
    await act(async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys[resource].detail(slug) });
    });
    expect(await screen.findByRole("alert")).toHaveTextContent(/actualiser/i);
    expect(title).toBeVisible();
  });
});

describe("Browse list — error states (P1)", () => {
  it("500 sur /v1/games/ NE crash PAS la route (route monte sans erreur)", async () => {
    mockApiError("get", "/v1/games/", 500);
    const { default: BrowseRoute } = await import("@/routes/browse");
    renderRoute([{ path: "/browse", Component: BrowseRoute }], {
      initialEntries: ["/browse"],
    });
    // Le header "Catalogue" reste affiché même si la liste fail —
    // route shell tolère l'erreur, l'EmptyState gère le rendu vide.
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: /catalogue/i, level: 1 })).toBeInTheDocument(),
    );
  });
});

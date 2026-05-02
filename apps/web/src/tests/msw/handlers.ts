import { HttpResponse, http } from "msw";

const baseUser = {
  id: 1,
  username: "admin",
  email: "admin@example.com",
  is_staff: true,
};

const fakeGames = [
  {
    id: 1,
    name: "Hollow Knight",
    slug: "hollow-knight",
    description: "Metroidvania de Team Cherry.",
    genres: [{ id: 1, name: "Metroidvania", slug: "metroidvania" }],
    franchises: [{ id: 1, name: "Hollow Knight", slug: "hollow-knight" }],
    tags: [{ id: 1, name: "Indie", slug: "indie" }],
    assets: [],
    created_at: "2026-01-15T10:00:00Z",
  },
  {
    id: 2,
    name: "Celeste",
    slug: "celeste",
    description: "Plateformer de Maddy Makes Games.",
    genres: [{ id: 2, name: "Platformer", slug: "platformer" }],
    franchises: [],
    tags: [{ id: 1, name: "Indie", slug: "indie" }],
    assets: [],
    created_at: "2026-02-01T10:00:00Z",
  },
];

function paginated<T>(results: T[]) {
  return { count: results.length, next: null, previous: null, results };
}

/**
 * Handlers MSW pour les tests d'intégration.
 * Couvre les endpoints lus par les flows critiques : login, /me, /games, /genres, /franchises, /tags.
 */
export const handlers = [
  // Auth
  http.get("*/api/me/", () => HttpResponse.json(baseUser)),
  http.post("*/api/auth/web/login/", async ({ request }) => {
    const body = (await request.json()) as { username: string; password: string };
    if (body.password === "wrong") {
      return HttpResponse.json({ detail: "Identifiants invalides" }, { status: 401 });
    }
    return HttpResponse.json({ user: baseUser });
  }),
  http.post("*/api/auth/web/logout/", () => HttpResponse.json({})),
  http.post("*/api/auth/web/refresh/", () => HttpResponse.json({})),

  // Catalogs
  http.get("*/api/games/", ({ request }) => {
    const url = new URL(request.url);
    const search = url.searchParams.get("search");
    const filtered = search
      ? fakeGames.filter((g) => g.name.toLowerCase().includes(search.toLowerCase()))
      : fakeGames;
    return HttpResponse.json(paginated(filtered));
  }),
  http.get("*/api/games/:slug/", ({ params }) => {
    const game = fakeGames.find((g) => g.slug === params.slug);
    return game
      ? HttpResponse.json(game)
      : HttpResponse.json({ detail: "Not found" }, { status: 404 });
  }),
  http.get("*/api/genres/", () =>
    HttpResponse.json(
      paginated([
        { id: 1, name: "Metroidvania", slug: "metroidvania" },
        { id: 2, name: "Platformer", slug: "platformer" },
      ]),
    ),
  ),
  http.get("*/api/franchises/", () =>
    HttpResponse.json(paginated([{ id: 1, name: "Hollow Knight", slug: "hollow-knight" }])),
  ),
  http.get("*/api/tags/", () =>
    HttpResponse.json(paginated([{ id: 1, name: "Indie", slug: "indie" }])),
  ),
  http.get("*/api/playlists/", () => HttpResponse.json(paginated([]))),
];

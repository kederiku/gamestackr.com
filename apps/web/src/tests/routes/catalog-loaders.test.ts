import { queryKeys } from "@gamestackr/api-client";
import { HttpResponse, http } from "msw";
import { describe, expect, it } from "vitest";
import { loader as ratings } from "@/routes/age-ratings";
import { loader as rating } from "@/routes/age-ratings.$slug";
import { loader as franchises } from "@/routes/franchises";
import { loader as franchise } from "@/routes/franchises.$slug";
import { loader as genres } from "@/routes/genres";
import { loader as genre } from "@/routes/genres.$slug";
import { loader as platforms } from "@/routes/platforms";
import { loader as platform } from "@/routes/platforms.$slug";
import { loader as studios } from "@/routes/studios";
import { loader as tags } from "@/routes/tags";
import { loader as tag } from "@/routes/tags.$slug";
import { server } from "../msw/server";

describe("Contrat des chargements publics du catalogue", () => {
  it.each([
    [genres, "/v1/genres/?ordering=name", queryKeys.genres.all()],
    [tags, "/v1/tags/?ordering=name", queryKeys.tags.all()],
    [platforms, "/v1/platforms/?ordering=name", queryKeys.platforms.all()],
    [franchises, "/v1/franchises/?ordering=name", queryKeys.franchises.all()],
    [ratings, "/v1/age-ratings/?ordering=organization,code", queryKeys.ageRatings.all()],
    [studios, "/v1/companies/?has_games=true&ordering=name", queryKeys.companies.withGames()],
  ] as const)("charge l'index %s avec %s", async (loader, path, key) => {
    const calls: string[] = [];
    server.use(
      http.get("*/v1/*", ({ request }) => {
        const url = new URL(request.url);
        calls.push(url.pathname + url.search);
        return HttpResponse.json({ results: [{ id: 42 }], next: null });
      }),
    );
    const { items, dehydratedState } = await loader();
    expect(items).toEqual([{ id: 42 }]);
    expect(calls).toEqual([path]);
    expect(dehydratedState.queries.map((q) => q.queryKey)).toEqual([key]);
  });

  it.each([
    [genre, "genres", "genre", queryKeys.genres.detail, queryKeys.games.byGenre],
    [tag, "tags", "tag", queryKeys.tags.detail, queryKeys.games.byTag],
    [platform, "platforms", "platform", queryKeys.platforms.detail, queryKeys.games.byPlatform],
    [
      franchise,
      "franchises",
      "franchise",
      queryKeys.franchises.detail,
      (id: number) => [...queryKeys.games.byFranchise(id), { ordering: "first_release_year" }],
    ],
    [rating, "age-ratings", "age_rating", queryKeys.ageRatings.detail, queryKeys.games.byAgeRating],
  ] as const)("associe le détail %s de %s au filtre %s", async (loader, entity, param, detailKey, gamesKey) => {
    const calls: string[] = [];
    server.use(
      http.get("*/v1/*", ({ request }) => {
        const url = new URL(request.url);
        calls.push(url.pathname + url.search);
        return HttpResponse.json(
          url.pathname === "/v1/games/" ? { results: [{ id: 2 }] } : { id: 42 },
        );
      }),
    );
    const url = new URL(`https://gamestackr.com/${entity}/test`);
    const { games, dehydratedState } = await loader({
      request: new Request(url),
      unstable_url: url,
      unstable_pattern: `/${entity}/:slug`,
      params: { slug: "test" },
      context: {},
    });
    expect(games).toEqual([{ id: 2 }]);
    const ordering = param === "franchise" ? "first_release_year" : "-created_at";
    expect(calls).toEqual([`/v1/${entity}/test/`, `/v1/games/?${param}=42&ordering=${ordering}`]);
    expect(dehydratedState.queries.map((q) => q.queryKey)).toEqual([
      detailKey("test"),
      gamesKey(42),
    ]);
  });
});

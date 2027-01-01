import { HttpResponse, http } from "msw";
import {
  createRequestHandler,
  createStaticHandler,
  type LoaderFunction,
  type ServerBuild,
} from "react-router";
import { describe, expect, it } from "vitest";
import { meta } from "@/root";
import * as layout from "@/routes/_layout";
import * as game from "@/routes/games.$slug";
import { loader as genre } from "@/routes/genres.$slug";
import { loader as notFound } from "@/routes/not-found";
import { loader as video } from "@/routes/playlists.$id.videos.$youtubeId";
import { server } from "../msw/server";

// Exercer la résolution HTTP de React Router, y compris les réponses de loaders.
const handler = createStaticHandler([
  { id: "game", path: "games/:slug", loader: game.loader as LoaderFunction },
  { path: "genres/:slug", loader: genre as LoaderFunction },
  { path: "playlists/:id/videos/:youtubeId", loader: video as LoaderFunction },
  { path: "*", loader: notFound },
]);

async function status(path: string) {
  const result = await handler.query(new Request(`https://gamestackr.com${path}`));
  return result instanceof Response ? result.status : result.statusCode;
}

describe("Statuts HTTP du catalogue", () => {
  it("affiche le titre de la fiche absente", async () => {
    const result = await handler.query(new Request("https://gamestackr.com/games/disparu"));
    if (result instanceof Response) throw new Error("Redirection inattendue");
    const error = result.errors?.game;
    expect(meta({ error })).toContainEqual({ title: "Jeu introuvable — Gamestackr" });
  });

  // React Router distribue les en-têtes différemment selon que le navigateur
  // charge la page HTML ou navigue dans l'application via une requête .data.
  const respond = createRequestHandler(
    {
      ssr: true,
      future: {},
      assets: { routes: {} },
      routeDiscovery: { mode: "initial" },
      entry: {
        module: {
          default: (_req: Request, status: number, headers: Headers) =>
            new Response(null, { status, headers }),
        },
      },
      routes: {
        root: { id: "root", path: "/", module: { default: () => null } },
        layout: { id: "layout", parentId: "root", module: layout },
        game: { id: "game", parentId: "layout", path: "games/:slug", module: game },
      },
    } as unknown as ServerBuild,
    "production",
  );

  it.each([
    "",
    ".data",
  ])("réserve le cache partagé aux réponses valides de /games/:slug%s", async (suffix) => {
    server.use(http.get("*/v1/games/panne/", () => new HttpResponse(null, { status: 500 })));
    for (const [slug, status] of [
      ["celeste", 200],
      ["disparu", 404],
      ["panne", 503],
    ] as const) {
      const response = await respond(new Request(`https://gamestackr.com/games/${slug}${suffix}`));
      expect(response.status).toBe(status);
      expect(response.headers.get("Cache-Control")).toContain(
        status === 200 ? "public" : "private",
      );
    }
  });

  it.each([
    "/url-inconnue",
    "/games/disparu",
    "/games/year-range",
    "/playlists/99/videos/abc123",
    "/playlists/1/videos/autre",
    "/playlists/1xyz/videos/abc123",
  ])("renvoie 404 pour %s", async (path) => {
    expect(await status(path)).toBe(404);
  });

  it("renvoie 404 pour un genre absent", async () => {
    server.use(http.get("*/v1/genres/absent/", () => new HttpResponse(null, { status: 404 })));
    expect(await status("/genres/absent")).toBe(404);
  });

  it("signale une indisponibilité temporaire quand la fiche échoue", async () => {
    server.use(http.get("*/v1/games/panne/", () => new HttpResponse(null, { status: 500 })));
    expect(await status("/games/panne")).toBe(503);
  });

  it("garde un statut 200 quand seul le chargement secondaire échoue", async () => {
    server.use(http.get("*/v1/games/", () => new HttpResponse(null, { status: 500 })));
    expect(await status("/genres/action")).toBe(200);
  });

  it.each(["/games/celeste", "/playlists/1/videos/abc123"])("sert %s en 200", async (path) => {
    expect(await status(path)).toBe(200);
  });
});

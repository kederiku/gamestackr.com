import { HttpResponse, http } from "msw";
import { createStaticHandler, type LoaderFunction } from "react-router";
import { describe, expect, it } from "vitest";
import { meta } from "@/root";
import { headers } from "@/routes/_layout";
import { loader as game } from "@/routes/games.$slug";
import { loader as genre } from "@/routes/genres.$slug";
import { loader as notFound } from "@/routes/not-found";
import { loader as video } from "@/routes/playlists.$id.videos.$youtubeId";
import { server } from "../msw/server";

// Exercer la résolution HTTP de React Router, y compris les réponses de loaders.
const handler = createStaticHandler([
  { id: "game", path: "games/:slug", loader: game as LoaderFunction },
  { path: "genres/:slug", loader: genre as LoaderFunction },
  { path: "playlists/:id/videos/:youtubeId", loader: video as LoaderFunction },
  { path: "*", loader: notFound },
]);

async function status(path: string) {
  const result = await handler.query(new Request(`https://gamestackr.com${path}`));
  return result instanceof Response ? result.status : result.statusCode;
}

describe("Statuts HTTP du catalogue", () => {
  it("affiche le titre de la fiche absente et exclut la réponse du cache partagé", async () => {
    const result = await handler.query(new Request("https://gamestackr.com/games/disparu"));
    if (result instanceof Response) throw new Error("Redirection inattendue");
    const error = result.errors?.game;
    expect(meta({ error })).toContainEqual({ title: "Jeu introuvable — Gamestackr" });
    expect(headers({ errorHeaders: result.loaderHeaders.game })["Cache-Control"]).toContain(
      "private",
    );
  });

  it.each([
    "/url-inconnue",
    "/games/disparu",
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

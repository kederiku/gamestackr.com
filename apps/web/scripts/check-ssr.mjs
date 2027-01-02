/** Test du vrai bundle React Router dans un processus isolé, sans réseau. */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { createRequestHandler } from "react-router";

const game = {
  id: 1,
  slug: "jeu-test",
  name: "Jeu de test",
  category: "MAIN_GAME",
  first_release_year: 2017,
  assets: [{ id: 1, type: "HERO", image: "https://example.test/hero.jpg" }],
  genres: [],
  franchises: [],
  tags: [],
  platforms: [],
};
const detail = {
  ...game,
  description: "Description de la fiche du jeu",
  companies: [],
  age_ratings: [],
  releases: [],
  external_links: [],
  children: [],
  included_games: [],
  part_of_collections: [],
  playlists_count: 0,
  total_playlists_duration_seconds: 0,
};

const token = "jeton-serveur-de-test";
process.env.RENDER_BYPASS_TOKEN = token;
const calls = [];
globalThis.fetch = async (input, init) => {
  const { pathname, search } = new URL(input);
  const headers = new Headers(init?.headers);
  calls.push({
    path: pathname + search,
    token: headers.get("X-Render-Token"),
    cookie: headers.get("cookie"),
  });
  if (pathname === "/v1/games/") {
    return Response.json({ results: [game], count: 1, next: null, previous: null });
  }
  if (pathname === "/v1/games/jeu-test/") return Response.json(detail);
  return Response.json({}, { status: pathname === "/v1/games/panne/" ? 503 : 404 });
};

const build = await import("../dist/ssr-check/server/index.js");
const render = createRequestHandler(build, "production");
async function page(path, status) {
  const response = await render(
    new Request(`https://example.test${path}`, {
      headers: { Accept: "text/html", Cookie: "session=cookie-de-test" },
    }),
  );
  const html = await response.text();
  assert.equal(response.status, status, path);
  assert(!html.includes(token) && !html.includes("cookie-de-test"), path);
  const cache = response.headers.get("cache-control");
  if (status === 200) {
    assert.match(cache, /^public/);
    // Vérifier le HTML visible, au-delà de l'état sérialisé par le routeur.
    const body = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "");
    assert.match(body, /<h1\b[^>]*>[\s\S]*?Jeu de test/);
    const head = html.slice(0, html.indexOf("</head>"));
    const fonts = [...head.matchAll(/<link[^>]*as="font"[^>]*>/g)].map(([tag]) => tag);
    assert.equal(fonts.length, 2, "Les deux polices du premier écran sont annoncées dans le HTML");
    for (const font of fonts) {
      assert.match(font, /rel="preload"/);
      assert.match(font, /crossorigin=""/i);
      assert.match(font, /href="\/assets\/[^"]+\.woff2"/);
    }
    assert(fonts.some((font) => font.includes("geist-latin-wght")));
    assert(fonts.some((font) => font.includes("barlow-condensed-latin-800")));
    if (path === "/") {
      assert(body.includes(detail.description));
      assert(body.includes('href="/games/jeu-test"'));
    }
  } else {
    assert.equal(cache, "private, no-cache");
  }
}

await page("/", 200);
await page("/", 200);
await page("/games/jeu-test", 200);
await page("/games/absent", 404);
await page("/games/panne", 503);
await page("/games/panne", 503);

// L'accueil et la fiche partagent les données publiques. Une panne reste réessayable.
assert.deepEqual(
  calls.map((call) => call.path),
  [
    "/v1/games/?ordering=-created_at",
    "/v1/games/jeu-test/",
    "/v1/games/absent/",
    "/v1/games/panne/",
    "/v1/games/panne/",
  ],
);
assert(calls.every((call) => call.cookie === null && call.token === token));

const assets = new URL("../dist/ssr-check/client/assets/", import.meta.url);
for (const name of readdirSync(assets).filter((name) => name.endsWith(".js"))) {
  const source = readFileSync(new URL(name, assets), "utf8");
  assert(!/RENDER_BYPASS_TOKEN|X-Render-Token/i.test(source), name);
}
console.log("SSR vérifié sur l'accueil, la fiche, les erreurs, le cache et le bundle public.");

/**
 * Serveur SSR de production (app Node / Passenger sur o2switch).
 *
 * WHY : la web app est en `ssr: true` → chaque requête est rendue côté serveur
 *   par React Router (build/server) ; les assets fingerprintés et fichiers
 *   statiques (favicon, og-default, robots.txt, llms.txt…) sont servis depuis
 *   build/client. Sert de fichier de démarrage à l'app Node cPanel/Passenger
 *   (cf. deploy/o2switch/README.md). Écoute sur `process.env.PORT` (injecté par
 *   Passenger).
 *
 * NB : sert ./build relatif au CWD de l'app (= racine de l'app Node sur o2switch,
 *   là où sont rsync build/ + server.mjs + package.json + node_modules).
 */
import path from "node:path";
import { createRequestHandler } from "@react-router/express";
import compression from "compression";
import express from "express";

// Chemins résolus relativement à CE fichier (= racine de l'app Node), pas au
// CWD : Passenger peut lancer l'app avec un CWD différent → sinon les statiques
// ne seraient pas trouvés.
const root = import.meta.dirname;
const build = await import("./build/server/index.js");

const app = express();
app.disable("x-powered-by");
app.use(compression());

// Assets fingerprintés Vite (immuables) : cache long.
app.use(
  "/assets",
  express.static(path.join(root, "build/client/assets"), { immutable: true, maxAge: "1y" }),
);
// Autres fichiers statiques (favicon.svg, og-default.png, robots.txt, llms.txt,
// manifest…) : cache court.
app.use(express.static(path.join(root, "build/client"), { maxAge: "1h" }));

// Tout le reste → handler SSR React Router (rend la route demandée). On utilise
// `app.use` sans chemin (catch-all) plutôt que `app.all("*")` : compatible
// express 4 ET 5 (express 5 / path-to-regexp v8 rejette le wildcard "*" nu).
app.use(createRequestHandler({ build, mode: process.env.NODE_ENV ?? "production" }));

const port = Number(process.env.PORT) || 3000;
app.listen(port, () => {
  // eslint-disable-next-line no-console
  console.log(`Gamestackr SSR server prêt sur le port ${port}`);
});

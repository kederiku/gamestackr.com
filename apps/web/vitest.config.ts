import path from "node:path";
import react from "@vitejs/plugin-react";
import { configDefaults, defineConfig } from "vitest/config";

// Config dédiée aux TESTS — séparée de `vite.config.ts` car le plugin
// reactRouter (build/dev) est incompatible avec l'exécution Vitest. Vitest
// charge ce fichier en priorité sur vite.config.ts. Le CSS des tests (css:true)
// passe par `postcss.config.js` (@tailwindcss/postcss) ; on n'ajoute PAS le
// plugin @tailwindcss/vite ici (Vitest résout Vite 7, build résout Vite 8 →
// les types de plugin seraient incompatibles).
//
// Deux projets Vitest distincts :
//   1. "browser" (jsdom) — tous les tests sauf src/tests/server/
//   2. "server" (node) — src/tests/server/** (middleware Express, tests HTTP)
//      Ces tests démarrent de vrais serveurs HTTP en mémoire ; ils ne peuvent
//      pas tourner dans jsdom (`document`, `window` absents).

const commonAlias = {
  "@": path.resolve(__dirname, "./src"),
  // Permet aux tests d'importer depuis server/ (ex. server/htmlCache.mjs).
  "@server": path.resolve(__dirname, "./server"),
};

const commonExclude = [...configDefaults.exclude, "**/build/**", "**/.deploy-bundle/**"];

export default defineConfig({
  plugins: [react()],
  resolve: { alias: commonAlias },
  test: {
    globals: true,
    projects: [
      // ----------------------------------------------------------------
      // Projet « browser » — environnement jsdom, tous les tests hors server/
      // ----------------------------------------------------------------
      {
        plugins: [react()],
        resolve: { alias: commonAlias },
        test: {
          name: "browser",
          environment: "jsdom",
          setupFiles: ["./src/tests/setup.ts"],
          css: true,
          exclude: [...commonExclude, "src/tests/server/**"],
          include: ["src/**/*.{test,spec}.?(c|m)[jt]s?(x)"],
          alias: commonAlias,
          deps: {
            optimizer: {
              web: {
                include: ["@gamestackr/api-client"],
              },
            },
          },
        },
      },
      // ----------------------------------------------------------------
      // Projet « server » — environnement node, src/tests/server/**
      // Tests de middleware Express : vrais serveurs HTTP en mémoire.
      // ----------------------------------------------------------------
      {
        resolve: { alias: commonAlias },
        test: {
          name: "server",
          environment: "node",
          setupFiles: ["./src/tests/setup.ts"],
          include: ["src/tests/server/**/*.{test,spec}.?(c|m)[jt]s?(x)"],
          exclude: commonExclude,
          alias: commonAlias,
        },
      },
    ],
    coverage: {
      provider: "v8",
      reporter: ["text", "html", "json-summary"],
      include: ["src/**/*.{ts,tsx}"],
      // Exclus du calcul de coverage : tests eux-mêmes, points d'entrée
      // trivials (root, routes), helpers de mock, fichiers de types purs.
      exclude: ["src/tests/**", "src/root.tsx", "src/routes.ts", "**/*.d.ts", "**/*.types.ts"],
      // Seuils unifiés à 85% sur les 4 métriques.
      thresholds: {
        lines: 85,
        statements: 85,
        branches: 85,
        functions: 85,
      },
    },
  },
});

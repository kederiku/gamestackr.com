import path from "node:path";
import react from "@vitejs/plugin-react";
import { configDefaults, defineConfig } from "vitest/config";

// Config dédiée aux TESTS — séparée de `vite.config.ts` car le plugin
// reactRouter (build/dev) est incompatible avec l'exécution Vitest. Vitest
// charge ce fichier en priorité sur vite.config.ts. Le CSS des tests (css:true)
// passe par `postcss.config.js` (@tailwindcss/postcss) ; on n'ajoute PAS le
// plugin @tailwindcss/vite ici (Vitest résout Vite 7, build résout Vite 8 →
// les types de plugin seraient incompatibles).
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  test: {
    globals: true,
    environment: "jsdom",
    setupFiles: ["./src/tests/setup.ts"],
    css: true,
    // Exclut la sortie de build SSR + le bundle de deploy (qui peuvent contenir
    // des copies de fichiers `*.test.tsx` → faux échecs « Transform failed »).
    exclude: [...configDefaults.exclude, "**/build/**", "**/.deploy-bundle/**"],
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
    deps: {
      optimizer: {
        web: {
          include: ["@gamestackr/api-client"],
        },
      },
    },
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

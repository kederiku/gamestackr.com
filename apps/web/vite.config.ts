import path from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
    dedupe: ["react", "react-dom"],
  },
  optimizeDeps: {
    include: ["react", "react-dom", "react-dom/client", "react/jsx-runtime"],
  },
  server: {
    port: 5173,
    proxy: {
      "/v1": {
        target: "http://localhost:8000",
        changeOrigin: true,
        secure: false,
      },
      "/media": {
        target: "http://localhost:8000",
        changeOrigin: true,
        secure: false,
      },
    },
  },
  test: {
    globals: true,
    environment: "jsdom",
    setupFiles: ["./src/tests/setup.ts"],
    css: true,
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
      // trivials (main, router), helpers de mock, fichiers de types purs.
      exclude: [
        "src/tests/**",
        "src/main.tsx",
        "src/router.tsx",
        "**/*.d.ts",
        "**/*.types.ts",
      ],
      // Seuils unifiés à 85% sur les 4 métriques (lines/statements/branches/
      // functions) après les batches de durcissement (StudioHero variants,
      // BlurhashBackground catch, hooks de filtrage A-Z, autocomplete
      // CreatorPlaylistsSection, CheckboxList pagination, MobileMetaAccordion
      // persist, api-client retry 401, Breadcrumbs/Chip variants, index
      // cards Studios/Franchises). 85% sur les 4 = garde-fou ferme contre
      // régressions de couverture sur PRs futures.
      thresholds: {
        lines: 85,
        statements: 85,
        branches: 85,
        functions: 85,
      },
    },
  },
});

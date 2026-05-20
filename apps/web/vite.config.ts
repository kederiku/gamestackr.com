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
      // Audit testing sécurité (post-Phase 5) — seuils relevés à 85% sur
      // lines/statements après ajout des batches A-G (auth flows, error
      // states, a11y dynamique, edge cases stores/hooks, deep links) +
      // refactor /franchises. Branches + functions à 75% — gardent une
      // marge pour les helpers internes conditionnellement invoqués
      // (empty states profonds, refresh token paths, etc.) qu'on ne va
      // pas exercer à 100% pour un gain marginal.
      thresholds: {
        lines: 85,
        statements: 85,
        branches: 75,
        functions: 75,
      },
    },
  },
});

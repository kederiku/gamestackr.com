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
      // Phase 5 du plan d'audit : seuils minimaux pour garder la régression
      // détectée. Lines + Statements à 70% (la métrique universellement
      // appelée "70% coverage"). Branches + Functions à 65% car beaucoup
      // de helpers internes sont conditionnellement invoqués et coûteux à
      // tester (cas marginaux : empty states profonds, refresh token paths,
      // etc.). Pousser plus haut demanderait des heures de tests pour
      // gain marginal — à revisiter quand des features stables s'ajoutent.
      thresholds: {
        lines: 70,
        statements: 70,
        branches: 65,
        functions: 65,
      },
    },
  },
});

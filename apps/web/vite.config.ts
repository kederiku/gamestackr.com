import path from "node:path";
import { reactRouter } from "@react-router/dev/vite";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

// Config de build/dev (framework React Router). Tailwind 4 via le plugin Vite
// (`@tailwindcss/vite`) — intègre `@import "tailwindcss"` nativement dans tous
// les environnements (client ET ssr/prerender), contrairement au plugin PostCSS
// qui faisait échouer le build SSR sur la résolution de l'@import.
// La config des TESTS vit dans `vitest.config.ts` (plugin @vitejs/plugin-react,
// incompatible avec reactRouter dans le même fichier) — Vitest la charge en 1er.
export default defineConfig({
  plugins: [tailwindcss(), reactRouter()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
    dedupe: ["react", "react-dom"],
  },
  optimizeDeps: {
    include: ["react", "react-dom", "react-dom/client", "react/jsx-runtime"],
  },
  // Tailwind passe par le plugin Vite ci-dessus. On fige un postcss inline vide
  // pour que le BUILD n'aille PAS aussi charger `postcss.config.js`
  // (@tailwindcss/postcss) → évite le double traitement. `postcss.config.js`
  // reste utilisé par Vitest (config séparée, sans override css.postcss).
  css: { postcss: {} },
  // Bundle SSR : on INLINE les packages workspace `@gamestackr/*` dans
  // build/server (ils ne sont pas sur npm). Ainsi le `package.json` de prod ne
  // contient que des deps installables par npm → o2switch/cPanel gère
  // `node_modules` via son nodevenv (« Run NPM Install »), on ne ship plus de
  // node_modules (qui casserait le symlink du nodevenv). Les autres deps (react,
  // react-router, etc.) restent externes (npm) pour éviter les double-instances.
  ssr: {
    noExternal: [
      "@gamestackr/api-client",
      "@gamestackr/api-types",
      "@gamestackr/constants",
      "@gamestackr/utils",
    ],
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
});

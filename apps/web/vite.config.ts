import path from "node:path";
import { reactRouter } from "@react-router/dev/vite";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

// Chunks vendor nommés (build CLIENT uniquement) : stabilise les noms et le
// contenu des gros vendors pour que le cache navigateur survive aux releases
// et que les audits de bundle restent lisibles.
//
// ⚠️ Vite 8 = Rolldown : `manualChunks` y est émulé via `codeSplitting`, qui
// capture RÉCURSIVEMENT les dépendances d'un module matché (docs Rolldown
// « manual code splitting »). Sans groupe dédié, react/react-dom (deps de
// framer-motion / react-markdown / react-query) sont aspirés dans le premier
// groupe vendor venu — observé : react entier dans vendor-markdown, importé
// statiquement par `_layout` → tout l'écosystème markdown revenu dans le
// chemin critique. Le groupe `vendor-react` à priorité supérieure fixe
// react & co. dans un chunk stable (et cache-friendly : react ne bouge
// qu'aux bumps majeurs) que tous les autres chunks référencent.
//
//   - vendor-react    : react + react-dom + scheduler (priorité haute)
//   - vendor-motion   : framer-motion (+ runtimes motion-dom/motion-utils) —
//     chargé lazy (GlobalSearchPanel, routes détail…), hors chunk `_layout`
//   - vendor-markdown : react-markdown + écosystème remark/micromark/unified —
//     utilisé uniquement par les pages légales, hors chemin critique
//   - vendor-query    : @tanstack/react-query (+ query-core) — présent partout,
//     isolé pour rester en cache entre deux deploys qui ne le bumpent pas
// Tout le reste suit le chunking automatique de Rolldown.
//
// NB : les alternatives exigent un `/` final (via le groupe externe) — `react`
// ne matche donc PAS `react-router/`, ni `remark-…` un hypothétique préfixe.
const VENDOR_REACT_RE = /node_modules\/(?:react|react-dom|scheduler)\//;
const VENDOR_MOTION_RE = /node_modules\/(?:framer-motion|motion-dom|motion-utils)\//;
const VENDOR_QUERY_RE = /node_modules\/@tanstack\/(?:react-query|query-core)\//;
// Écosystème unified/remark : nombreux micro-packages (wooorm) qui ne sont
// tirés QUE par react-markdown dans cette app — on les regroupe. Les
// transitives non listées sont capturées récursivement par Rolldown.
const VENDOR_MARKDOWN_RE = new RegExp(
  "node_modules/(?:" +
    [
      "react-markdown",
      "remark-[\\w-]+",
      "micromark[\\w-]*",
      "mdast-util-[\\w-]+",
      "unified",
      "unist-util-[\\w-]+",
      "vfile[\\w-]*",
      "hast-util-[\\w-]+",
      "hastscript",
      "html-url-attributes",
      "property-information",
      "comma-separated-tokens",
      "space-separated-tokens",
      "character-entities[\\w-]*",
      "decode-named-character-reference",
      "trim-lines",
      "markdown-table",
      "longest-streak",
      "ccount",
      "zwitch",
      "bail",
      "trough",
      "devlop",
    ].join("|") +
    ")/",
);

const CLIENT_CODE_SPLITTING = {
  groups: [
    { name: "vendor-react", test: VENDOR_REACT_RE, priority: 30 },
    { name: "vendor-motion", test: VENDOR_MOTION_RE, priority: 20 },
    { name: "vendor-query", test: VENDOR_QUERY_RE, priority: 20 },
    { name: "vendor-markdown", test: VENDOR_MARKDOWN_RE, priority: 20 },
  ],
};

// Config de build/dev (framework React Router). Tailwind 4 via le plugin Vite
// (`@tailwindcss/vite`) — intègre `@import "tailwindcss"` nativement dans tous
// les environnements (client ET ssr/prerender), contrairement au plugin PostCSS
// qui faisait échouer le build SSR sur la résolution de l'@import.
// La config des TESTS vit dans `vitest.config.ts` (plugin @vitejs/plugin-react,
// incompatible avec reactRouter dans le même fichier) — Vitest la charge en 1er.
export default defineConfig(({ isSsrBuild }) => ({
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
  // codeSplitting UNIQUEMENT côté client : le build SSR de React Router sort
  // un bundle serveur à dynamic imports inlinés — y injecter du multi-chunk
  // manuel est incompatible (`inlineDynamicImports`).
  build: isSsrBuild
    ? undefined
    : {
        rollupOptions: {
          output: {
            codeSplitting: CLIENT_CODE_SPLITTING,
          },
        },
      },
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
}));

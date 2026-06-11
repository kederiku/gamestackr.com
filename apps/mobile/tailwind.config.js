/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{ts,tsx}", "./src/**/*.{ts,tsx}"],
  presets: [require("nativewind/preset")],
  darkMode: "class",
  theme: {
    extend: {
      // Les valeurs des CSS vars sont injectées au runtime par <ThemeBoundary />
      // (cf src/components/ThemeBoundary.tsx) qui utilise nativewind/vars().
      // Les noms doivent correspondre à ceux émis par paletteToVars().
      colors: {
        bg: {
          DEFAULT: "rgb(var(--color-bg) / <alpha-value>)",
          elevated: "rgb(var(--color-bg-elevated) / <alpha-value>)",
          card: "rgb(var(--color-bg-card) / <alpha-value>)",
          chip: "rgb(var(--color-bg-chip) / <alpha-value>)",
          chipActive: "rgb(var(--color-bg-chip-active) / <alpha-value>)",
          divider: "rgb(var(--color-bg-divider) / <alpha-value>)",
        },
        accent: {
          from: "rgb(var(--color-accent-from) / <alpha-value>)",
          to: "rgb(var(--color-accent-to) / <alpha-value>)",
          DEFAULT: "rgb(var(--color-accent) / <alpha-value>)",
          muted: "rgb(var(--color-accent-muted) / <alpha-value>)",
        },
        text: {
          DEFAULT: "rgb(var(--color-text) / <alpha-value>)",
          muted: "rgb(var(--color-text-muted) / <alpha-value>)",
          dim: "rgb(var(--color-text-dim) / <alpha-value>)",
        },
        success: "rgb(var(--color-success) / <alpha-value>)",
        danger: "rgb(var(--color-danger) / <alpha-value>)",
        // Avertissement non-critique (force mdp medium, badges en attente).
        // Distinct de `danger` (rouge) et `success` (vert) : l'ambre évoque
        // "attention" sans alarmer. Ratio #f59e0b sur #0a0a0a ≈ 9:1 (AAA).
        warning: "rgb(var(--color-warning) / <alpha-value>)",
      },
    },
  },
  plugins: [],
};

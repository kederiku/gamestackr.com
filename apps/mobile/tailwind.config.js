const plugin = require("tailwindcss/plugin");

// Tokens en valeurs RGB (sans virgules) pour pouvoir utiliser `/ <alpha-value>`.
// Synchronisés avec src/lib/theme.ts (LIGHT_COLORS / DARK_COLORS).
const lightTokens = {
  "--color-bg": "255 255 255",
  "--color-bg-elevated": "244 244 245",
  "--color-bg-card": "250 250 250",
  "--color-bg-chip": "228 228 231",
  "--color-bg-chip-active": "212 212 216",
  "--color-bg-divider": "228 228 231",
  "--color-accent": "124 58 237",
  "--color-accent-from": "37 99 235",
  "--color-accent-to": "147 51 234",
  "--color-accent-muted": "221 214 254",
  "--color-text": "24 24 27",
  "--color-text-muted": "82 82 91",
  "--color-text-dim": "161 161 170",
};

const darkTokens = {
  "--color-bg": "10 10 10",
  "--color-bg-elevated": "22 22 22",
  "--color-bg-card": "28 28 28",
  "--color-bg-chip": "38 38 38",
  "--color-bg-chip-active": "59 59 59",
  "--color-bg-divider": "42 42 42",
  "--color-accent": "124 58 237",
  "--color-accent-from": "59 130 246",
  "--color-accent-to": "168 85 247",
  "--color-accent-muted": "55 48 163",
  "--color-text": "245 245 245",
  "--color-text-muted": "163 163 163",
  "--color-text-dim": "82 82 82",
};

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{ts,tsx}", "./src/**/*.{ts,tsx}"],
  presets: [require("nativewind/preset")],
  darkMode: "class",
  theme: {
    extend: {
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
      },
    },
  },
  plugins: [
    plugin(({ addBase }) => {
      addBase({
        ":root": lightTokens,
        ".dark": darkTokens,
      });
    }),
  ],
};

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{ts,tsx}", "./src/**/*.{ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        bg: {
          DEFAULT: "#0a0a0a",
          elevated: "#161616",
          card: "#1c1c1c",
          chip: "#262626",
          chipActive: "#3b3b3b",
          divider: "#2a2a2a",
        },
        accent: {
          from: "#3b82f6", // blue-500
          to: "#a855f7", // purple-500
          DEFAULT: "#7c3aed", // violet-600 (couleur unie pour API qui ne supportent pas gradient)
          muted: "#3730a3", // indigo-800
        },
        text: {
          DEFAULT: "#f5f5f5",
          muted: "#a3a3a3",
          dim: "#525252",
        },
      },
    },
  },
  plugins: [],
};

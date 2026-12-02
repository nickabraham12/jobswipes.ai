import type { Config } from "tailwindcss";

/**
 * leadgen.io brand kit (from the technical scope, Part 2 "Brand tokens").
 * Colors are also exposed as CSS variables in app/globals.css; this config
 * lets us use them as Tailwind utilities (e.g. bg-purple, text-ink).
 */
const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        ink: "#1F1630",
        body: "#4A4058",
        paper: "#FBF8F3",
        "paper-2": "#F5F0E8",
        purple: "#491D77",
        "purple-deep": "#2E0F4F",
        orchid: "#BA62B9",
        lavender: "#EFE7F8",
        "lav-line": "#DCCDEE",
        line: "#E6DFEC",
        mint: "#C2F4DB",
        "mint-ink": "#0F6B47",
        butter: "#F7EAD5",
        "butter-ink": "#8A5A12",
      },
      fontFamily: {
        display: ["var(--font-bricolage)", "system-ui", "sans-serif"],
        sans: ["var(--font-instrument)", "system-ui", "sans-serif"],
        mono: ["var(--font-geist-mono)", "ui-monospace", "monospace"],
      },
      borderRadius: {
        pill: "999px",
        card: "24px",
      },
      maxWidth: {
        content: "1180px",
      },
    },
  },
  plugins: [],
};

export default config;

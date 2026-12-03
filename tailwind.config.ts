import type { Config } from "tailwindcss";

/**
 * Job Swipe palette: flame red on white / light gray.
 * Colors are also exposed as CSS variables in app/globals.css; this config
 * lets us use them as Tailwind utilities (e.g. bg-brand, text-ink).
 *
 *   brand       #C9264A  flame red - primary buttons, send, selected chips, links
 *   brand-deep  #9E1838  deep red  - sign-up hero, "They replied!" screen
 *   paper       #FFFFFF  app surface
 *   paper-2     #F6F6F8  light gray background
 *   blush       #FFE8EC  soft fills, Replied pill
 *   accent      #FF7A45  orange - unread dot / badge
 *   mint, butter unchanged for Interested / Out of office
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
        ink: "#1B1A1F",
        body: "#5B5862",
        paper: "#FFFFFF",
        "paper-2": "#F6F6F8",
        brand: "#C9264A",
        "brand-deep": "#9E1838",
        accent: "#FF7A45",
        blush: "#FFE8EC",
        "blush-line": "#F4C3CD",
        line: "#E6E6EB",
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

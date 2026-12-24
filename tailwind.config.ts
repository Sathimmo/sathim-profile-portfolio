import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./data/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        canvas: "#05070b",
        surface: "#0a1015",
        /** Hairlines: the accent green, dimmed onto the canvas. */
        line: {
          DEFAULT: "#1f5a48",
          dim: "#15332b",
        },
        accent: {
          DEFAULT: "#34d399",
          muted: "#6ee7b7",
        },
        /** Amber is reserved: engine flame, "In Progress" and availability. */
        signal: "#ffb454",
        ink: {
          DEFAULT: "#f3f5f7",
          muted: "#aab4c0",
          faint: "#8a96a3",
        },
      },
      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
        display: ["var(--font-chakra-petch)", "var(--font-inter)", "sans-serif"],
        mono: ["var(--font-jetbrains-mono)", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      transitionTimingFunction: {
        smooth: "cubic-bezier(0.22, 1, 0.36, 1)",
      },
    },
  },
  plugins: [],
};
export default config;

/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          '"Plus Jakarta Sans"',
          "system-ui",
          "-apple-system",
          "sans-serif",
        ],
        mono: [
          '"IBM Plex Mono"',
          "ui-monospace",
          "SFMono-Regular",
          "Menlo",
          "monospace",
        ],
      },
      colors: {
        paper: "rgb(var(--mc-bg-rgb) / <alpha-value>)",
        surface: "rgb(var(--mc-surface-rgb) / <alpha-value>)",
        subtle: "rgb(var(--mc-subtle-rgb) / <alpha-value>)",
        hairline: "rgb(var(--mc-border-rgb) / <alpha-value>)",
        "hairline-strong": "rgb(var(--mc-border-strong-rgb) / <alpha-value>)",
        ink: "rgb(var(--mc-ink-rgb) / <alpha-value>)",
        muted: "rgb(var(--mc-muted-rgb) / <alpha-value>)",
        signal: {
          DEFAULT: "rgb(var(--mc-accent-rgb) / <alpha-value>)",
          hover: "rgb(var(--mc-accent-hover-rgb) / <alpha-value>)",
          ink: "rgb(var(--mc-accent-ink-rgb) / <alpha-value>)",
        },
        status: {
          clean: "rgb(var(--mc-clean-rgb) / <alpha-value>)",
          warn: "rgb(var(--mc-warn-rgb) / <alpha-value>)",
          danger: "rgb(var(--mc-danger-rgb) / <alpha-value>)",
        },
      },
    },
  },
  plugins: [],
};

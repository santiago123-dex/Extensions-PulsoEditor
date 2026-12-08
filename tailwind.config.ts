import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        pulso: {
          bg: "#090b10",
          surface: "#111520",
          panel: "#171c2b",
          border: "#252d42",
          accent: "#6366f1",
          accentHover: "#818cf8",
          emerald: "#10b981",
          amber: "#f59e0b",
        },
      },
    },
  },
  plugins: [],
};
export default config;

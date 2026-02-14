import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./entrypoints/**/*.{ts,tsx,html}",
    "./lib/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        easy: "#00b8a3",
        medium: "#ffc01e",
        hard: "#ff375f",
      },
    },
  },
  plugins: [],
};

export default config;

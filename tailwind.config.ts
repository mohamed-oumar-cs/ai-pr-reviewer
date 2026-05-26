import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        surface: "#f7f8fb",
        ink: "#172033"
      }
    }
  },
  plugins: []
};

export default config;

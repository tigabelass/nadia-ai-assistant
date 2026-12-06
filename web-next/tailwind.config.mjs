/** @type {import('tailwindcss').Config} */
export default {
  content: ["./app/**/*.{js,jsx}", "./components/**/*.{js,jsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', "system-ui", "sans-serif"],
      },
      colors: {
        forest: {
          50: "#eef6f2",
          100: "#d6eae0",
          200: "#aed4c2",
          600: "#1f5c48",
          700: "#184b3a",
          800: "#17382e",
          900: "#122922",
          950: "#0b1a15",
        },
      },
      boxShadow: {
        soft: "0 4px 20px -2px rgba(18, 41, 34, 0.07), 0 2px 6px -1px rgba(18, 41, 34, 0.04)",
        pop: "0 6px 0 -2px rgba(18, 41, 34, 0.08), 0 12px 28px -6px rgba(18, 41, 34, 0.12)",
        elevated:
          "0 14px 36px -6px rgba(18, 41, 34, 0.16), 0 4px 12px -2px rgba(18, 41, 34, 0.07)",
        glow: "0 12px 32px -4px rgba(16, 185, 129, 0.30)",
      },
    },
  },
  plugins: [],
};

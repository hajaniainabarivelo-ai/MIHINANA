/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#17212B",
        jade: "#167C63",
        saffron: "#F4C95D",
        sand: "#F8F7F3",
        night: "#111820",
        surface: "#FFFFFF",
        "surface-dark": "#202A35",
        body: "#202832",
        muted: "#7B8490",
        success: "#21976B",
        danger: "#D94D4D",
        warning: "#E8A23A",
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "Segoe UI", "sans-serif"],
      },
      boxShadow: {
        card: "0 18px 45px -22px rgba(17, 24, 32, 0.45)",
        sheet: "0 -18px 40px -24px rgba(17, 24, 32, 0.55)",
        marker: "0 8px 18px -8px rgba(17, 24, 32, 0.6)",
      },
      borderRadius: {
        xl2: "1.35rem",
      },
      keyframes: {
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(12px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "sheet-in": {
          "0%": { opacity: "0", transform: "translateY(28px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        shimmer: {
          "0%": { backgroundPosition: "-420px 0" },
          "100%": { backgroundPosition: "420px 0" },
        },
        pulseRing: {
          "0%": { transform: "scale(0.8)", opacity: "0.75" },
          "100%": { transform: "scale(2.1)", opacity: "0" },
        },
      },
      animation: {
        "fade-up": "fade-up 0.35s ease-out both",
        "sheet-in": "sheet-in 0.28s cubic-bezier(0.22, 1, 0.36, 1) both",
        shimmer: "shimmer 1.4s linear infinite",
        "pulse-ring": "pulseRing 2.2s ease-out infinite",
      },
    },
  },
  plugins: [],
};

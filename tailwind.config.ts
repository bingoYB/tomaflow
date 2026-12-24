import type { Config } from "tailwindcss";

const token = (name: string): string => `color-mix(in srgb, var(--${name}) calc(<alpha-value> * 100%), transparent)`;

const cjkAndFallback = [
  "Noto Sans Arabic Variable",
  "Noto Sans Devanagari Variable",
  "PingFang SC",
  "HarmonyOS Sans SC",
  "Microsoft YaHei",
  "Noto Sans CJK SC",
  "Noto Sans SC",
  "sans-serif"
];

const config: Config = {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      screens: {
        // Where the stage controls fit on one line in every language.
        wide: "1180px"
      },
      colors: {
        field: token("field"),
        sheet: token("sheet"),
        ink: token("ink"),
        accent: token("accent"),
        "accent-solid": token("accent-solid"),
        leaf: token("leaf")
      },
      fontFamily: {
        sans: ["Manrope Variable", ...cjkAndFallback],
        display: ["Bagel Fat One", "Manrope Variable", ...cjkAndFallback]
      }
    }
  },
  plugins: []
};

export default config;

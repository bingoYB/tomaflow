import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

const normalizeBasePath = (value: string): string => {
  // Relative: the same build works at the root of a domain and under a sub-path.
  if (value === "./") {
    return value;
  }

  const withLeadingSlash = value.startsWith("/") ? value : `/${value}`;
  return withLeadingSlash.endsWith("/") ? withLeadingSlash : `${withLeadingSlash}/`;
};

const basePath = normalizeBasePath(process.env.VITE_BASE_PATH ?? "/");

export default defineConfig({
  base: basePath,
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["favicon-16x16.png", "favicon-32x32.png", "icons/apple-touch-icon.png"],
      workbox: {
        // Fonts are self-hosted, so the installed app keeps its typography offline.
        globPatterns: ["**/*.{js,css,html,woff2}"]
      },
      manifest: {
        name: "TomaFlow Pomodoro",
        short_name: "TomaFlow",
        description: "Modern Pomodoro tracker with tasks, insights, and multilingual support.",
        theme_color: "#2c0710",
        background_color: "#2c0710",
        display: "standalone",
        start_url: basePath,
        scope: basePath,
        icons: [
          {
            src: "icons/icon-192.png",
            sizes: "192x192",
            type: "image/png"
          },
          {
            src: "icons/icon-512.png",
            sizes: "512x512",
            type: "image/png"
          }
        ]
      }
    })
  ]
});

import react from "@vitejs/plugin-react";
import { defineConfig, type ProxyOptions } from "vite";
import { VitePWA } from "vite-plugin-pwa";

const pwaBase = process.env.GITHUB_PAGES === "true" ? "/AppTreino/" : "/";
const pwaPathPrefix = pwaBase.replace(/\/$/, "");
const pwaAssetsPrefix = `${pwaPathPrefix}/assets/`.replace(/\/+/g, "/");

const apiProxy: ProxyOptions = {
  target: "http://127.0.0.1:3333",
  changeOrigin: true,
  timeout: 0,
  configure(proxy) {
    proxy.on("proxyReq", (proxyReq, req) => {
      // Keep CORS stable when Expo/WebView uses a shifting LAN IP.
      proxyReq.setHeader("origin", "http://localhost:5174");
      const range = req.headers.range;
      if (range) proxyReq.setHeader("range", range);
    });
    proxy.on("error", (_err, _req, res) => {
      if ("writeHead" in res && typeof res.writeHead === "function") {
        res.writeHead(503, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            message: "API indisponível. Inicie com npm run dev na raiz do projeto (porta 3333)."
          })
        );
      }
    });
  }
};

export default defineConfig({
  base: process.env.GITHUB_PAGES === "true" ? "/AppTreino/" : "/",
  envDir: "../..",
  plugins: [
    react(),
    VitePWA({
      /*
       * autoUpdate + skipWaiting/clientsClaim: o build novo assume na
       * próxima visita sem depender de o visitante aceitar um prompt.
       * Com "prompt", quem ignorava/fechava o aviso continuava preso no
       * CSS/HTML antigos do precache por tempo indeterminado.
       */
      registerType: "autoUpdate",
      injectRegister: false,
      includeAssets: ["assets/atlly-mark.png", "pwa/apple-touch-icon.png"],
      manifest: {
        id: pwaBase,
        name: "ATLLY — Human Performance System",
        short_name: "ATLLY",
        description: "Treino, corrida, performance e comunidade de atletas.",
        lang: "pt-BR",
        dir: "ltr",
        start_url: `${pwaBase}?source=pwa`,
        scope: pwaBase,
        display: "standalone",
        display_override: ["standalone", "minimal-ui"],
        orientation: "portrait-primary",
        theme_color: "#09090b",
        background_color: "#09090b",
        categories: ["health", "fitness", "sports"],
        icons: [
          {
            src: `${pwaBase}pwa/icon-192.png`,
            sizes: "192x192",
            type: "image/png",
            purpose: "any"
          },
          {
            src: `${pwaBase}pwa/icon-512.png`,
            sizes: "512x512",
            type: "image/png",
            purpose: "any"
          },
          {
            src: `${pwaBase}pwa/icon-512.png`,
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable"
          }
        ]
      },
      workbox: {
        skipWaiting: true,
        clientsClaim: true,
        cleanupOutdatedCaches: true,
        navigateFallback: `${pwaBase}index.html`,
        navigateFallbackDenylist: [/^\/api\//, new RegExp(`^${pwaPathPrefix || ""}/api/`)],
        globPatterns: ["**/*.{js,css,html,ico,png,svg,woff2}"],
        runtimeCaching: [
          {
            urlPattern: ({ url }) =>
              url.origin === self.location.origin && url.pathname.startsWith(pwaAssetsPrefix),
            handler: "StaleWhileRevalidate",
            options: {
              cacheName: "atlly-static-assets-v28",
              expiration: { maxEntries: 80, maxAgeSeconds: 60 * 60 * 24 * 7 }
            }
          },
          {
            urlPattern: ({ request }) => request.mode === "navigate",
            handler: "NetworkFirst",
            options: {
              cacheName: "atlly-html-v3",
              networkTimeoutSeconds: 4
            }
          }
        ]
      },
      devOptions: {
        enabled: false
      }
    })
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("node_modules/lucide-react")) return "icons";
          if (id.includes("node_modules/react") || id.includes("node_modules/react-dom")) return "react-vendor";
        }
      }
    }
  },
  server: {
    port: 5174,
    strictPort: true,
    // Localhost por padrão (dev server exposto na LAN foi vetor de RCE no
    // Vite 5). Para testar no celular: npm run dev:lan
    host: "127.0.0.1",
    proxy: {
      "/uploads": apiProxy,
      "/auth": apiProxy,
      "/user": apiProxy,
      "/admin": apiProxy,
      "/student": apiProxy,
      "/checkout": apiProxy,
      "/media": apiProxy,
      "/me": apiProxy,
      "/health": apiProxy,
      "/plans": apiProxy,
      "/public": apiProxy,
      "/org": apiProxy,
      // Não proxyar GET /coach — é rota do React; só subpaths da API.
      "/coach/affiliate": apiProxy,
      "/coach/managed-athletes": apiProxy,
      "/socket.io": {
        target: "http://127.0.0.1:3333",
        changeOrigin: true,
        ws: true
      }
    }
  }
});

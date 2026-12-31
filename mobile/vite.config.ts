import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const rootDir = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, rootDir, "");
  const devProxyTarget = env.VITE_DEV_PROXY_TARGET || "http://127.0.0.1:3000";

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        "@": path.resolve(rootDir, "src"),
      },
    },
    build: {
      outDir: "dist",
      emptyOutDir: true,
      target: "es2020",
      chunkSizeWarningLimit: 1500,
    },
    server: {
      port: 5173,
      host: true,
      proxy: {
        "/api": {
          target: devProxyTarget,
          changeOrigin: true,
        },
        "/auth/v1": {
          target: devProxyTarget,
          changeOrigin: true,
        },
      },
    },
  };
});


import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      "/robots.txt": "http://127.0.0.1:4000",
      "/sitemap.xml": "http://127.0.0.1:4000",
    },
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: "./src/test/setup.ts",
    css: true,
    exclude: ["e2e/**", "node_modules/**", "dist/**"],
    coverage: {
      provider: "v8",
      reporter: ["text", "html"],
      include: [
        "src/api/authFetch.ts",
        "src/RequireAuth.tsx",
        "src/RequirePermission.tsx",
        "src/pages/Login.tsx",
        "src/pages/Projects.tsx",
        "src/components/LegalUpdatesFeed.tsx",
      ],
      thresholds: {
        lines: 70,
        functions: 40,
        branches: 60,
        statements: 70,
      },
    },
  },
});

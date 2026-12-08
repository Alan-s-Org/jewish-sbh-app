import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { msw } from "msw/vite";
import { loadEnv } from "vite";
import { defineConfig } from "vitest/config";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_");
  // VITE_MOCK=1 : l'app tourne sur le faux serveur MSW (src/mocks), sans API.
  const mock = env.VITE_MOCK === "1";
  return {
    plugins: [react(), tailwindcss(), ...(mock ? [msw({ mode: "worker-only" })] : [])],
    server: { port: 5173 },
    test: {
      environment: "jsdom",
      setupFiles: ["./test/setup.ts"],
      env: { VITE_API_URL: "http://api.test" },
    },
  };
});

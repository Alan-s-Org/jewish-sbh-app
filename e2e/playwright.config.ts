import { defineConfig, devices } from "@playwright/test";
import { target } from "./support/target";

const ci = !!process.env.CI;

/** Serveurs lancés par Playwright. Aucun pour la cible `remote`, déjà déployée. */
function webServers() {
  if (target.name === "remote") return [];
  const web = {
    command: "pnpm serve:web",
    url: target.webUrl,
    reuseExistingServer: !ci,
    timeout: 120_000,
    env: {
      E2E_WEB_PORT: String(target.webPort),
      VITE_API_URL: target.apiUrl ?? "http://api.invalid",
      VITE_MOCK: target.name === "mock" ? "1" : "0",
      // Montre la connexion de test dans un build de production (Lot F).
      VITE_DEV_AUTH: "1",
    },
  };
  if (target.name === "mock") return [web];
  const api = {
    command: "pnpm serve:api",
    url: `${target.apiUrl}/health`,
    reuseExistingServer: !ci,
    timeout: 120_000,
    env: { E2E_API_PORT: String(target.apiPort), E2E_WEB_ORIGIN: target.webUrl },
  };
  return [api, web];
}

export default defineConfig({
  testDir: "./tests",
  fullyParallel: true,
  forbidOnly: ci,
  retries: ci ? 1 : 0,
  reporter: ci ? [["github"], ["list"], ["html", { open: "never" }]] : [["list"]],
  timeout: 30_000,
  expect: { timeout: target.name === "remote" ? 15_000 : 5_000 },
  use: {
    baseURL: target.webUrl,
    locale: "fr-FR",
    timezoneId: "America/St_Barthelemy",
    // Pas de trace derrière Cloudflare Access : elle garderait le jeton de service, joint à chaque requête.
    trace: target.access ? "off" : "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      // L'app est faite pour le téléphone : gabarit et tactile d'un mobile, moteur Chromium.
      name: "mobile",
      use: {
        ...devices["Pixel 7"],
        // Chromium déjà installé sur la machine (sinon : `pnpm exec playwright install chromium`).
        launchOptions: { executablePath: process.env.E2E_CHROMIUM_PATH || undefined },
      },
    },
  ],
  webServer: webServers(),
});

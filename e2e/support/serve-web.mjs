// App web pour les tests E2E : build de production (comme sur le staging), servi par `vite preview`.
// Lancé depuis apps/web (voir le script `serve:web`). Les variables VITE_* viennent de playwright.config.ts.
import { spawn, spawnSync } from "node:child_process";

const port = process.env.E2E_WEB_PORT ?? "4173";
// Hors de dist/, pour ne jamais se retrouver dans un déploiement de l'app web.
const outDir = `node_modules/.cache/e2e-${process.env.VITE_MOCK === "1" ? "mock" : "stack"}`;

const build = spawnSync("vite", ["build", "--outDir", outDir], { stdio: "inherit" });
if (build.status !== 0) process.exit(build.status ?? 1);

const preview = spawn("vite", ["preview", "--outDir", outDir, "--port", port, "--strictPort"], {
  stdio: "inherit",
});
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => preview.kill(sig));
preview.on("exit", (code) => process.exit(code ?? 0));

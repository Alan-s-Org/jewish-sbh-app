// API locale pour les tests E2E : base D1 neuve, migrations, seed de développement, puis `wrangler dev`.
// Lancé depuis apps/api (voir le script `serve:api`), pour que `wrangler` et sa config soient trouvés.
import { spawn, spawnSync } from "node:child_process";
import { existsSync, readdirSync, rmSync } from "node:fs";

const port = process.env.E2E_API_PORT ?? "8788";
const webOrigin = process.env.E2E_WEB_ORIGIN ?? "http://localhost:4173";
const state = ".wrangler/e2e";
const db = "jewish-sbh";

function wrangler(...args) {
  const r = spawnSync("wrangler", args, { stdio: "inherit", env: { ...process.env, CI: "1" } });
  if (r.status !== 0) process.exit(r.status ?? 1);
}

rmSync(state, { recursive: true, force: true });
wrangler("d1", "migrations", "apply", db, "--local", "--persist-to", state);
const seeds = ["seed/dev.sql"];
if (existsSync("seed/content")) {
  for (const f of readdirSync("seed/content").sort()) if (f.endsWith(".sql")) seeds.push(`seed/content/${f}`);
}
for (const file of seeds)
  wrangler("d1", "execute", db, "--local", "--persist-to", state, "--file", file, "--yes");

const vars = {
  DEV_AUTH: "1",
  RAV_EMAILS: "rav@example.com",
  CORS_ORIGINS: webOrigin,
  PUBLIC_URL: `http://localhost:${port}`,
};
const dev = spawn(
  "wrangler",
  [
    "dev",
    "--port",
    port,
    "--persist-to",
    state,
    "--show-interactive-dev-session=false",
    ...Object.entries(vars).flatMap(([k, v]) => ["--var", `${k}:${v}`]),
  ],
  { stdio: "inherit" },
);
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => dev.kill(sig));
dev.on("exit", (code) => process.exit(code ?? 0));

import { createApp } from "./app";
import { cronTasks } from "./cron";
import { getDb } from "./db";
import type { Env } from "./env";
import { createNotifier } from "./notify";

const app = createApp();

export default {
  fetch: app.fetch,
  async scheduled(_controller, env, ctx) {
    const db = getDb(env.DB);
    const base = { db, env, now: Date.now(), notify: createNotifier(env, db) };
    for (const task of cronTasks) {
      ctx.waitUntil(task.run(base).catch((err) => console.error(`[cron] ${task.name} a échoué`, err)));
    }
  },
} satisfies ExportedHandler<Env>;

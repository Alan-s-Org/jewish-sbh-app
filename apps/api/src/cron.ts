import { purgeExpiredSessions } from "./auth/session";
import { remindFriday, remindIncompleteCalls, remindUpcomingEvents } from "./cron/reminders";
import type { Db } from "./db";
import type { Env } from "./env";
import type { Notifier } from "./notify";

export interface CronCtx {
  db: Db;
  env: Env;
  now: number;
  notify: Notifier;
}

/**
 * Tâches lancées toutes les 15 minutes. Chaque lot ajoute les siennes ici
 * (rappel du vendredi et relances : Lot C). Une tâche doit être idempotente.
 */
export const cronTasks: { name: string; run: (ctx: CronCtx) => Promise<void> }[] = [
  { name: "sessions.purge", run: ({ db, now }) => purgeExpiredSessions(db, now) },
  // Lot C : relances et rappels, soumis à la règle de silence (cron/quiet.ts).
  { name: "calls.remind", run: (ctx) => remindIncompleteCalls(ctx) },
  { name: "events.remind", run: (ctx) => remindUpcomingEvents(ctx) },
  { name: "friday.remind", run: (ctx) => remindFriday(ctx) },
];

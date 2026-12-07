import type { I18nText } from "@sbh/shared";
import type { Db } from "../db";
import type { Env } from "../env";

/** Message push. Le texte est envoyé dans la langue de chaque destinataire. */
export interface PushMessage {
  title: I18nText;
  body: I18nText;
  /** Données lues par l'app au tap, ex. { kind: "call", id }. */
  data?: Record<string, string>;
}

export interface SendOptions {
  /** Si fourni et déjà envoyé (table notification_log), l'envoi est ignoré. */
  dedupeKey?: string;
}

export interface Notifier {
  send(userIds: readonly string[], msg: PushMessage, opts?: SendOptions): Promise<{ sent: number }>;
}

/**
 * Implémentation du Lot 0 : ne fait que journaliser le nombre de destinataires.
 * Le Lot C la remplace par l'envoi FCM (et gère notification_log et les jetons invalides).
 */
export class LogNotifier implements Notifier {
  readonly outbox: { userIds: string[]; msg: PushMessage; opts?: SendOptions }[] = [];

  async send(userIds: readonly string[], msg: PushMessage, opts?: SendOptions) {
    this.outbox.push({ userIds: [...userIds], msg, opts });
    console.log(`[notify] ${msg.data?.kind ?? "message"} → ${userIds.length} membre(s)`);
    return { sent: userIds.length };
  }
}

let factory: (env: Env, db: Db) => Notifier = () => new LogNotifier();

export function createNotifier(env: Env, db: Db): Notifier {
  return factory(env, db);
}

/** Point d'injection : le Lot C appelle setNotifierFactory au démarrage ; les tests aussi. */
export function setNotifierFactory(f: (env: Env, db: Db) => Notifier) {
  factory = f;
}

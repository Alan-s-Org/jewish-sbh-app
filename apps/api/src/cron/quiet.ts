/**
 * Règle de silence : aucune notification automatique entre l'allumage des bougies et la havdala
 * (Shabbat et jours de fête chômés). Un rappel prévu pendant cette période part juste avant, ou il est abandonné.
 */
import { isQuietPeriod } from "@sbh/shared/calendar";
import { MINUTE } from "../handlers/c/time";

export type QuietCheck = (at: number) => boolean;

/** Intervalle du cron (wrangler.jsonc : toutes les 15 minutes). */
export const CRON_TICK = 15 * MINUTE;

let warned = false;

/**
 * isQuietPeriod du Lot E. Si le calendrier ne répond pas (pas encore livré, erreur),
 * on considère la période comme silencieuse : mieux vaut un rappel manqué qu'un rappel pendant Shabbat.
 */
export const calendarQuiet: QuietCheck = (at) => {
  try {
    return isQuietPeriod(at);
  } catch (err) {
    if (!warned) {
      console.warn("[cron] calendrier indisponible, rappels automatiques suspendus", err);
      warned = true;
    }
    return true;
  }
};

export interface Slot {
  /** Heure idéale d'envoi. */
  target: number;
  /** Après cet instant, le rappel n'a plus de sens. */
  deadline: number;
  /** Avance maximale admise si `target` tombe dans une période silencieuse. */
  maxAdvance: number;
}

/**
 * Faut-il envoyer ce rappel au passage du cron à l'instant `now` ?
 * - jamais pendant une période silencieuse ;
 * - si `target` est hors période silencieuse : dès que `now` atteint `target`, jusqu'à `deadline` ;
 * - sinon : au dernier passage avant le début du silence (au plus `maxAdvance` avant `target`), puis plus jamais.
 * L'unicité de l'envoi est garantie à part (notification_log).
 */
export function isDue(now: number, slot: Slot, isQuiet: QuietCheck, tick = CRON_TICK): boolean {
  if (now >= slot.deadline || isQuiet(now)) return false;
  if (!isQuiet(slot.target)) return now >= slot.target;
  return now < slot.target && now >= slot.target - slot.maxAdvance && isQuiet(now + tick);
}

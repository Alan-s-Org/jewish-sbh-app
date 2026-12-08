import {
  hebrewDate,
  holidays,
  type ShabbatTimes,
  type SunTimes,
  shabbatTimes,
  sunTimes,
} from "@sbh/shared/calendar";
import { localDate } from "../../lib/format";

/**
 * Horaires de l'accueil, calculés par le Lot E (@sbh/shared/calendar).
 * Chaque fonction renvoie null si le calcul échoue (Lot E pas encore fusionné), et l'écran l'indique.
 */

function safe<T>(fn: () => T): T | null {
  try {
    return fn();
  } catch {
    return null;
  }
}

export interface HomeTimes {
  hebrew: string | null;
  shabbat: ShabbatTimes | null;
  zmanim: SunTimes | null;
  /** Hanoucca en cours ou ce soir : numéro de la bougie à allumer ce soir (1 à 8). */
  chanukahCandle: number | null;
}

const DAY = 24 * 60 * 60 * 1000;

export function homeTimes(now: number, lang: "fr" | "en"): HomeTimes {
  return {
    hebrew: safe(() => hebrewDate(now, lang).label),
    shabbat: safe(() => shabbatTimes(now)),
    zmanim: safe(() => sunTimes(localDate(now))),
    chanukahCandle: safe(() => chanukahCandle(now)),
  };
}

/** Bougie à allumer ce soir : la 1re le jour où commence la fête (veille au soir), puis une de plus chaque jour. */
function chanukahCandle(now: number): number | null {
  const year = new Date(now).getUTCFullYear();
  const all = [...holidays(year - 1), ...holidays(year)].filter((h) => h.id === "chanukah");
  for (const h of all) {
    if (now >= h.startsAt - 12 * 60 * 60 * 1000 && now < h.endsAt) {
      const days = Math.round((Date.parse(localDate(now)) - Date.parse(localDate(h.startsAt))) / DAY);
      return Math.min(8, Math.max(1, days + 1));
    }
  }
  return null;
}

import { TIME_ZONE } from "@sbh/shared";

export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

export interface LocalParts {
  /** "AAAA-MM-JJ" */
  date: string;
  /** 0 = dimanche … 5 = vendredi, 6 = samedi */
  weekday: number;
  hour: number;
  minute: number;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** Date et heure locales de l'instant au fuseau donné (Gustavia par défaut). */
export function localParts(at: number, timeZone = TIME_ZONE): LocalParts {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(at)
      .map((p) => [p.type, p.value]),
  );
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    weekday: WEEKDAYS.indexOf(String(parts.weekday)),
    hour: Number(parts.hour),
    minute: Number(parts.minute),
  };
}

function ymd(date: string): [number, number, number] {
  const [y = 0, m = 1, d = 1] = date.split("-").map(Number);
  return [y, m, d];
}

/** Instant UTC qui correspond à `date` `hour`:`minute` à l'heure locale du fuseau. */
export function localToInstant(date: string, hour: number, minute: number, timeZone = TIME_ZONE) {
  const [y, m, d] = ymd(date);
  const guess = Date.UTC(y, m - 1, d, hour, minute);
  // Décalage du fuseau à cet instant (deux passes pour les changements d'heure éventuels).
  let at = guess;
  for (let i = 0; i < 2; i++) {
    const p = localParts(at, timeZone);
    const [py, pm, pd] = ymd(p.date);
    const asUtc = Date.UTC(py, pm - 1, pd, p.hour, p.minute);
    at += guess - asUtc;
  }
  return at;
}

/** Heure locale lisible : « 18h30 » en français, « 6:30 PM » en anglais. */
export function formatTime(at: number, lang: "fr" | "en", timeZone = TIME_ZONE): string {
  if (lang === "fr") {
    const p = localParts(at, timeZone);
    return `${p.hour}h${String(p.minute).padStart(2, "0")}`;
  }
  return new Intl.DateTimeFormat("en-US", { timeZone, hour: "numeric", minute: "2-digit" }).format(at);
}

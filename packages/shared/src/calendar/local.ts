/** Jours civils au fuseau d'un lieu, sans dépendance. */

/** Jour civil au fuseau du lieu, sous forme "AAAA-MM-JJ". */
export type LocalDate = string;

const DAY_MS = 86_400_000;

const formatters = new Map<string, Intl.DateTimeFormat>();

function partsFormatter(timeZone: string): Intl.DateTimeFormat {
  let f = formatters.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      calendar: "gregory",
      numberingSystem: "latn",
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    formatters.set(timeZone, f);
  }
  return f;
}

function wallClock(at: number, timeZone: string) {
  const p: Record<string, number> = {};
  for (const part of partsFormatter(timeZone).formatToParts(at)) {
    if (part.type !== "literal") p[part.type] = Number(part.value);
  }
  return {
    year: p.year ?? 0,
    month: p.month ?? 1,
    day: p.day ?? 1,
    hour: (p.hour ?? 0) % 24,
    minute: p.minute ?? 0,
    second: p.second ?? 0,
  };
}

/** Écart du fuseau à l'instant donné, en millisecondes (heure locale − UTC). */
export function tzOffset(at: number, timeZone: string): number {
  const w = wallClock(at, timeZone);
  const asUtc = Date.UTC(w.year, w.month - 1, w.day, w.hour, w.minute, w.second);
  return asUtc - (at - (((at % 1000) + 1000) % 1000));
}

export function localDateOf(at: number, timeZone: string): LocalDate {
  const w = wallClock(at, timeZone);
  return formatLocalDate(w.year, w.month, w.day);
}

export function formatLocalDate(year: number, month: number, day: number): LocalDate {
  const y = String(year).padStart(4, "0");
  return `${y}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function parseLocalDate(date: LocalDate): { year: number; month: number; day: number } {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m) throw new RangeError(`Date invalide : ${date} (attendu AAAA-MM-JJ)`);
  return { year: Number(m[1]), month: Number(m[2]), day: Number(m[3]) };
}

/** Nombre de jours depuis le 1er janvier 1970 (jour 0). */
export function epochDay(date: LocalDate): number {
  const { year, month, day } = parseLocalDate(date);
  return Math.floor(Date.UTC(year, month - 1, day) / DAY_MS);
}

export function fromEpochDay(n: number): LocalDate {
  const d = new Date(n * DAY_MS);
  return formatLocalDate(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

export function addDays(date: LocalDate, n: number): LocalDate {
  return fromEpochDay(epochDay(date) + n);
}

/** 0 = dimanche … 5 = vendredi, 6 = samedi. */
export function dayOfWeek(date: LocalDate): number {
  return (((epochDay(date) + 4) % 7) + 7) % 7;
}

/** Instant de minuit (heure locale) du jour donné. */
export function localMidnight(date: LocalDate, timeZone: string): number {
  const utcMidnight = epochDay(date) * DAY_MS;
  let guess = utcMidnight - tzOffset(utcMidnight, timeZone);
  // Deux passes suffisent, même autour d'un changement d'heure.
  guess = utcMidnight - tzOffset(guess, timeZone);
  return guess;
}

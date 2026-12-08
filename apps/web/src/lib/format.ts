import { type I18nText, type Lang, TIME_ZONE } from "@sbh/shared";

/** Formats de date et d'heure, toujours dans le fuseau de St Barth. */

const locale = (lang: string) => (lang.startsWith("en") ? "en-US" : "fr-FR");

const cache = new Map<string, Intl.DateTimeFormat>();
function fmt(lang: string, opts: Intl.DateTimeFormatOptions) {
  const key = `${lang}|${JSON.stringify(opts)}`;
  let f = cache.get(key);
  if (!f) {
    f = new Intl.DateTimeFormat(locale(lang), { timeZone: TIME_ZONE, ...opts });
    cache.set(key, f);
  }
  return f;
}

/** "17:15" (fr) ou "5:15 PM" (en). */
export const formatTime = (ms: number, lang: string) =>
  fmt(lang, { hour: "2-digit", minute: "2-digit" }).format(ms);

/** "Vendredi 11 décembre". */
export function formatDay(ms: number, lang: string) {
  const s = fmt(lang, { weekday: "long", day: "numeric", month: "long" }).format(ms);
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** "11 déc." */
export const formatShortDate = (ms: number, lang: string) =>
  fmt(lang, { day: "numeric", month: "short" }).format(ms);

/** Jour du mois et mois abrégé séparés, pour les pastilles de date. */
export function dateParts(ms: number, lang: string) {
  return {
    day: fmt(lang, { day: "numeric" }).format(ms),
    month: fmt(lang, { month: "short" }).format(ms).replace(".", ""),
  };
}

/** Jour civil local "AAAA-MM-JJ". */
export function localDate(ms: number) {
  const parts = fmt("en", { year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(ms);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/** Texte bilingue dans la langue voulue, avec l'autre langue en secours. */
export function pick(text: I18nText, lang: string): string {
  const l: Lang = lang.startsWith("en") ? "en" : "fr";
  const other: Lang = l === "fr" ? "en" : "fr";
  return text[l].trim() !== "" ? text[l] : text[other];
}

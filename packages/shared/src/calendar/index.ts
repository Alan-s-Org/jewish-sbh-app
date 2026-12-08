/**
 * Calendrier, zmanim et dates hébraïques (Lot E). Aucune dépendance : utilisé par l'API et par l'app.
 *
 * Toutes les dates sont des instants en millisecondes UTC, sauf `LocalDate` ("AAAA-MM-JJ", jour civil
 * au fuseau du lieu). Rites : diaspora (deux jours de fête), coutume Habad pour le yahrzeit.
 */

import {
  ADAR,
  ADAR_II,
  fixedFromHebrew,
  fixedFromLocalDate,
  type HebrewYmd,
  hebrewFromFixed,
  isLeapYear,
  KISLEV,
  localDateFromFixed,
  monthName,
  NISAN,
  SIVAN,
  TISHRI,
  yahrzeitFixed,
} from "./hebrew";
import { addDays, dayOfWeek, type LocalDate, localDateOf, localMidnight, parseLocalDate } from "./local";
import { sunEvent, ZENITH } from "./sun";

export type { LocalDate } from "./local";
export { addDays, dayOfWeek, localDateOf, localMidnight } from "./local";

/** Gardé pour compatibilité avec le Lot 0 ; plus levé par ce module. */
export class NotImplementedError extends Error {
  constructor(name: string) {
    super(`${name} : pas encore implémenté (Lot E)`);
    this.name = "NotImplementedError";
  }
}

export interface Place {
  lat: number;
  lng: number;
  timeZone: string;
}

/** Gustavia, Saint-Barthélemy. */
export const GUSTAVIA: Place = { lat: 17.8967, lng: -62.8498, timeZone: "America/St_Barthelemy" };

/** Minutes entre l'allumage des bougies et le coucher du soleil. */
export const CANDLE_LIGHTING_MINUTES = 18;

const MIN_MS = 60_000;

export interface SunTimes {
  /** Aube, soleil à 16,1° sous l'horizon. */
  dawn: number;
  sunrise: number;
  sunset: number;
  /** Tombée de la nuit, soleil à 8,5° sous l'horizon. */
  nightfall: number;
}

export interface ShabbatTimes {
  /** Allumage des bougies : coucher du soleil du vendredi moins 18 minutes, arrondi à la minute inférieure. */
  candleLighting: number;
  /** Havdala : tombée de la nuit du samedi, arrondie à la minute supérieure. */
  havdalah: number;
}

export interface HebrewDate {
  day: number;
  /** Nom anglais du mois, tel que donné par Intl (ex. "Kislev", "Adar I"). */
  month: string;
  year: number;
  /** Libellé localisé, ex. "27 kislev 5787". */
  label: string;
}

export type HolidayId =
  | "rosh_hashana"
  | "yom_kippur"
  | "sukkot"
  | "shemini_atzeret"
  | "simchat_torah"
  | "chanukah"
  | "purim"
  | "pesach"
  | "shavuot";

export interface Period {
  startsAt: number;
  endsAt: number;
}

export interface Holiday {
  id: HolidayId;
  /** Premier jour civil de la fête (la fête commence la veille au soir). */
  firstDay: LocalDate;
  /** Dernier jour civil de la fête. */
  lastDay: LocalDate;
  /** Début : veille au coucher du soleil (ou allumage des bougies pour un jour chômé). */
  startsAt: number;
  /** Fin : tombée de la nuit du dernier jour. */
  endsAt: number;
  /** Au moins un jour où le travail est interdit (diaspora). */
  workForbidden: boolean;
  /**
   * Périodes chômées, de l'allumage à la tombée de la nuit (ex. Pessa'h : jours 1-2 puis 7-8 ;
   * Souccot : jours 1-2 seulement). Vide pour Hanoucca et Pourim.
   */
  yomTov: Period[];
}

// ── Soleil ──────────────────────────────────────────────────

export function sunTimes(date: LocalDate, place: Place = GUSTAVIA): SunTimes {
  parseLocalDate(date);
  const { lat, lng } = place;
  return {
    dawn: sunEvent(date, lat, lng, ZENITH.dawn, true),
    sunrise: sunEvent(date, lat, lng, ZENITH.horizon, true),
    sunset: sunEvent(date, lat, lng, ZENITH.horizon, false),
    nightfall: sunEvent(date, lat, lng, ZENITH.nightfall, false),
  };
}

function sunset(date: LocalDate, place: Place): number {
  return sunEvent(date, place.lat, place.lng, ZENITH.horizon, false);
}

function nightfall(date: LocalDate, place: Place): number {
  return sunEvent(date, place.lat, place.lng, ZENITH.nightfall, false);
}

function floorMinute(at: number): number {
  return Math.floor(at / MIN_MS) * MIN_MS;
}

function ceilMinute(at: number): number {
  return Math.ceil(at / MIN_MS) * MIN_MS;
}

function candleLighting(eve: LocalDate, place: Place): number {
  return floorMinute(sunset(eve, place) - CANDLE_LIGHTING_MINUTES * MIN_MS);
}

// ── Shabbat ─────────────────────────────────────────────────

/** Horaires du Shabbat qui suit (ou qui contient) l'instant donné. */
export function shabbatTimes(at: number, place: Place = GUSTAVIA): ShabbatTimes {
  const today = localDateOf(at, place.timeZone);
  const dow = dayOfWeek(today);
  let friday: LocalDate;
  if (dow === 6) {
    friday = addDays(today, -1);
    if (at >= ceilMinute(nightfall(today, place))) friday = addDays(today, 6);
  } else {
    friday = addDays(today, 5 - dow);
  }
  return {
    candleLighting: candleLighting(friday, place),
    havdalah: ceilMinute(nightfall(addDays(friday, 1), place)),
  };
}

// ── Date hébraïque ──────────────────────────────────────────

const FR_MONTHS: Record<string, string> = {
  Tishri: "tichri",
  Heshvan: "hechvan",
  Kislev: "kislev",
  Tevet: "tevet",
  Shevat: "chevat",
  Adar: "adar",
  "Adar I": "adar I",
  "Adar II": "adar II",
  Nisan: "nissan",
  Iyar: "iyar",
  Sivan: "sivan",
  Tamuz: "tamouz",
  Av: "av",
  Elul: "eloul",
};

let intlHebrew: Intl.DateTimeFormat | null | undefined;

function hebrewFormatter(): Intl.DateTimeFormat | null {
  if (intlHebrew === undefined) {
    try {
      const f = new Intl.DateTimeFormat("en-u-ca-hebrew", {
        timeZone: "UTC",
        numberingSystem: "latn",
        day: "numeric",
        month: "long",
        year: "numeric",
      });
      intlHebrew = f.resolvedOptions().calendar === "hebrew" ? f : null;
    } catch {
      intlHebrew = null;
    }
  }
  return intlHebrew;
}

/** Jour civil qui porte la date hébraïque de l'instant : après le coucher du soleil, c'est déjà le lendemain. */
function hebrewDayOf(at: number, place: Place): LocalDate {
  const today = localDateOf(at, place.timeZone);
  return at >= sunset(today, place) ? addDays(today, 1) : today;
}

function hebrewYmdOf(at: number, place: Place): HebrewYmd {
  return hebrewFromFixed(fixedFromLocalDate(hebrewDayOf(at, place)));
}

/** Date hébraïque de l'instant (qui change au coucher du soleil), via Intl avec le calendrier hebrew. */
export function hebrewDate(at: number, lang: "fr" | "en" = "fr", place: Place = GUSTAVIA): HebrewDate {
  const day = hebrewDayOf(at, place);
  let result: { day: number; month: string; year: number };
  const f = hebrewFormatter();
  if (f) {
    const { year, month, day: d } = parseLocalDate(day);
    const parts = f.formatToParts(Date.UTC(year, month - 1, d, 12));
    const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
    result = { day: Number(get("day")), month: get("month"), year: Number.parseInt(get("year"), 10) };
  } else {
    const h = hebrewFromFixed(fixedFromLocalDate(day));
    result = { day: h.day, month: monthName(h.year, h.month), year: h.year };
  }
  const monthLabel = lang === "fr" ? (FR_MONTHS[result.month] ?? result.month.toLowerCase()) : result.month;
  return { ...result, label: `${result.day} ${monthLabel} ${result.year}` };
}

// ── Fêtes ───────────────────────────────────────────────────

interface HolidayRule {
  id: HolidayId;
  month: (hebrewYear: number) => number;
  day: number;
  length: number;
  /** Jours chômés, comptés depuis le premier jour (0). */
  yomTov: number[];
}

const RULES: HolidayRule[] = [
  { id: "rosh_hashana", month: () => TISHRI, day: 1, length: 2, yomTov: [0, 1] },
  { id: "yom_kippur", month: () => TISHRI, day: 10, length: 1, yomTov: [0] },
  { id: "sukkot", month: () => TISHRI, day: 15, length: 7, yomTov: [0, 1] },
  { id: "shemini_atzeret", month: () => TISHRI, day: 22, length: 1, yomTov: [0] },
  { id: "simchat_torah", month: () => TISHRI, day: 23, length: 1, yomTov: [0] },
  { id: "chanukah", month: () => KISLEV, day: 25, length: 8, yomTov: [] },
  { id: "purim", month: (y) => (isLeapYear(y) ? ADAR_II : ADAR), day: 14, length: 1, yomTov: [] },
  { id: "pesach", month: () => NISAN, day: 15, length: 8, yomTov: [0, 1, 6, 7] },
  { id: "shavuot", month: () => SIVAN, day: 6, length: 2, yomTov: [0, 1] },
];

const holidayCache = new Map<string, Holiday[]>();

/** Fêtes dont le premier jour tombe dans l'année civile donnée, triées par date. */
export function holidays(year: number, place: Place = GUSTAVIA): Holiday[] {
  const key = `${year}|${place.lat}|${place.lng}|${place.timeZone}`;
  const cached = holidayCache.get(key);
  if (cached) return cached.map((h) => ({ ...h, yomTov: h.yomTov.map((p) => ({ ...p })) }));

  const raw: { rule: HolidayRule; first: number }[] = [];
  for (const hy of [year + 3760, year + 3761]) {
    for (const rule of RULES) raw.push({ rule, first: fixedFromHebrew(hy, rule.month(hy), rule.day) });
  }
  const yomTovDays = new Set<number>();
  for (const { rule, first } of raw) for (const i of rule.yomTov) yomTovDays.add(first + i);

  /** Début d'une période qui commence la veille de `fixed`. */
  const startOf = (fixed: number, chome: boolean): number => {
    const eve = localDateFromFixed(fixed - 1);
    if (!chome) return sunset(eve, place);
    // Veille chômée (fête ou Shabbat) : on allume après la tombée de la nuit.
    if (yomTovDays.has(fixed - 1) || dayOfWeek(eve) === 6) return ceilMinute(nightfall(eve, place));
    return candleLighting(eve, place);
  };

  const list: Holiday[] = [];
  for (const { rule, first } of raw) {
    const firstDay = localDateFromFixed(first);
    if (parseLocalDate(firstDay).year !== year) continue;
    const last = first + rule.length - 1;
    const periods: Period[] = [];
    for (let i = 0; i < rule.yomTov.length; i++) {
      const startDay = rule.yomTov[i] as number;
      let endDay = startDay;
      while (rule.yomTov[i + 1] === endDay + 1) {
        endDay++;
        i++;
      }
      periods.push({
        startsAt: startOf(first + startDay, true),
        endsAt: ceilMinute(nightfall(localDateFromFixed(first + endDay), place)),
      });
    }
    list.push({
      id: rule.id,
      firstDay,
      lastDay: localDateFromFixed(last),
      startsAt: startOf(first, rule.yomTov[0] === 0),
      endsAt: ceilMinute(nightfall(localDateFromFixed(last), place)),
      workForbidden: periods.length > 0,
      yomTov: periods,
    });
  }
  list.sort((a, b) => a.startsAt - b.startsAt);
  holidayCache.set(key, list);
  return holidays(year, place);
}

// ── Règle de silence ────────────────────────────────────────

/** Vrai entre l'allumage et la havdala de Shabbat ou d'un jour de fête chômé : aucune notification automatique. */
export function isQuietPeriod(at: number, place: Place = GUSTAVIA): boolean {
  const s = shabbatTimes(at, place);
  if (at >= s.candleLighting && at < s.havdalah) return true;
  const year = parseLocalDate(localDateOf(at, place.timeZone)).year;
  for (const h of holidays(year, place)) {
    for (const p of h.yomTov) if (at >= p.startsAt && at < p.endsAt) return true;
  }
  return false;
}

// ── Yahrzeit ────────────────────────────────────────────────

/**
 * Prochaine date civile (minuit local) du yahrzeit, au plus tôt le jour civil de `after`.
 * Un décès après le coucher du soleil compte pour le jour hébraïque suivant.
 * Le yahrzeit commence la veille au soir de la date renvoyée.
 */
export function nextYahrzeit(dateOfDeath: number, after: number, place: Place = GUSTAVIA): number {
  const death = hebrewYmdOf(dateOfDeath, place);
  const from = fixedFromLocalDate(localDateOf(after, place.timeZone));
  let year = Math.max(death.year + 1, hebrewFromFixed(from).year - 1);
  for (;;) {
    const fixed = yahrzeitFixed(death, year);
    if (fixed >= from) return localMidnight(localDateFromFixed(fixed), place.timeZone);
    year++;
  }
}

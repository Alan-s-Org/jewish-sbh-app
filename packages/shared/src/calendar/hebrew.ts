/**
 * Calendrier hébraïque arithmétique (Reingold et Dershowitz, « Calendrical Calculations »).
 *
 * Les jours sont comptés en « jours fixes » (RD) : le 1er janvier de l'an 1 grégorien vaut 1.
 * Mois numérotés comme dans la Torah : 1 = Nissan … 6 = Eloul, 7 = Tichri … 12 = Adar (Adar I
 * les années embolismiques), 13 = Adar II.
 */

import { epochDay, fromEpochDay, type LocalDate } from "./local";

export const NISAN = 1;
export const IYAR = 2;
export const SIVAN = 3;
export const TAMMUZ = 4;
export const AV = 5;
export const ELUL = 6;
export const TISHRI = 7;
export const HESHVAN = 8;
export const KISLEV = 9;
export const TEVET = 10;
export const SHEVAT = 11;
export const ADAR = 12;
export const ADAR_II = 13;

const HEBREW_EPOCH = -1373427;
/** RD du 1er janvier 1970. */
const UNIX_EPOCH_RD = 719163;

export interface HebrewYmd {
  year: number;
  month: number;
  day: number;
}

function mod(a: number, b: number): number {
  return ((a % b) + b) % b;
}

export function isLeapYear(year: number): boolean {
  return mod(7 * year + 1, 19) < 7;
}

export function lastMonthOfYear(year: number): number {
  return isLeapYear(year) ? ADAR_II : ADAR;
}

function elapsedDays(year: number): number {
  const monthsElapsed = Math.floor((235 * year - 234) / 19);
  const partsElapsed = 12084 + 13753 * monthsElapsed;
  const days = 29 * monthsElapsed + Math.floor(partsElapsed / 25920);
  return mod(3 * (days + 1), 7) < 3 ? days + 1 : days;
}

function yearLengthCorrection(year: number): number {
  const ny0 = elapsedDays(year - 1);
  const ny1 = elapsedDays(year);
  const ny2 = elapsedDays(year + 1);
  if (ny2 - ny1 === 356) return 2;
  if (ny1 - ny0 === 382) return 1;
  return 0;
}

const newYearCache = new Map<number, number>();

/** RD du 1er Tichri de l'année. */
export function newYear(year: number): number {
  let v = newYearCache.get(year);
  if (v === undefined) {
    v = HEBREW_EPOCH + elapsedDays(year) + yearLengthCorrection(year);
    newYearCache.set(year, v);
  }
  return v;
}

export function daysInYear(year: number): number {
  return newYear(year + 1) - newYear(year);
}

export function isLongHeshvan(year: number): boolean {
  return daysInYear(year) % 10 === 5;
}

export function isShortKislev(year: number): boolean {
  return daysInYear(year) % 10 === 3;
}

export function daysInMonth(year: number, month: number): number {
  if (
    month === IYAR ||
    month === TAMMUZ ||
    month === ELUL ||
    month === TEVET ||
    month === ADAR_II ||
    (month === ADAR && !isLeapYear(year)) ||
    (month === HESHVAN && !isLongHeshvan(year)) ||
    (month === KISLEV && isShortKislev(year))
  ) {
    return 29;
  }
  return 30;
}

export function fixedFromHebrew(year: number, month: number, day: number): number {
  let total = newYear(year) + day - 1;
  if (month < TISHRI) {
    for (let m = TISHRI; m <= lastMonthOfYear(year); m++) total += daysInMonth(year, m);
    for (let m = NISAN; m < month; m++) total += daysInMonth(year, m);
  } else {
    for (let m = TISHRI; m < month; m++) total += daysInMonth(year, m);
  }
  return total;
}

export function hebrewFromFixed(fixed: number): HebrewYmd {
  const approx = Math.floor(((fixed - HEBREW_EPOCH) * 98496) / 35975351) + 1;
  let year = approx - 1;
  while (newYear(year + 1) <= fixed) year++;
  let month = fixed < fixedFromHebrew(year, NISAN, 1) ? TISHRI : NISAN;
  while (fixed > fixedFromHebrew(year, month, daysInMonth(year, month))) month++;
  const day = fixed - fixedFromHebrew(year, month, 1) + 1;
  return { year, month, day };
}

export function fixedFromLocalDate(date: LocalDate): number {
  return epochDay(date) + UNIX_EPOCH_RD;
}

export function localDateFromFixed(fixed: number): LocalDate {
  return fromEpochDay(fixed - UNIX_EPOCH_RD);
}

/** Nom du mois tel que l'écrit Intl.DateTimeFormat en anglais (ex. "Heshvan", "Adar I"). */
export function monthName(year: number, month: number): string {
  if (month === ADAR) return isLeapYear(year) ? "Adar I" : "Adar";
  return MONTH_NAMES[month] ?? "";
}

const MONTH_NAMES: Record<number, string> = {
  [NISAN]: "Nisan",
  [IYAR]: "Iyar",
  [SIVAN]: "Sivan",
  [TAMMUZ]: "Tamuz",
  [AV]: "Av",
  [ELUL]: "Elul",
  [TISHRI]: "Tishri",
  [HESHVAN]: "Heshvan",
  [KISLEV]: "Kislev",
  [TEVET]: "Tevet",
  [SHEVAT]: "Shevat",
  [ADAR_II]: "Adar II",
};

/**
 * Jour fixe du yahrzeit dans l'année hébraïque `year`, pour un décès à la date hébraïque `death`.
 * Règles usuelles (Choulhan Aroukh, coutume Habad) :
 * - 30 Hechvan ou 30 Kislev : si l'année qui a suivi le décès n'avait pas ce 30, on garde le 29 ;
 * - Adar d'une année simple : Adar I les années embolismiques ;
 * - Adar II : Adar les années simples ;
 * - 30 Adar I : 30 Chevat les années simples (Adar n'a que 29 jours).
 */
export function yahrzeitFixed(death: HebrewYmd, year: number): number {
  const { month, day } = death;
  if (month === HESHVAN && day === 30 && !isLongHeshvan(death.year + 1)) {
    return fixedFromHebrew(year, KISLEV, 1) - 1;
  }
  if (month === KISLEV && day === 30 && isShortKislev(death.year + 1)) {
    return fixedFromHebrew(year, TEVET, 1) - 1;
  }
  if (month === ADAR_II) {
    return fixedFromHebrew(year, lastMonthOfYear(year), day);
  }
  if (month === ADAR && day === 30 && !isLeapYear(year)) {
    return fixedFromHebrew(year, SHEVAT, 30);
  }
  return fixedFromHebrew(year, month, 1) + day - 1;
}

/**
 * Position du soleil selon les formules de la NOAA (Solar Calculator, d'après Meeus).
 * Précision attendue : environ une minute aux latitudes tropicales.
 */

import { epochDay, type LocalDate } from "./local";

const RAD = Math.PI / 180;
const DEG = 180 / Math.PI;
const MIN_MS = 60_000;

/** Distance zénithale du soleil, en degrés. */
export const ZENITH = {
  /** Lever et coucher : réfraction et demi-diamètre compris (0,833°). */
  horizon: 90.833,
  /** Aube (alot hacha'har) : 16,1° sous l'horizon. */
  dawn: 106.1,
  /** Tombée de la nuit (tzeit) : 8,5° sous l'horizon. */
  nightfall: 98.5,
} as const;

function solar(jd: number): { declination: number; equationOfTime: number } {
  const t = (jd - 2451545) / 36525;
  const l0 = (((280.46646 + t * (36000.76983 + 0.0003032 * t)) % 360) + 360) % 360;
  const m = 357.52911 + t * (35999.05029 - 0.0001537 * t);
  const e = 0.016708634 - t * (0.000042037 + 0.0000001267 * t);
  const c =
    Math.sin(m * RAD) * (1.914602 - t * (0.004817 + 0.000014 * t)) +
    Math.sin(2 * m * RAD) * (0.019993 - 0.000101 * t) +
    Math.sin(3 * m * RAD) * 0.000289;
  const trueLong = l0 + c;
  const omega = 125.04 - 1934.136 * t;
  const lambda = trueLong - 0.00569 - 0.00478 * Math.sin(omega * RAD);
  const eps0 = 23 + (26 + (21.448 - t * (46.815 + t * (0.00059 - t * 0.001813))) / 60) / 60;
  const eps = eps0 + 0.00256 * Math.cos(omega * RAD);
  const declination = Math.asin(Math.sin(eps * RAD) * Math.sin(lambda * RAD)) * DEG;
  const y = Math.tan((eps / 2) * RAD) ** 2;
  const equationOfTime =
    4 *
    DEG *
    (y * Math.sin(2 * l0 * RAD) -
      2 * e * Math.sin(m * RAD) +
      4 * e * y * Math.sin(m * RAD) * Math.cos(2 * l0 * RAD) -
      0.5 * y * y * Math.sin(4 * l0 * RAD) -
      1.25 * e * e * Math.sin(2 * m * RAD));
  return { declination, equationOfTime };
}

/**
 * Instant (ms UTC) où le soleil atteint `zenith` le matin (`rising`) ou le soir du jour donné,
 * pour une longitude comptée positivement vers l'est. NaN si le soleil n'y arrive pas ce jour-là.
 */
export function sunEvent(date: LocalDate, lat: number, lng: number, zenith: number, rising: boolean): number {
  const jd0 = epochDay(date) + 2440587.5;
  let minutes = 720 - 4 * lng; // midi solaire approché, en minutes UTC depuis 0 h
  for (let i = 0; i < 3; i++) {
    const { declination, equationOfTime } = solar(jd0 + minutes / 1440);
    const cosHa =
      Math.cos(zenith * RAD) / (Math.cos(lat * RAD) * Math.cos(declination * RAD)) -
      Math.tan(lat * RAD) * Math.tan(declination * RAD);
    if (cosHa < -1 || cosHa > 1) return Number.NaN;
    const ha = Math.acos(cosHa) * DEG;
    const noon = 720 - 4 * lng - equationOfTime;
    minutes = rising ? noon - 4 * ha : noon + 4 * ha;
  }
  return Math.round(epochDay(date) * 86_400_000 + minutes * MIN_MS);
}

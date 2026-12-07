/**
 * Calendrier, zmanim et dates hébraïques — implémentés par le Lot E.
 *
 * Le Lot 0 fixe ici les signatures pour que les lots A, B et C compilent.
 * Chaque fonction lève NotImplementedError tant que le Lot E n'est pas fusionné.
 * Toutes les dates sont des instants en millisecondes UTC.
 */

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

export interface SunTimes {
  /** Aube, soleil à 16,1° sous l'horizon. */
  dawn: number;
  sunrise: number;
  sunset: number;
  /** Tombée de la nuit, soleil à 8,5° sous l'horizon. */
  nightfall: number;
}

export interface ShabbatTimes {
  /** Allumage des bougies : coucher du soleil du vendredi moins 18 minutes. */
  candleLighting: number;
  /** Havdala : tombée de la nuit du samedi. */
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

export interface Holiday {
  id: HolidayId;
  /** Début : veille au coucher du soleil (ou allumage des bougies pour un jour chômé). */
  startsAt: number;
  /** Fin : tombée de la nuit du dernier jour. */
  endsAt: number;
  /** Jour où le travail est interdit (diaspora). */
  workForbidden: boolean;
}

/** Jour civil au fuseau du lieu, sous forme "AAAA-MM-JJ". */
export type LocalDate = string;

export function sunTimes(_date: LocalDate, _place: Place = GUSTAVIA): SunTimes {
  throw new NotImplementedError("sunTimes");
}

/** Horaires du Shabbat qui suit (ou qui contient) l'instant donné. */
export function shabbatTimes(_at: number, _place: Place = GUSTAVIA): ShabbatTimes {
  throw new NotImplementedError("shabbatTimes");
}

export function hebrewDate(_at: number, _lang: "fr" | "en" = "fr", _place: Place = GUSTAVIA): HebrewDate {
  throw new NotImplementedError("hebrewDate");
}

/** Fêtes de l'année civile donnée. */
export function holidays(_year: number, _place: Place = GUSTAVIA): Holiday[] {
  throw new NotImplementedError("holidays");
}

/** Vrai entre l'allumage et la havdala de Shabbat ou d'un jour de fête chômé : aucune notification automatique. */
export function isQuietPeriod(_at: number, _place: Place = GUSTAVIA): boolean {
  throw new NotImplementedError("isQuietPeriod");
}

/** Prochaine date civile (minuit local) du yahrzeit après `after`, selon le calendrier hébraïque. */
export function nextYahrzeit(_dateOfDeath: number, _after: number, _place: Place = GUSTAVIA): number {
  throw new NotImplementedError("nextYahrzeit");
}

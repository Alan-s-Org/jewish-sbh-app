/**
 * Catalogue des messages push envoyés automatiquement, en FR et EN.
 * Chaque membre reçoit la version de sa langue (choix fait par PushNotifier).
 */
import type { Prayer } from "@sbh/shared";
import type { PushMessage } from "../../notify";
import { DAY, formatTime, localParts } from "./time";

type Lang = "fr" | "en";

const PRAYERS: Record<Exclude<Prayer, "other">, Record<Lang, string>> = {
  shacharit: { fr: "Cha'harit", en: "Shacharit" },
  mincha: { fr: "Min'ha", en: "Mincha" },
  maariv: { fr: "Arvit", en: "Maariv" },
  mincha_maariv: { fr: "Min'ha-Arvit", en: "Mincha-Maariv" },
};

export function prayerName(prayer: Prayer, label: string | null, lang: Lang): string {
  if (prayer === "other") return label?.trim() || (lang === "fr" ? "Prière" : "Prayer");
  return PRAYERS[prayer][lang];
}

const both = (f: (lang: Lang) => string) => ({ fr: f("fr"), en: f("en") });

/** Relance 30 minutes avant un appel qui n'a pas encore ses 10. */
export function callReminder(call: {
  id: string;
  prayer: Prayer;
  prayerLabel: string | null;
  startsAt: number;
  place: string;
  missing: number;
}): PushMessage {
  return {
    title: both((l) => `${prayerName(call.prayer, call.prayerLabel, l)} · ${formatTime(call.startsAt, l)}`),
    body: both((l) =>
      l === "fr"
        ? `Il manque encore ${call.missing} personne${call.missing > 1 ? "s" : ""} pour le minyane (${call.place}). Vous venez ?`
        : `We still need ${call.missing} ${call.missing > 1 ? "people" : "person"} for the minyan (${call.place}). Can you come?`,
    ),
    data: { kind: "call", id: call.id, reason: "reminder" },
  };
}

const WEEKDAY_NAMES: Record<Lang, string[]> = {
  fr: ["Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"],
  en: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
};

/** « Aujourd'hui », « Demain » ou le jour de la semaine, selon l'écart en jours locaux. */
export function relativeDay(at: number, now: number, lang: Lang): string {
  const target = localParts(at);
  if (target.date === localParts(now).date) return lang === "fr" ? "Aujourd'hui" : "Today";
  if (target.date === localParts(now + DAY).date) return lang === "fr" ? "Demain" : "Tomorrow";
  return WEEKDAY_NAMES[lang][target.weekday] ?? target.date;
}

/** Rappel la veille d'un événement, à ceux qui ont répondu Oui ou Peut-être. */
export function eventReminder(
  event: {
    id: string;
    titleFr: string;
    titleEn: string;
    startsAt: number;
    place: string;
  },
  now: number,
): PushMessage {
  const title = (l: Lang) => (l === "fr" ? event.titleFr || event.titleEn : event.titleEn || event.titleFr);
  return {
    title: both((l) => `${relativeDay(event.startsAt, now, l)}${l === "fr" ? " :" : ":"} ${title(l)}`),
    body: both((l) => {
      const at = l === "fr" ? `à ${formatTime(event.startsAt, l)}` : `at ${formatTime(event.startsAt, l)}`;
      return event.place ? `${at}, ${event.place}` : at;
    }),
    data: { kind: "event", id: event.id, reason: "reminder" },
  };
}

/**
 * Rappel du vendredi midi, avec l'heure d'allumage si le calendrier la connaît.
 * `sentAt` et `friday` : quand le rappel est avancé au jeudi (fête le vendredi), il dit « demain soir ».
 */
export function fridayReminder(candleLighting: number | null, sentAt: number, friday: number): PushMessage {
  const early = localParts(sentAt).date !== localParts(friday).date;
  const when = (l: Lang) =>
    l === "fr" ? (early ? "demain soir" : "ce soir") : early ? "tomorrow evening" : "tonight";
  return {
    title: both((l) => (l === "fr" ? "Chabbat Chalom" : "Shabbat Shalom")),
    body: both((l) => {
      if (candleLighting === null) {
        return l === "fr" ? `Chabbat commence ${when(l)}.` : `Shabbat begins ${when(l)}.`;
      }
      const t = formatTime(candleLighting, l);
      return l === "fr" ? `Allumage des bougies ${when(l)} à ${t}.` : `Candle lighting ${when(l)} at ${t}.`;
    }),
    data: { kind: "shabbat", deeplink: "/" },
  };
}

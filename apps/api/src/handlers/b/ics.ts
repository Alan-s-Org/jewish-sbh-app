import type { events } from "../../db/schema";

type EventRow = typeof events.$inferSelect;

/** Langue du fichier .ics d'après Accept-Language : anglais si demandé en premier, sinon français. */
export function pickLang(header: string | undefined): "fr" | "en" {
  const first = (header ?? "").split(",")[0]?.trim().toLowerCase() ?? "";
  return first.startsWith("en") ? "en" : "fr";
}

/** Instant UTC au format iCalendar, ex. 20261211T213000Z. */
export function icsDate(ms: number): string {
  return new Date(ms)
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}/, "");
}

/** Échappement des valeurs texte (RFC 5545 §3.3.11). */
export function icsText(s: string): string {
  return s.replace(/\\/g, "\\\\").replace(/;/g, ";").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

/** Plie les lignes à 75 octets (RFC 5545 §3.1), sans couper un caractère UTF-8. */
export function fold(line: string): string {
  const enc = new TextEncoder();
  const out: string[] = [];
  let cur = "";
  let bytes = 0;
  for (const ch of line) {
    const n = enc.encode(ch).length;
    const limit = out.length === 0 ? 75 : 74; // les lignes suivantes commencent par une espace
    if (bytes + n > limit) {
      out.push(cur);
      cur = "";
      bytes = 0;
    }
    cur += ch;
    bytes += n;
  }
  out.push(cur);
  return out.join("\r\n ");
}

const HOUR = 3_600_000;

export function eventIcs(e: EventRow, lang: "fr" | "en", publicUrl: string | undefined): string {
  const other = lang === "fr" ? "en" : "fr";
  const title = (lang === "fr" ? e.titleFr : e.titleEn) || (other === "fr" ? e.titleFr : e.titleEn);
  const body = (lang === "fr" ? e.bodyFr : e.bodyEn) || (other === "fr" ? e.bodyFr : e.bodyEn);
  const host = (() => {
    try {
      return new URL(publicUrl ?? "").host || "jewishsbh";
    } catch {
      return "jewishsbh";
    }
  })();
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Jewish SBH//App//FR",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${e.id}@${host}`,
    `DTSTAMP:${icsDate(e.updatedAt)}`,
    `DTSTART:${icsDate(e.startsAt)}`,
    `DTEND:${icsDate(e.endsAt ?? e.startsAt + HOUR)}`,
    `SUMMARY:${icsText(title)}`,
    ...(body ? [`DESCRIPTION:${icsText(body)}`] : []),
    ...(e.place ? [`LOCATION:${icsText(e.place)}`] : []),
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return `${lines.map(fold).join("\r\n")}\r\n`;
}

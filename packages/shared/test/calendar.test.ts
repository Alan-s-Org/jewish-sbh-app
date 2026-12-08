import { describe, expect, it } from "vitest";
import {
  GUSTAVIA,
  hebrewDate,
  holidays,
  isQuietPeriod,
  localDateOf,
  localMidnight,
  nextYahrzeit,
  shabbatTimes,
  sunTimes,
} from "../src/calendar";
import {
  ADAR,
  ADAR_II,
  fixedFromHebrew,
  fixedFromLocalDate,
  HESHVAN,
  hebrewFromFixed,
  isLeapYear,
  KISLEV,
  localDateFromFixed,
  monthName,
  NISAN,
  TISHRI,
} from "../src/calendar/hebrew";

const MIN = 60_000;
/** Heure de Saint-Barthélemy (UTC−4, sans heure d'été) en instant UTC. */
const sbh = (iso: string) => Date.parse(`${iso}-04:00`);

describe("sunTimes", () => {
  it("donne aube < lever < coucher < nuit, avec des écarts plausibles à Gustavia", () => {
    for (const date of ["2027-01-15", "2027-03-20", "2027-06-21", "2027-09-22", "2027-12-21"]) {
      const s = sunTimes(date);
      expect(s.dawn).toBeLessThan(s.sunrise);
      expect(s.sunrise).toBeLessThan(s.sunset);
      expect(s.sunset).toBeLessThan(s.nightfall);
      const day = (s.sunset - s.sunrise) / 3_600_000;
      expect(day).toBeGreaterThan(10.9);
      expect(day).toBeLessThan(13.3);
      expect((s.nightfall - s.sunset) / MIN).toBeGreaterThan(30);
      expect((s.nightfall - s.sunset) / MIN).toBeLessThan(40);
      expect(localDateOf(s.sunrise, GUSTAVIA.timeZone)).toBe(date);
      expect(localDateOf(s.nightfall, GUSTAVIA.timeZone)).toBe(date);
    }
  });

  it("refuse une date mal formée", () => {
    expect(() => sunTimes("2027-1-5")).toThrow(RangeError);
  });
});

describe("shabbatTimes", () => {
  // Référence : hebcal.com, Gustavia (17,8967 N ; 62,8498 O), allumage 18 min, havdala 8,5°.
  // Les mêmes définitions que Chabad.org (fin de Shabbat à 8,5° sous l'horizon).
  const reference: [string, string, string][] = [
    ["2027-01-08", "17:33", "2027-01-09T18:27"],
    ["2027-02-12", "17:53", "2027-02-13T18:45"],
    ["2027-03-12", "18:02", "2027-03-13T18:53"],
    ["2027-04-09", "18:08", "2027-04-10T19:00"],
    ["2027-05-14", "18:18", "2027-05-15T19:12"],
    ["2027-06-18", "18:30", "2027-06-19T19:25"],
    ["2027-07-16", "18:32", "2027-07-17T19:25"],
    ["2027-08-13", "18:21", "2027-08-14T19:12"],
    ["2027-09-10", "17:59", "2027-09-11T18:50"],
    ["2027-10-08", "17:36", "2027-10-09T18:26"],
    ["2027-11-12", "17:17", "2027-11-13T18:09"],
    ["2027-12-10", "17:18", "2027-12-11T18:12"],
  ];

  it.each(reference)(
    "vendredi %s : allumage %s, havdala %s à 2 minutes près",
    (friday, candles, havdalah) => {
      const s = shabbatTimes(sbh(`${friday}T09:00`));
      expect(Math.abs(s.candleLighting - sbh(`${friday}T${candles}`))).toBeLessThanOrEqual(2 * MIN);
      expect(Math.abs(s.havdalah - sbh(havdalah))).toBeLessThanOrEqual(2 * MIN);
    },
  );

  it("donne le Shabbat en cours le samedi avant la havdala, le suivant après", () => {
    const during = shabbatTimes(sbh("2027-01-09T12:00"));
    expect(localDateOf(during.candleLighting, GUSTAVIA.timeZone)).toBe("2027-01-08");
    const after = shabbatTimes(sbh("2027-01-09T20:00"));
    expect(localDateOf(after.candleLighting, GUSTAVIA.timeZone)).toBe("2027-01-15");
    const sunday = shabbatTimes(sbh("2027-01-10T08:00"));
    expect(localDateOf(sunday.candleLighting, GUSTAVIA.timeZone)).toBe("2027-01-15");
  });

  it("arrondit l'allumage à la minute inférieure et la havdala à la minute supérieure", () => {
    const s = shabbatTimes(sbh("2027-05-12T09:00"));
    expect(s.candleLighting % MIN).toBe(0);
    expect(s.havdalah % MIN).toBe(0);
  });
});

describe("calendrier hébraïque arithmétique", () => {
  it("concorde avec Intl (calendrier hebrew) chaque jour de 2020 à 2040", () => {
    const f = new Intl.DateTimeFormat("en-u-ca-hebrew", {
      timeZone: "UTC",
      day: "numeric",
      month: "long",
      year: "numeric",
    });
    const start = fixedFromLocalDate("2020-01-01");
    const end = fixedFromLocalDate("2040-12-31");
    for (let fixed = start; fixed <= end; fixed++) {
      const date = localDateFromFixed(fixed);
      const h = hebrewFromFixed(fixed);
      const parts = f.formatToParts(Date.parse(`${date}T12:00:00Z`));
      const get = (t: string) => parts.find((p) => p.type === t)?.value;
      expect(`${h.day} ${monthName(h.year, h.month)} ${h.year}`).toBe(
        `${get("day")} ${get("month")} ${get("year")}`,
      );
      expect(fixedFromHebrew(h.year, h.month, h.day)).toBe(fixed);
    }
  });

  it("connaît les années embolismiques", () => {
    expect(isLeapYear(5787)).toBe(true);
    expect(isLeapYear(5788)).toBe(false);
    expect(isLeapYear(5790)).toBe(true);
  });
});

describe("hebrewDate", () => {
  it("change de jour au coucher du soleil", () => {
    // 7 décembre 2026 = 27 kislev 5787 ; le soir, c'est déjà le 28.
    expect(hebrewDate(sbh("2026-12-07T12:00"), "fr")).toEqual({
      day: 27,
      month: "Kislev",
      year: 5787,
      label: "27 kislev 5787",
    });
    expect(hebrewDate(sbh("2026-12-07T19:00"), "en").label).toBe("28 Kislev 5787");
  });

  it("nomme Adar I et Adar II en français et en anglais", () => {
    expect(hebrewDate(sbh("2027-03-01T10:00"), "fr").label).toBe("22 adar I 5787");
    expect(hebrewDate(sbh("2027-03-23T10:00"), "en").label).toBe("14 Adar II 5787");
    expect(hebrewDate(sbh("2026-09-12T10:00"), "fr").label).toBe("1 tichri 5787");
  });
});

describe("holidays", () => {
  const firstDays = (year: number) => Object.fromEntries(holidays(year).map((h) => [h.id, h.firstDay]));

  // Référence : hebcal.com (diaspora).
  it("place les fêtes de 5787 (2026-2027)", () => {
    expect(firstDays(2026)).toMatchObject({
      rosh_hashana: "2026-09-12",
      yom_kippur: "2026-09-21",
      sukkot: "2026-09-26",
      shemini_atzeret: "2026-10-03",
      simchat_torah: "2026-10-04",
      chanukah: "2026-12-05",
    });
    expect(firstDays(2027)).toMatchObject({
      purim: "2027-03-23",
      pesach: "2027-04-22",
      shavuot: "2027-06-11",
    });
  });

  it("place les fêtes de 5788 (2027-2028)", () => {
    expect(firstDays(2027)).toMatchObject({
      rosh_hashana: "2027-10-02",
      yom_kippur: "2027-10-11",
      sukkot: "2027-10-16",
      shemini_atzeret: "2027-10-23",
      simchat_torah: "2027-10-24",
      chanukah: "2027-12-25",
    });
    expect(firstDays(2028)).toMatchObject({
      purim: "2028-03-12",
      pesach: "2028-04-11",
      shavuot: "2028-05-31",
    });
  });

  it("donne veille, fin et jours chômés de Pessa'h 5787 (diaspora)", () => {
    const pesach = holidays(2027).find((h) => h.id === "pesach");
    expect(pesach?.lastDay).toBe("2027-04-29");
    expect(pesach?.workForbidden).toBe(true);
    expect(pesach?.yomTov).toHaveLength(2);
    // Allumage de la veille (hebcal 18:11) et fin du 8e jour (hebcal 19:05).
    expect(Math.abs((pesach?.startsAt ?? 0) - sbh("2027-04-21T18:11"))).toBeLessThanOrEqual(2 * MIN);
    expect(Math.abs((pesach?.endsAt ?? 0) - sbh("2027-04-29T19:05"))).toBeLessThanOrEqual(2 * MIN);
    // Le 2e soir et le 7e jour : allumage après la nuit puis 18 min avant le coucher.
    expect(Math.abs((pesach?.yomTov[0]?.endsAt ?? 0) - sbh("2027-04-23T19:04"))).toBeLessThanOrEqual(2 * MIN);
    expect(Math.abs((pesach?.yomTov[1]?.startsAt ?? 0) - sbh("2027-04-27T18:13"))).toBeLessThanOrEqual(
      2 * MIN,
    );
  });

  it("ne rend chômés ni Hanoucca ni Pourim, et Souccot seulement deux jours", () => {
    const list = holidays(2027);
    expect(list.find((h) => h.id === "chanukah")?.workForbidden).toBe(false);
    expect(list.find((h) => h.id === "purim")?.yomTov).toEqual([]);
    const sukkot = list.find((h) => h.id === "sukkot");
    expect(sukkot?.lastDay).toBe("2027-10-22");
    expect(sukkot?.yomTov).toHaveLength(1);
    expect(Math.abs((sukkot?.yomTov[0]?.endsAt ?? 0) - sbh("2027-10-17T18:21"))).toBeLessThanOrEqual(2 * MIN);
  });

  it("fait commencer Simhat Torah à la nuit de Chemini Atseret", () => {
    const list = holidays(2027);
    const shemini = list.find((h) => h.id === "shemini_atzeret");
    const simchat = list.find((h) => h.id === "simchat_torah");
    expect(simchat?.startsAt).toBe(shemini?.endsAt);
  });

  it("trie par date et renvoie des copies", () => {
    const a = holidays(2027);
    for (let i = 1; i < a.length; i++) expect(a[i]?.startsAt).toBeGreaterThanOrEqual(a[i - 1]?.startsAt ?? 0);
    a.length = 0;
    expect(holidays(2027).length).toBeGreaterThan(0);
  });
});

describe("isQuietPeriod", () => {
  it("couvre un Shabbat de l'allumage à la havdala", () => {
    // Shabbat 15-16 janvier 2027 : allumage 17:38, havdala 18:31 (hebcal).
    expect(isQuietPeriod(sbh("2027-01-15T17:30"))).toBe(false);
    expect(isQuietPeriod(sbh("2027-01-15T17:45"))).toBe(true);
    expect(isQuietPeriod(sbh("2027-01-16T12:00"))).toBe(true);
    expect(isQuietPeriod(sbh("2027-01-16T18:25"))).toBe(true);
    expect(isQuietPeriod(sbh("2027-01-16T18:40"))).toBe(false);
    expect(isQuietPeriod(sbh("2027-01-13T12:00"))).toBe(false);
  });

  it("couvre Yom Kippour 5788 (lundi 11 octobre 2027)", () => {
    expect(isQuietPeriod(sbh("2027-10-10T12:00"))).toBe(false);
    expect(isQuietPeriod(sbh("2027-10-10T17:40"))).toBe(true);
    expect(isQuietPeriod(sbh("2027-10-11T12:00"))).toBe(true);
    expect(isQuietPeriod(sbh("2027-10-11T18:35"))).toBe(false);
  });

  it("couvre les deux jours de Roch Hachana et pas Hol Hamoed", () => {
    expect(isQuietPeriod(sbh("2026-09-13T12:00"))).toBe(true);
    expect(isQuietPeriod(sbh("2026-09-14T12:00"))).toBe(false);
    expect(isQuietPeriod(sbh("2026-09-29T12:00"))).toBe(false);
    expect(isQuietPeriod(sbh("2026-10-04T12:00"))).toBe(true);
  });

  it("ne bloque pas Hanoucca ni Pourim un jour de semaine", () => {
    expect(isQuietPeriod(sbh("2026-12-08T12:00"))).toBe(false);
    expect(isQuietPeriod(sbh("2027-03-23T12:00"))).toBe(false);
  });

  it("aucune notification un samedi à midi, toute l'année", () => {
    for (let t = sbh("2027-01-02T12:00"); t < sbh("2028-01-01T00:00"); t += 7 * 86_400_000) {
      expect(isQuietPeriod(t)).toBe(true);
    }
  });
});

describe("nextYahrzeit", () => {
  const ymd = (at: number) => localDateOf(at, GUSTAVIA.timeZone);

  it("renvoie minuit local de la prochaine date anniversaire", () => {
    // Décès le 7 décembre 2026 à midi = 27 kislev 5787.
    const death = sbh("2026-12-07T12:00");
    const next = nextYahrzeit(death, sbh("2027-01-01T00:00"));
    expect(next).toBe(
      localMidnight(localDateFromFixed(fixedFromHebrew(5788, KISLEV, 27)), GUSTAVIA.timeZone),
    );
    expect(hebrewFromFixed(fixedFromLocalDate(ymd(next)))).toEqual({ year: 5788, month: KISLEV, day: 27 });
    // Le jour même compte encore.
    expect(nextYahrzeit(death, next + 3_600_000)).toBe(next);
    expect(ymd(nextYahrzeit(death, next + 86_400_000))).toBe(
      localDateFromFixed(fixedFromHebrew(5789, KISLEV, 27)),
    );
  });

  it("compte un décès après le coucher du soleil pour le lendemain hébraïque", () => {
    const next = nextYahrzeit(sbh("2026-12-07T20:00"), sbh("2027-01-01T00:00"));
    expect(hebrewFromFixed(fixedFromLocalDate(ymd(next))).day).toBe(28);
  });

  it("Adar d'une année simple : Adar I les années embolismiques", () => {
    // 10 Adar 5786 (année simple) → 10 Adar I 5787.
    const death = localMidnight(localDateFromFixed(fixedFromHebrew(5786, ADAR, 10)), GUSTAVIA.timeZone);
    const next = nextYahrzeit(death + 12 * 3_600_000, death + 86_400_000);
    expect(hebrewFromFixed(fixedFromLocalDate(ymd(next)))).toEqual({ year: 5787, month: ADAR, day: 10 });
  });

  it("Adar II : Adar les années simples", () => {
    const death = localMidnight(localDateFromFixed(fixedFromHebrew(5787, ADAR_II, 5)), GUSTAVIA.timeZone);
    const next = nextYahrzeit(death + 12 * 3_600_000, death + 86_400_000);
    expect(hebrewFromFixed(fixedFromLocalDate(ymd(next)))).toEqual({ year: 5788, month: ADAR, day: 5 });
  });

  it("30 Hechvan : le 29 si l'année suivante n'a pas de 30 Hechvan", () => {
    // Trouver une année avec 30 Hechvan suivie d'une année sans.
    let y = 5780;
    while (!(daysIn(y, HESHVAN) === 30 && daysIn(y + 1, HESHVAN) === 29)) y++;
    const death = localMidnight(localDateFromFixed(fixedFromHebrew(y, HESHVAN, 30)), GUSTAVIA.timeZone);
    const next = nextYahrzeit(death + 12 * 3_600_000, death + 86_400_000);
    expect(hebrewFromFixed(fixedFromLocalDate(ymd(next)))).toEqual({ year: y + 1, month: HESHVAN, day: 29 });
  });

  it("reste cohérent avec un décès de Nissan et de Tichri", () => {
    for (const [month, day] of [
      [NISAN, 3],
      [TISHRI, 20],
    ] as const) {
      const death = localMidnight(localDateFromFixed(fixedFromHebrew(5780, month, day)), GUSTAVIA.timeZone);
      const next = nextYahrzeit(death + 12 * 3_600_000, sbh("2027-06-01T00:00"));
      const h = hebrewFromFixed(fixedFromLocalDate(ymd(next)));
      expect([h.month, h.day]).toEqual([month, day]);
      expect(next).toBeGreaterThanOrEqual(localMidnight("2027-06-01", GUSTAVIA.timeZone));
    }
  });
});

function daysIn(year: number, month: number): number {
  return fixedFromHebrew(year, month + 1, 1) - fixedFromHebrew(year, month, 1);
}

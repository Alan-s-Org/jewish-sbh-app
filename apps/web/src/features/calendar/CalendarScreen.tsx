import { holidays, shabbatTimes } from "@sbh/shared/calendar";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useSession } from "../../app/session";
import { Card, Pill, Screen } from "../../app/ui/kit";
import { formatDay, formatShortDate, formatTime } from "../../lib/format";

const WEEK = 7 * 24 * 60 * 60 * 1000;
const SHABBATS = 8;

function upcoming(now: number) {
  const year = new Date(now).getUTCFullYear();
  const all = [...holidays(year - 1), ...holidays(year), ...holidays(year + 1)];
  return all.filter((h) => h.endsAt >= now).slice(0, 9);
}

function nextShabbats(now: number) {
  const out = [];
  const seen = new Set<number>();
  for (let i = 0; out.length < SHABBATS && i < SHABBATS + 2; i++) {
    const s = shabbatTimes(now + i * WEEK);
    if (s.havdalah >= now && !seen.has(s.candleLighting)) {
      seen.add(s.candleLighting);
      out.push(s);
    }
  }
  return out;
}

/** Calendrier public : prochaines fêtes et prochains Shabbats à Gustavia (calculés dans l'app). */
export function CalendarScreen() {
  const { t, i18n } = useTranslation();
  const { status } = useSession();
  const lang = i18n.language.startsWith("en") ? "en" : "fr";
  // L'heure est figée à l'ouverture de l'écran.
  const now = useMemo(() => Date.now(), []);
  const shabbats = useMemo(() => nextShabbats(now), [now]);
  const feasts = useMemo(() => upcoming(now), [now]);
  return (
    <Screen
      title={t("calendar.title")}
      subtitle={t("calendar.subtitle")}
      back={status === "signedIn" ? "/more" : "/info"}
    >
      <Card>
        <h2 className="mb-2.5 text-lg">{t("calendar.shabbat")}</h2>
        <ul className="flex flex-col gap-2.5">
          {shabbats.map((s) => (
            <li key={s.candleLighting} className="flex items-baseline justify-between gap-3">
              <span className="font-semibold">{formatDay(s.candleLighting + 24 * 60 * 60 * 1000, lang)}</span>
              <span className="text-right text-sm text-mut tabular-nums">
                {t("calendar.candles", { time: formatTime(s.candleLighting, lang) })}
                {" · "}
                {t("calendar.havdalah", { time: formatTime(s.havdalah, lang) })}
              </span>
            </li>
          ))}
        </ul>
      </Card>

      <Card>
        <h2 className="mb-2.5 text-lg">{t("calendar.holidays")}</h2>
        <ul className="flex flex-col gap-3">
          {feasts.map((h) => (
            <li key={`${h.id}-${h.firstDay}`}>
              <div className="flex items-center justify-between gap-3">
                <span className="font-semibold">{t(`calendar.holiday.${h.id}`)}</span>
                {h.startsAt <= now && <Pill tone="corail">{t("calendar.today")}</Pill>}
              </div>
              <p className="text-sm text-mut">
                {t("calendar.range", {
                  from: formatShortDate(h.startsAt + 12 * 60 * 60 * 1000, lang),
                  to: formatShortDate(h.endsAt - 6 * 60 * 60 * 1000, lang),
                })}
                {" · "}
                {t("calendar.starts", { time: formatTime(h.startsAt, lang) })}
              </p>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-[13px] text-mut">{t("calendar.note")}</p>
      </Card>
    </Screen>
  );
}

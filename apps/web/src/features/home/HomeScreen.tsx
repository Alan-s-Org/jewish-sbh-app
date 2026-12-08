import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { useApiQuery } from "../../app/query";
import { useMe } from "../../app/session";
import { SeaArt } from "../../app/ui/icons";
import { Button, Card, DateBadge, Pill } from "../../app/ui/kit";
import { useErrorMessage } from "../../app/ui/states";
import { dateParts, formatDay, formatTime, pick } from "../../lib/format";
import { homeTimes } from "./calendar";

export function HomeScreen() {
  const { t, i18n } = useTranslation();
  const me = useMe();
  const lang = i18n.language.startsWith("en") ? "en" : "fr";
  // L'heure est figée à l'ouverture de l'écran.
  const now = useMemo(() => Date.now(), []);
  const times = useMemo(() => homeTimes(now, lang), [now, lang]);

  return (
    <div className="flex flex-col gap-3">
      <header>
        <h1 className="text-3xl">{t("home.hello", { name: me.name })}</h1>
        <p className="mt-1 text-sm text-mut">
          {formatDay(now, lang)}
          {times.hebrew && ` · ${times.hebrew}`}
        </p>
      </header>

      <ShabbatHero times={times} lang={lang} />

      {times.chanukahCandle !== null && (
        <Card className="flex items-center justify-between gap-3">
          <div>
            <p className="font-semibold">{t("home.chanukah")}</p>
            <p className="text-sm text-mut">{t("home.chanukahCandle", { count: times.chanukahCandle })}</p>
          </div>
          <Pill tone="corail">{t("home.chanukahNight", { n: times.chanukahCandle })}</Pill>
        </Card>
      )}

      <OpenCall lang={lang} />
      <Zmanim times={times} lang={lang} />
      <UpcomingEvents lang={lang} />
      <Announcements lang={lang} />
    </div>
  );
}

function ShabbatHero({ times, lang }: { times: ReturnType<typeof homeTimes>; lang: string }) {
  const { t } = useTranslation();
  const s = times.shabbat;
  return (
    <section
      className="relative overflow-hidden rounded-[22px] bg-lagon p-[18px] text-white"
      aria-label={t("home.shabbat")}
    >
      {s ? (
        <>
          <p className="text-[13px] opacity-85">
            {t("home.shabbatOf", { day: formatDay(s.candleLighting, lang) })}
          </p>
          <p className="my-1.5 font-serif text-[40px] leading-none tabular-nums">
            {formatTime(s.candleLighting, lang)}
          </p>
          <p>{t("home.candleLighting")}</p>
          <p className="mt-2 text-sm">{t("home.havdalah", { time: formatTime(s.havdalah, lang) })}</p>
        </>
      ) : (
        <>
          <p className="text-[13px] opacity-85">{t("home.shabbat")}</p>
          <p className="mt-2 max-w-[24ch]">{t("home.timesUnavailable")}</p>
        </>
      )}
      <SeaArt className="pointer-events-none absolute -right-2.5 -bottom-1.5 w-[170px] opacity-90" />
    </section>
  );
}

function Zmanim({ times, lang }: { times: ReturnType<typeof homeTimes>; lang: string }) {
  const { t } = useTranslation();
  const z = times.zmanim;
  return (
    <Card>
      <h2 className="mb-2.5 text-lg">{t("home.zmanimTitle")}</h2>
      {z ? (
        <dl className="grid grid-cols-[1fr_auto] gap-y-2 text-[15px]">
          {(
            [
              ["home.dawn", z.dawn],
              ["home.sunrise", z.sunrise],
              ["home.sunset", z.sunset],
              ["home.nightfall", z.nightfall],
            ] as const
          ).map(([k, v]) => (
            <div key={k} className="contents">
              <dt>{t(k)}</dt>
              <dd className="font-semibold tabular-nums">{formatTime(v, lang)}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="text-mut">{t("home.timesUnavailable")}</p>
      )}
      <p className="mt-2 text-[13px] text-mut">{t("home.zmanimPlace")}</p>
    </Card>
  );
}

function InlineError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const { t } = useTranslation();
  const message = useErrorMessage();
  return (
    <div className="flex items-center justify-between gap-3">
      <p role="alert" className="text-sm text-mut">
        {message(error)}
      </p>
      <Button variant="ghost" onClick={onRetry}>
        {t("common.retry")}
      </Button>
    </div>
  );
}

function SectionSkeleton() {
  const { t } = useTranslation();
  return (
    <div role="status" className="h-12 motion-safe:animate-pulse rounded-xl bg-app">
      <span className="sr-only">{t("common.loading")}</span>
    </div>
  );
}

/** Appel en cours sans réponse de ma part : mis en avant, lien vers l'appel. */
function OpenCall({ lang }: { lang: string }) {
  const { t } = useTranslation();
  const q = useApiQuery("calls.list");
  if (q.isPending) return null;
  if (q.isError) {
    return (
      <Card>
        <InlineError error={q.error} onRetry={() => void q.refetch()} />
      </Card>
    );
  }
  const call = q.data.calls.find((c) => c.status === "open" && c.myAnswer === null);
  if (!call) return null;
  const prayer = call.prayer === "other" ? (call.prayerLabel ?? "") : t(`home.prayer.${call.prayer}`);
  return (
    <Card className="border-2 border-corail">
      <p className="text-[13px] text-mut">{t("home.openCall")}</p>
      <p>
        <b>{prayer}</b> · {formatTime(call.startsAt, lang)} · {call.place}
      </p>
      <p className="mt-1 text-sm text-mut">{t("home.callCount", { count: call.yesCount })}</p>
      <Link
        to={`/calls/${call.id}`}
        className="mt-2.5 flex min-h-11 items-center justify-center rounded-xl border-[1.5px] border-line font-semibold text-ink no-underline"
      >
        {t("home.answer")}
      </Link>
    </Card>
  );
}

function UpcomingEvents({ lang }: { lang: string }) {
  const { t } = useTranslation();
  const q = useApiQuery("events.list");
  return (
    <Card>
      <div className="mb-1 flex items-baseline justify-between">
        <h2 className="text-lg">{t("home.eventsTitle")}</h2>
        <Link to="/events" className="font-medium text-lagon-ink text-sm">
          {t("home.seeAll")}
        </Link>
      </div>
      {q.isPending ? (
        <SectionSkeleton />
      ) : q.isError ? (
        <InlineError error={q.error} onRetry={() => void q.refetch()} />
      ) : q.data.events.length === 0 ? (
        <p className="text-mut">{t("home.noEvents")}</p>
      ) : (
        <ul>
          {q.data.events.slice(0, 3).map((e) => (
            <li key={e.id} className="border-line border-b last:border-b-0">
              <Link to={`/events/${e.id}`} className="flex items-center gap-3 py-2.5 text-ink no-underline">
                <DateBadge {...dateParts(e.startsAt, lang)} />
                <span className="min-w-0">
                  <span className="block font-semibold">{pick(e.title, lang)}</span>
                  <span className="block text-[13px] text-mut">
                    {formatTime(e.startsAt, lang)}
                    {e.place && ` · ${e.place}`}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function Announcements({ lang }: { lang: string }) {
  const { t } = useTranslation();
  const q = useApiQuery("announcements.list");
  return (
    <Card>
      <h2 className="mb-1 text-lg">{t("home.announcementsTitle")}</h2>
      {q.isPending ? (
        <SectionSkeleton />
      ) : q.isError ? (
        <InlineError error={q.error} onRetry={() => void q.refetch()} />
      ) : q.data.announcements.length === 0 ? (
        <p className="text-mut">{t("home.noAnnouncements")}</p>
      ) : (
        <ul>
          {q.data.announcements.slice(0, 3).map((a) => (
            <li key={a.id} className="border-line border-b py-2.5 last:border-b-0">
              <p className="whitespace-pre-line">{pick(a.body, lang)}</p>
              <p className="mt-0.5 text-[13px] text-mut">
                {a.author.name} · {formatDay(a.createdAt, lang)}
              </p>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

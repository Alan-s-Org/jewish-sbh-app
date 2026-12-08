import { useTranslation } from "react-i18next";
import { useSession } from "../../app/session";
import { Card, LinkButton, ListLink, Pill, Screen } from "../../app/ui/kit";
import { EmptyState, QueryState } from "../../app/ui/states";
import { pick } from "../../lib/format";
import { CONTACT } from "./contact";
import { usePages } from "./usePages";

/** Infos pratiques : contact du Rav, pages éditées par l'équipe, dons. */
export function InfoScreen() {
  const { t, i18n } = useTranslation();
  const pages = usePages("info");
  const { status } = useSession();
  return (
    <Screen
      title={t("info.title")}
      subtitle={t("info.subtitle")}
      back={status === "signedIn" ? "/more" : "/"}
    >
      <Card>
        <p className="font-semibold">{t("info.contactTitle")}</p>
        <p className="text-[13px] text-mut">{t("info.contactBody")}</p>
        <div className="mt-2.5 flex gap-2">
          <LinkButton href={CONTACT.whatsapp} variant="primary" className="flex-1">
            {t("info.whatsapp")}
          </LinkButton>
          <LinkButton href={`tel:${CONTACT.phone}`} className="flex-1">
            {t("info.call")}
          </LinkButton>
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <LinkButton href={`mailto:${CONTACT.email}`}>{t("info.email")}</LinkButton>
          <LinkButton href={CONTACT.map}>{t("info.map")}</LinkButton>
          <LinkButton href={CONTACT.facebook}>{t("info.facebook")}</LinkButton>
          <LinkButton href={CONTACT.instagram}>{t("info.instagram")}</LinkButton>
        </div>
        <p className="mt-1.5 text-[13px] text-mut tabular-nums">{CONTACT.phoneDisplay}</p>
      </Card>

      <Card className="py-1">
        <ListLink to="/photos" title={t("info.photos")} subtitle={t("more.photosHint")} />
        <ListLink to="/calendar" title={t("info.calendar")} subtitle={t("more.calendarHint")} />
      </Card>

      <QueryState
        query={pages}
        isEmpty={(d) => d.pages.length === 0}
        empty={<EmptyState title={t("info.empty")} />}
      >
        {(d) => (
          <Card className="py-1">
            {d.pages.map((p) => (
              <ListLink
                key={p.slug}
                to={`/info/${p.slug}`}
                title={pick(p.title, i18n.language)}
                aside={p.reviewStatus === "to_review" ? <Pill tone="mut">{t("common.toReview")}</Pill> : null}
              />
            ))}
          </Card>
        )}
      </QueryState>

      <Card className="flex items-center justify-between gap-3">
        <div>
          <p className="font-semibold">{t("info.donateTitle")}</p>
          <p className="text-[13px] text-mut">{t("info.donateBody")}</p>
        </div>
        <LinkButton href={CONTACT.donate} variant="primary">
          {t("info.donate")}
        </LinkButton>
      </Card>
    </Screen>
  );
}

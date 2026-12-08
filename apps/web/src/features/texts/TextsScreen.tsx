import { useTranslation } from "react-i18next";
import { BookIcon } from "../../app/ui/icons";
import { Card, ListLink, Pill, Screen } from "../../app/ui/kit";
import { EmptyState, QueryState } from "../../app/ui/states";
import { pick } from "../../lib/format";
import { usePages } from "../info/usePages";

/** Textes de prière : hébreu, phonétique, traduction. Lisibles hors ligne. */
export function TextsScreen() {
  const { t, i18n } = useTranslation();
  const pages = usePages("text");
  return (
    <Screen title={t("texts.title")} subtitle={t("texts.subtitle")} back="/more">
      <QueryState
        query={pages}
        isEmpty={(d) => d.pages.length === 0}
        empty={<EmptyState title={t("texts.empty")} />}
      >
        {(d) => (
          <Card className="py-1">
            {d.pages.map((p) => (
              <ListLink
                key={p.slug}
                to={`/texts/${p.slug}`}
                icon={<BookIcon />}
                title={pick(p.title, i18n.language)}
                aside={p.reviewStatus === "to_review" ? <Pill tone="mut">{t("common.toReview")}</Pill> : null}
              />
            ))}
          </Card>
        )}
      </QueryState>
      <p className="text-[13px] text-mut">{t("texts.offline")}</p>
    </Screen>
  );
}

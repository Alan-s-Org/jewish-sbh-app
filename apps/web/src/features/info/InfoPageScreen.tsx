import { useTranslation } from "react-i18next";
import { useParams } from "react-router";
import { Card, Pill, Screen } from "../../app/ui/kit";
import { Markdown } from "../../app/ui/Markdown";
import { EmptyState, QueryState } from "../../app/ui/states";
import { pick } from "../../lib/format";
import { usePages } from "./usePages";

export function InfoPageScreen() {
  const { slug } = useParams();
  const { t, i18n } = useTranslation();
  const pages = usePages("info");
  const page = pages.data?.pages.find((p) => p.slug === slug);
  return (
    <QueryState
      query={pages}
      isEmpty={() => !page}
      empty={
        <Screen title={t("info.title")} back="/info">
          <EmptyState title={t("info.notFound")} />
        </Screen>
      }
    >
      {() =>
        page && (
          <Screen title={pick(page.title, i18n.language)} back="/info">
            {page.reviewStatus === "to_review" && (
              <div>
                <Pill tone="mut">{t("common.toReview")}</Pill>
              </div>
            )}
            <Card>
              <Markdown source={pick(page.body, i18n.language)} />
            </Card>
          </Screen>
        )
      }
    </QueryState>
  );
}

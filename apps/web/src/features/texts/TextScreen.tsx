import { useTranslation } from "react-i18next";
import { useParams } from "react-router";
import { Card, Pill, Screen } from "../../app/ui/kit";
import { Markdown } from "../../app/ui/Markdown";
import { EmptyState, QueryState } from "../../app/ui/states";
import { pick } from "../../lib/format";
import { usePages } from "../info/usePages";

export function TextScreen() {
  const { slug } = useParams();
  const { t, i18n } = useTranslation();
  const pages = usePages("text");
  const page = pages.data?.pages.find((p) => p.slug === slug);
  return (
    <QueryState
      query={pages}
      isEmpty={() => !page}
      empty={
        <Screen title={t("texts.title")} back="/texts">
          <EmptyState title={t("texts.notFound")} />
        </Screen>
      }
    >
      {() =>
        page && (
          <Screen title={pick(page.title, i18n.language)} back="/texts">
            {page.reviewStatus === "to_review" && (
              <div>
                <Pill tone="mut">{t("texts.toReviewLong")}</Pill>
              </div>
            )}
            {page.hebrew && (
              <Card>
                <h2 className="mb-2 font-sans text-[13px] text-mut uppercase tracking-wide">
                  {t("texts.hebrew")}
                </h2>
                <p
                  dir="rtl"
                  lang="he"
                  className="whitespace-pre-line text-right font-serif text-2xl leading-loose"
                >
                  {page.hebrew}
                </p>
              </Card>
            )}
            {page.phonetic && (
              <Card>
                <h2 className="mb-2 font-sans text-[13px] text-mut uppercase tracking-wide">
                  {t("texts.phonetic")}
                </h2>
                <p className="whitespace-pre-line text-lg leading-relaxed">{page.phonetic}</p>
              </Card>
            )}
            <Card>
              <h2 className="mb-2 font-sans text-[13px] text-mut uppercase tracking-wide">
                {t("texts.translation")}
              </h2>
              {/* Markdown : la note « _Texte à relire par le Rav._ » s'affiche en italique. */}
              <Markdown source={pick(page.body, i18n.language)} />
            </Card>
          </Screen>
        )
      }
    </QueryState>
  );
}

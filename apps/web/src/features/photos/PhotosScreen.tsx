import { useTranslation } from "react-i18next";
import { useSession } from "../../app/session";
import { Card, ListLink, Screen } from "../../app/ui/kit";
import { ALBUMS, imageUrl } from "./albums";

/** Liste des albums du site (événements passés, inauguration du Sefer Torah, dernières photos). */
export function PhotosScreen() {
  const { t } = useTranslation();
  const { status } = useSession();
  return (
    <Screen
      title={t("photos.title")}
      subtitle={t("photos.subtitle")}
      back={status === "signedIn" ? "/more" : "/info"}
    >
      <Card className="py-1">
        {ALBUMS.map((a) => (
          <ListLink
            key={a.slug}
            to={`/photos/${a.slug}`}
            icon={
              <img
                src={imageUrl(a.photos[0]?.[1] ?? "")}
                alt=""
                loading="lazy"
                className="size-12 rounded-lg object-cover"
              />
            }
            title={t(a.titleKey)}
            subtitle={t("photos.count", { count: a.photos.length })}
          />
        ))}
      </Card>
    </Screen>
  );
}

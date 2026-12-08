import { useTranslation } from "react-i18next";
import { useSession } from "./session";
import { BookIcon, InfoIcon, LogoutIcon, ShieldIcon, UserIcon } from "./ui/icons";
import { Card, ListLink, Screen } from "./ui/kit";

/** Onglet Plus : Infos, Textes, Profil, et Espace admin pour l'équipe. */
export function MoreScreen() {
  const { t } = useTranslation();
  const { me, signOut } = useSession();
  return (
    <Screen title={t("more.title")}>
      <Card className="py-1">
        <ListLink to="/info" icon={<InfoIcon />} title={t("info.title")} subtitle={t("more.infoHint")} />
        <ListLink
          to="/photos"
          icon={<InfoIcon />}
          title={t("photos.title")}
          subtitle={t("more.photosHint")}
        />
        <ListLink
          to="/calendar"
          icon={<BookIcon />}
          title={t("calendar.title")}
          subtitle={t("more.calendarHint")}
        />
        <ListLink to="/texts" icon={<BookIcon />} title={t("texts.title")} subtitle={t("more.textsHint")} />
        <ListLink to="/profile" icon={<UserIcon />} title={t("more.profile")} subtitle={me?.name} />
        {me?.isTeam && (
          <ListLink
            to="/admin"
            icon={<ShieldIcon />}
            title={t("more.admin")}
            subtitle={t("more.adminHint")}
          />
        )}
      </Card>
      <button
        type="button"
        onClick={() => void signOut()}
        className="flex min-h-12 items-center gap-3 rounded-[18px] bg-card px-4 font-semibold text-corail-ink"
      >
        <LogoutIcon className="size-6" />
        {t("more.logout")}
      </button>
    </Screen>
  );
}

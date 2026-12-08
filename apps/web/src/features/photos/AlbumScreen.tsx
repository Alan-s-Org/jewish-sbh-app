import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useParams } from "react-router";
import { Card, LinkButton, Screen } from "../../app/ui/kit";
import { EmptyState } from "../../app/ui/states";
import { ALBUMS, imageUrl } from "./albums";

/** Un album : grille de miniatures, puis la photo en grand avec précédente / suivante. */
export function AlbumScreen() {
  const { slug } = useParams();
  const { t } = useTranslation();
  const album = ALBUMS.find((a) => a.slug === slug);
  const [open, setOpen] = useState<number | null>(null);
  const total = album?.photos.length ?? 0;

  const move = useCallback(
    (d: number) => setOpen((i) => (i === null ? i : (i + d + total) % total)),
    [total],
  );

  useEffect(() => {
    if (open === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
      if (e.key === "ArrowLeft") move(-1);
      if (e.key === "ArrowRight") move(1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, move]);

  if (!album) {
    return (
      <Screen title={t("photos.title")} back="/photos">
        <EmptyState title={t("photos.notFound")} />
      </Screen>
    );
  }
  const current = open === null ? null : album.photos[open];
  return (
    <Screen title={t(album.titleKey)} subtitle={t("photos.count", { count: total })} back="/photos">
      <Card>
        <ul className="grid grid-cols-3 gap-1.5">
          {album.photos.map(([, thumb], i) => (
            <li key={thumb}>
              <button
                type="button"
                onClick={() => setOpen(i)}
                aria-label={t("photos.open", { n: i + 1 })}
                className="block aspect-square w-full overflow-hidden rounded-lg bg-line"
              >
                <img src={imageUrl(thumb)} alt="" loading="lazy" className="size-full object-cover" />
              </button>
            </li>
          ))}
        </ul>
      </Card>
      <LinkButton href={album.siteUrl}>{t("photos.onSite")}</LinkButton>

      {current && open !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t("photos.photo", { n: open + 1, total })}
          className="fixed inset-0 z-50 flex flex-col bg-black/90 p-3 text-white"
        >
          <div className="flex items-center justify-between">
            <p className="text-sm tabular-nums">{t("photos.photo", { n: open + 1, total })}</p>
            <button
              type="button"
              onClick={() => setOpen(null)}
              className="min-h-11 rounded-lg px-3 font-semibold"
            >
              {t("photos.close")}
            </button>
          </div>
          <div className="grid min-h-0 flex-1 place-items-center">
            <img src={imageUrl(current[0])} alt="" className="max-h-full max-w-full object-contain" />
          </div>
          <div className="flex justify-between">
            <button type="button" onClick={() => move(-1)} className="min-h-12 rounded-lg px-4 font-semibold">
              {t("photos.prev")}
            </button>
            <button type="button" onClick={() => move(1)} className="min-h-12 rounded-lg px-4 font-semibold">
              {t("photos.next")}
            </button>
          </div>
        </div>
      )}
    </Screen>
  );
}

import { type ButtonHTMLAttributes, type ReactNode, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";
import { native } from "../../lib/native";
import { BackIcon, ChevronIcon } from "./icons";

/**
 * Composants de base, partagés par tous les écrans (lots F, G, H).
 * Couleurs : lagon, corail, card, app, ink, mut, line (voir index.css).
 */

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

/** Hauteur de la barre d'état (zone sûre du haut), mesurée avec un élément témoin. */
function safeAreaTop() {
  const probe = document.createElement("div");
  probe.style.cssText = "position:fixed;top:0;height:env(safe-area-inset-top);visibility:hidden";
  document.body.appendChild(probe);
  const h = probe.offsetHeight;
  probe.remove();
  return h;
}

/**
 * Écran : grand titre en Fraunces, sous-titre, contenu. `back` affiche un bouton retour.
 * Comme sur iOS, quand le grand titre sort par le haut, une barre fine et floutée prend le relais
 * avec le titre en petit (et le retour).
 */
export function Screen({
  title,
  subtitle,
  back,
  actions,
  children,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  back?: boolean | string;
  actions?: ReactNode;
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const titleRef = useRef<HTMLHeadingElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const [compact, setCompact] = useState(false);
  const chrome = native().chrome;
  useEffect(() => {
    const el = titleRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    // La barre fine prend le relais quand le grand titre est passé entièrement sous elle
    // (sa hauteur réelle inclut la zone de la barre d'état, variable selon l'appareil).
    // App iPhone : avec un retour, la barre native occupe le haut ; sans retour, elle est vide et le grand
    // titre est juste sous la barre d'état, donc il bascule quand il passe sous celle-ci.
    const barHeight = chrome
      ? back
        ? Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--chrome-top")) || 0
        : safeAreaTop()
      : (barRef.current?.offsetHeight ?? 0);
    const io = new IntersectionObserver(([e]) => setCompact(e ? !e.isIntersecting : false), {
      rootMargin: `-${barHeight}px 0px 0px 0px`,
    });
    io.observe(el);
    return () => io.disconnect();
  }, [chrome, back]);
  const goBack = () => (typeof back === "string" ? navigate(back) : navigate(-1));
  const goBackRef = useRef(goBack);
  goBackRef.current = goBack;

  // App iPhone : la barre de titre native affiche le titre et le retour (titre relu dans le h1 rendu).
  // biome-ignore lint/correctness/useExhaustiveDependencies: le titre change le texte du h1 lu ici.
  useEffect(() => {
    if (!chrome) return;
    chrome.setTitleBar({
      title: titleRef.current?.textContent ?? "",
      back: back ? t("common.back") : null,
      compact,
      visible: true,
    });
  }, [chrome, back, compact, title, t]);
  useEffect(() => {
    if (!chrome || !back) return;
    return chrome.onBack(() => goBackRef.current());
  }, [chrome, back]);
  useEffect(() => {
    if (!chrome) return;
    return () => chrome.setTitleBar({ title: "", back: null, compact: false, visible: true });
  }, [chrome]);

  if (chrome) {
    return (
      <div className="flex flex-col gap-3">
        {/* Place de la barre de titre native (retour), comme sur iOS au-dessus du grand titre. */}
        {back && <div aria-hidden className="h-8" />}
        <header className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 ref={titleRef} className="text-3xl break-words">
              {title}
            </h1>
            {subtitle && <p className="mt-1 text-sm text-mut">{subtitle}</p>}
          </div>
          {actions}
        </header>
        {children}
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      <div
        ref={barRef}
        aria-hidden={!compact}
        inert={!compact}
        className={cx(
          "fixed inset-x-0 top-0 z-30 border-line border-b bg-card/80 pt-[env(safe-area-inset-top)] backdrop-blur-xl backdrop-saturate-150 transition-opacity duration-200",
          compact ? "opacity-100" : "pointer-events-none opacity-0",
        )}
      >
        <div className="relative mx-auto flex h-11 max-w-lg items-center justify-center px-12">
          {back && (
            <button
              type="button"
              onClick={goBack}
              aria-label={t("common.back")}
              className="absolute left-1 flex h-11 items-center rounded-lg px-2 text-lagon-ink"
            >
              <BackIcon className="size-6" />
            </button>
          )}
          <span className="truncate font-semibold text-[17px]">{title}</span>
        </div>
      </div>
      {back && (
        <button
          type="button"
          onClick={goBack}
          className="-ml-2 flex min-h-11 w-fit items-center gap-1 rounded-lg px-2 font-medium text-lagon-ink"
        >
          <BackIcon className="size-5" />
          {t("common.back")}
        </button>
      )}
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 ref={titleRef} className="text-3xl break-words">
            {title}
          </h1>
          {subtitle && <p className="mt-1 text-sm text-mut">{subtitle}</p>}
        </div>
        {actions}
      </header>
      {children}
    </div>
  );
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <section className={cx("rounded-[18px] bg-card p-4 shadow-sm", className)}>{children}</section>;
}

type Variant = "primary" | "secondary" | "lagon" | "ghost" | "apple";

const variants: Record<Variant, string> = {
  primary: "bg-corail border-corail text-white",
  lagon: "bg-lagon border-lagon text-white",
  secondary: "bg-card border-line text-ink",
  ghost: "bg-transparent border-transparent text-lagon-ink",
  // Bouton « Se connecter avec Apple » : fond encre, texte de la couleur du fond de l'app.
  apple: "bg-ink border-ink text-app",
};

export function Button({
  variant = "secondary",
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      type="button"
      {...props}
      className={cx(
        "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border-[1.5px] px-4 font-semibold text-[15px] disabled:opacity-50",
        variants[variant],
        className,
      )}
    />
  );
}

/** Lien externe en forme de bouton (WhatsApp, téléphone, dons). */
export function LinkButton({
  href,
  variant = "secondary",
  className,
  children,
}: {
  href: string;
  variant?: Variant;
  className?: string;
  children: ReactNode;
}) {
  const external = /^https?:/.test(href);
  return (
    <a
      href={href}
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      className={cx(
        "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border-[1.5px] px-4 font-semibold text-[15px] no-underline",
        variants[variant],
        className,
      )}
    >
      {children}
    </a>
  );
}

export function Pill({
  tone = "lagon",
  children,
}: {
  tone?: "lagon" | "corail" | "mut";
  children: ReactNode;
}) {
  const tones = {
    lagon: "bg-lagon-soft text-lagon-ink",
    corail: "bg-corail-soft text-corail-ink",
    mut: "bg-line text-mut",
  };
  return (
    <span
      className={cx("inline-block shrink-0 rounded-full px-2.5 py-0.5 font-semibold text-xs", tones[tone])}
    >
      {children}
    </span>
  );
}

/** Ligne de liste cliquable avec chevron. */
export function ListLink({
  to,
  icon,
  title,
  subtitle,
  aside,
}: {
  to: string;
  icon?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  aside?: ReactNode;
}) {
  return (
    <Link
      to={to}
      className="flex min-h-14 items-center gap-3 border-line border-b py-2.5 text-ink no-underline last:border-b-0"
    >
      {icon && <span className="text-lagon-ink [&>svg]:size-6">{icon}</span>}
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{title}</span>
        {subtitle && <span className="block text-sm text-mut">{subtitle}</span>}
      </span>
      {aside}
      <ChevronIcon className="size-5 shrink-0 text-mut" />
    </Link>
  );
}

/** Pastille de date des listes d'événements. */
export function DateBadge({ day, month }: { day: string; month: string }) {
  return (
    <div className="w-13 shrink-0 rounded-xl bg-lagon-soft py-1.5 text-center font-bold text-lagon-ink leading-tight">
      <span className="block font-serif text-[22px]">{day}</span>
      <span className="text-sm">{month}</span>
    </div>
  );
}

export function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string | null;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1">
      {/* biome-ignore lint/a11y/noLabelWithoutControl: le contrôle est passé en enfant. */}
      <label className="flex flex-col gap-1">
        <span className="text-sm text-mut">{label}</span>
        {children}
      </label>
      {hint && !error && <span className="text-xs text-mut">{hint}</span>}
      {error && (
        <span role="alert" className="text-sm text-corail-ink">
          {error}
        </span>
      )}
    </div>
  );
}

export const inputClass =
  "min-h-11 w-full rounded-xl border-[1.5px] border-line bg-app px-3 text-base text-ink placeholder:text-mut";

export function Checkbox({
  checked,
  onChange,
  label,
  hint,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  hint?: string;
}) {
  return (
    <label className="flex min-h-11 items-start gap-3 py-1">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 size-5 shrink-0 accent-lagon"
      />
      <span>
        <span className="block">{label}</span>
        {hint && <span className="block text-sm text-mut">{hint}</span>}
      </span>
    </label>
  );
}

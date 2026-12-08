import type { Role } from "@sbh/shared";
import { type FormEvent, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { useSession } from "../../app/session";
import { AppleIcon, SeaArt } from "../../app/ui/icons";
import { Button, Card, Field, inputClass } from "../../app/ui/kit";
import { useErrorMessage } from "../../app/ui/states";
import { api } from "../../lib/api";
import { native } from "../../lib/native";

/** Connexion de test visible en développement, en mode MSW, ou avec VITE_DEV_AUTH=1. */
export const devAuthEnabled = () =>
  import.meta.env.DEV || import.meta.env.VITE_MOCK === "1" || import.meta.env.VITE_DEV_AUTH === "1";

export function LoginScreen() {
  const { t, i18n } = useTranslation();
  const { signIn } = useSession();
  const errorMessage = useErrorMessage();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const lang = i18n.language.startsWith("en") ? "en" : "fr";
  const apple = native().appleSignIn;

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      // Fenêtre Apple fermée par l'utilisateur : pas de message.
      if ((e as Error)?.name !== "AbortError") setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  function appleLogin() {
    if (!apple) return;
    void run(async () => {
      const cred = await apple();
      await signIn(await api("auth.apple", { body: { ...cred, lang } }));
    });
  }

  function devLogin(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const name = String(form.get("name") ?? "").trim();
    const role = String(form.get("role") ?? "member") as Role;
    if (!name) {
      setError(t("auth.nameRequired"));
      return;
    }
    void run(async () => {
      await signIn(await api("auth.dev", { body: { name, role, lang } }));
    });
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center gap-5 px-4 pt-[max(2.5rem,env(safe-area-inset-top))] pb-[max(2.5rem,env(safe-area-inset-bottom))]">
      <section className="relative overflow-hidden rounded-[22px] bg-lagon p-6 pb-16 text-white">
        <p className="text-sm opacity-85">{t("auth.kicker")}</p>
        <h1 className="mt-1 text-4xl">{t("app.name")}</h1>
        <p className="mt-2 max-w-[28ch]">{t("auth.tagline")}</p>
        <SeaArt className="absolute -right-2 -bottom-1.5 w-44" />
      </section>

      {apple ? (
        <Button variant="apple" onClick={appleLogin} disabled={busy}>
          <AppleIcon className="size-5" />
          {t("auth.apple")}
        </Button>
      ) : (
        !devAuthEnabled() && (
          <Card>
            <p className="text-mut">{t("auth.useIphone")}</p>
          </Card>
        )
      )}

      {devAuthEnabled() && (
        <form onSubmit={devLogin} className="flex flex-col gap-3 rounded-[18px] bg-card p-4 shadow-sm">
          <h2 className="text-lg">{t("auth.devTitle")}</h2>
          <Field label={t("auth.name")}>
            <input name="name" autoComplete="given-name" className={inputClass} />
          </Field>
          <Field label={t("auth.role")}>
            <select name="role" defaultValue="member" className={inputClass}>
              <option value="member">{t("auth.roleMember")}</option>
              <option value="admin">{t("auth.roleAdmin")}</option>
              <option value="rav">{t("auth.roleRav")}</option>
            </select>
          </Field>
          <Button type="submit" variant="lagon" disabled={busy}>
            {t("auth.devSubmit")}
          </Button>
        </form>
      )}

      {error && (
        <p role="alert" className="text-center text-corail-ink">
          {error}
        </p>
      )}
      <Link to="/info" className="text-center font-semibold text-lagon-ink">
        {t("auth.publicInfo")}
      </Link>
      <p className="text-center text-xs text-mut">{t("auth.privacy")}</p>
    </main>
  );
}

import type { Me } from "@sbh/shared";
import { type FormEvent, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { api, session } from "./lib/api";

/**
 * Coquille de l'app (Lot 0) : connexion de test et profil.
 * Le Lot F remplace cet écran par la navigation à onglets de la maquette.
 */
export function App() {
  const { t, i18n } = useTranslation();
  const [me, setMe] = useState<Me | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!session.get()) return;
    api("me.get")
      .then(setMe)
      .catch(() => setMe(null));
  }, []);

  useEffect(() => {
    if (me) void i18n.changeLanguage(me.lang);
  }, [me, i18n]);

  async function devLogin(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const name = String(new FormData(e.currentTarget).get("name") ?? "").trim();
    if (!name) return;
    try {
      const r = await api("auth.dev", { body: { name } });
      session.set(r.token);
      setMe(r.me);
      setError(null);
    } catch {
      setError(t("error.generic"));
    }
  }

  async function logout() {
    await api("auth.logout").catch(() => undefined);
    session.clear();
    setMe(null);
  }

  return (
    <main className="mx-auto flex max-w-md flex-col gap-6 p-6">
      <h1 className="font-serif text-3xl">{t("app.name")}</h1>
      {me ? (
        <section className="flex flex-col gap-3 rounded-2xl bg-white p-5 shadow-sm">
          <p className="text-lg">{t("me.hello", { name: me.name })}</p>
          {me.isTeam && (
            <span className="w-fit rounded-full bg-corail text-white px-3 py-1 text-sm">{t("me.team")}</span>
          )}
          <button type="button" className="text-left underline" onClick={logout}>
            {t("me.logout")}
          </button>
        </section>
      ) : (
        <form onSubmit={devLogin} className="flex flex-col gap-3 rounded-2xl bg-white p-5 shadow-sm">
          <h2 className="text-xl">{t("login.title")}</h2>
          <label className="flex flex-col gap-1">
            {t("login.name")}
            <input name="name" className="rounded-lg border border-ink/20 px-3 py-2" />
          </label>
          <button type="submit" className="rounded-lg bg-lagon px-4 py-2 text-white">
            {t("login.dev")}
          </button>
          {error && <p className="text-red-700">{error}</p>}
        </form>
      )}
    </main>
  );
}

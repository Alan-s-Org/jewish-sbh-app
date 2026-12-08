import { UpdateMe } from "@sbh/shared";
import { type FormEvent, useState } from "react";
import { useTranslation } from "react-i18next";
import { useSession } from "../../app/session";
import { Button, Checkbox, Field, inputClass } from "../../app/ui/kit";
import { useErrorMessage } from "../../app/ui/states";
import { api } from "../../lib/api";

/** Première ouverture : prénom, téléphone, résident, accord pour l'annuaire. */
export function OnboardingScreen() {
  const { t, i18n } = useTranslation();
  const { me, setMe, signOut } = useSession();
  const errorMessage = useErrorMessage();
  const [name, setName] = useState(me?.name ?? "");
  const [phone, setPhone] = useState(me?.phone ?? "");
  const [resident, setResident] = useState(me?.resident ?? false);
  const [consent, setConsent] = useState(me?.directoryConsent ?? false);
  const [errors, setErrors] = useState<{ name?: string; phone?: string; form?: string }>({});
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const body = {
      name: name.trim(),
      phone: phone.trim() === "" ? null : phone.trim(),
      resident,
      directoryConsent: consent,
      lang: i18n.language.startsWith("en") ? ("en" as const) : ("fr" as const),
    };
    const check = UpdateMe.safeParse(body);
    const next: typeof errors = {};
    if (!body.name) next.name = t("onboarding.nameRequired");
    if (!check.success && check.error.issues.some((i) => i.path[0] === "phone"))
      next.phone = t("onboarding.phoneInvalid");
    setErrors(next);
    if (next.name || next.phone) return;
    setBusy(true);
    try {
      setMe(await api("me.update", { body }));
    } catch (err) {
      setErrors({ form: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col gap-4 px-4 pt-[max(2.5rem,env(safe-area-inset-top))] pb-[max(2.5rem,env(safe-area-inset-bottom))]">
      <h1 className="text-3xl">{t("onboarding.title")}</h1>
      <p className="text-mut">{t("onboarding.intro")}</p>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4 rounded-[18px] bg-card p-4 shadow-sm">
        <Field label={t("onboarding.name")} error={errors.name}>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoComplete="given-name"
            maxLength={60}
            className={inputClass}
          />
        </Field>
        <Field label={t("onboarding.phone")} hint={t("onboarding.phoneHint")} error={errors.phone}>
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            type="tel"
            autoComplete="tel"
            inputMode="tel"
            className={inputClass}
          />
        </Field>
        <Checkbox
          checked={resident}
          onChange={setResident}
          label={t("onboarding.resident")}
          hint={t("onboarding.residentHint")}
        />
        <Checkbox
          checked={consent}
          onChange={setConsent}
          label={t("onboarding.consent")}
          hint={t("onboarding.consentHint")}
        />
        {errors.form && (
          <p role="alert" className="text-corail-ink">
            {errors.form}
          </p>
        )}
        <Button type="submit" variant="primary" disabled={busy}>
          {t("onboarding.submit")}
        </Button>
      </form>
      <button type="button" onClick={() => void signOut()} className="min-h-11 text-mut underline">
        {t("onboarding.cancel")}
      </button>
    </main>
  );
}

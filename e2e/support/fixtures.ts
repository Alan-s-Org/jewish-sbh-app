import { type APIRequestContext, test as base, expect, type Page } from "@playwright/test";
import { target } from "./target";

export { expect };

type Role = "member" | "admin" | "rav";

/** Vrai quand une vraie API répond (cibles `stack` et `remote`). */
export const hasApi = target.apiUrl !== null;

/** URL d'une route de l'API. À n'appeler que si `hasApi`. */
export function apiUrl(path: string) {
  if (!target.apiUrl) throw new Error("Pas d'API avec E2E_TARGET=mock");
  return `${target.apiUrl}${path}`;
}

export const bearer = (token: string) => ({ authorization: `Bearer ${token}` });

/** Connexion de test par l'API (POST /auth/dev). Le même prénom retrouve toujours le même compte. */
export async function devLogin(request: APIRequestContext, name: string, role: Role = "member") {
  const res = await request.post(apiUrl("/auth/dev"), { data: { name, role, lang: "fr" } });
  expect(res.status(), "POST /auth/dev : la connexion de test doit être active (DEV_AUTH=1)").toBe(200);
  return (await res.json()) as {
    token: string;
    me: { id: string; name: string; role: Role; isTeam: boolean };
  };
}

/** Salutation de l'écran d'accueil, en français ou en anglais. */
export const greeting = (name: string) => new RegExp(`(Bonjour|Chalom|Hello|Shalom) ${name}`);

/** Connexion de test par l'écran de l'app, comme le ferait un testeur. */
export async function signIn(page: Page, name: string) {
  await page.goto("/");
  const field = page.getByLabel(/^(Prénom|First name)$/);
  await field.fill(name);
  await field.press("Enter");
  await expect(page.getByText(greeting(name))).toBeVisible();
}

/**
 * `test` du projet : en plus de Playwright, un test échoue si la page lève une exception JavaScript
 * non rattrapée (écran blanc, erreur de rendu).
 */
export const test = base.extend<{ pageErrors: Error[] }>({
  pageErrors: [
    async ({ page }, use) => {
      const errors: Error[] = [];
      page.on("pageerror", (e) => errors.push(e));
      await use(errors);
      expect(errors, "exceptions JavaScript dans la page").toEqual([]);
    },
    { auto: true },
  ],
});

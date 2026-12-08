import {
  type APIRequestContext,
  type BrowserContext,
  test as base,
  expect,
  type Page,
} from "@playwright/test";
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

const origin = (url: string | null) => (url ? new URL(url).origin : null);
const targetOrigins = new Set([origin(target.webUrl), origin(target.apiUrl)]);

/** Vrai quand l'app web et l'API ont la même adresse (staging) : il n'y a alors pas de CORS entre elles. */
export const sameOrigin = origin(target.webUrl) === origin(target.apiUrl);

/**
 * Cible derrière Cloudflare Access : joint le jeton de service aux requêtes du navigateur vers la cible,
 * et à elles seules (l'app charge aussi des polices chez un tiers, qui ne doit pas recevoir le jeton).
 * À appeler sur un contexte créé à la main ; celui de la fixture `context` l'a déjà.
 */
export async function throughAccess(context: BrowserContext) {
  const access = target.access;
  if (!access) return;
  await context.route(
    (url) => targetOrigins.has(url.origin),
    (route) => route.continue({ headers: { ...route.request().headers(), ...access } }),
  );
}

/**
 * `test` du projet : en plus de Playwright, un test échoue si la page lève une exception JavaScript
 * non rattrapée (écran blanc, erreur de rendu). Derrière Cloudflare Access, le navigateur et `request`
 * portent le jeton de service.
 */
export const test = base.extend<{ pageErrors: Error[] }>({
  context: async ({ context }, use) => {
    await throughAccess(context);
    await use(context);
  },
  request: async ({ request, playwright }, use) => {
    if (!target.access) return use(request);
    const withAccess = await playwright.request.newContext({ extraHTTPHeaders: target.access });
    await use(withAccess);
    await withAccess.dispose();
  },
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

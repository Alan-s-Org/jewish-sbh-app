import { expect, greeting, signIn, test, throughAccess } from "../support/fixtures";

// L'app web dans un navigateur, au gabarit d'un téléphone. Ces parcours valent pour les trois cibles :
// pile complète locale, faux serveur MSW, staging.
test.describe("App web", () => {
  test("s'ouvre sur l'écran de connexion", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle("Chabad St Barth");
    await expect(page.getByRole("heading", { name: "Chabad St Barth" })).toBeVisible();
    await expect(page.getByLabel("Prénom")).toBeVisible();
  });

  test("suit la langue du téléphone", async ({ browser }) => {
    const context = await browser.newContext({ locale: "en-US" });
    await throughAccess(context);
    const page = await context.newPage();
    await page.goto("/");
    await expect(page.getByLabel("First name")).toBeVisible();
    await context.close();
  });

  test("sert l'app pour un lien profond", async ({ page }) => {
    const res = await page.goto("/calls/0193a000-0000-7000-8000-000000000201");
    expect(res?.status()).toBe(200);
    await expect(page.getByRole("heading", { name: "Chabad St Barth" })).toBeVisible();
  });

  test("connecte un membre et garde sa session après rechargement", async ({ page }) => {
    await signIn(page, "David");
    await page.reload();
    await expect(page.getByText(greeting("David"))).toBeVisible();
    await expect(page.getByLabel("Prénom")).toHaveCount(0);
  });
});

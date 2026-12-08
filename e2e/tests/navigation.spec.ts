import { expect, signIn, test } from "../support/fixtures";

// La barre d'onglets arrive avec le Lot F. Tant qu'il n'est pas fusionné, l'app n'a qu'un écran :
// les branches « sans barre d'onglets » ci-dessous sont à retirer ensuite.
test.describe("Navigation", () => {
  test("passe d'un onglet à l'autre", async ({ page }) => {
    await signIn(page, "David");
    const nav = page.getByRole("navigation", { name: "Navigation principale" });
    test.skip((await nav.count()) === 0, "la barre d'onglets arrive avec le Lot F");

    for (const tab of ["Minyane", "Événements", "Demandes", "Plus", "Accueil"]) {
      const link = nav.getByRole("link", { name: tab });
      await link.click();
      await expect(link).toHaveAttribute("aria-current", "page");
    }
  });

  test("déconnecte et revient à l'écran de connexion", async ({ page }) => {
    await signIn(page, "David");
    const nav = page.getByRole("navigation", { name: "Navigation principale" });
    if ((await nav.count()) > 0) await nav.getByRole("link", { name: "Plus" }).click();

    await page.getByRole("button", { name: "Se déconnecter" }).click();
    await expect(page.getByLabel("Prénom")).toBeVisible();
    await page.reload();
    await expect(page.getByLabel("Prénom")).toBeVisible();
  });
});

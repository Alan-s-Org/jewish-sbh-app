import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { afterEach, describe, expect, it } from "vitest";
import { API_BASE } from "../src/lib/api";
import { registerNative, webStorage } from "../src/lib/native";
import { mockDb } from "../src/mocks/db";
import { server } from "../src/mocks/node";
import { renderApp, signInAs } from "./render";

afterEach(() => registerNative({ appleSignIn: undefined, getPosition: undefined, storage: webStorage }));

describe("connexion", () => {
  it("montre la connexion de test, puis l'accueil", async () => {
    const user = userEvent.setup();
    renderApp("/");
    await user.type(await screen.findByLabelText("Prénom"), "Sam");
    await user.click(screen.getByRole("button", { name: "Entrer" }));
    expect(await screen.findByRole("heading", { name: "Chalom Sam" })).toBeTruthy();
    expect(localStorage.getItem("sbh.token")).toMatch(/^mock\./);
  });

  it("garde le lien profond demandé pendant la connexion", async () => {
    const user = userEvent.setup();
    renderApp("/texts");
    await user.type(await screen.findByLabelText("Prénom"), "Sam");
    await user.click(screen.getByRole("button", { name: "Entrer" }));
    expect(await screen.findByRole("heading", { name: "Textes" })).toBeTruthy();
  });

  it("Sign in with Apple passe par la première ouverture", async () => {
    const user = userEvent.setup();
    registerNative({ appleSignIn: async () => ({ identityToken: "apple-token-for-tests-0001" }) });
    renderApp("/");
    await user.click(await screen.findByRole("button", { name: "Se connecter avec Apple" }));
    expect(await screen.findByRole("heading", { name: "Bienvenue" })).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Continuer" }));
    expect(await screen.findByText("Indiquez votre prénom.")).toBeTruthy();

    await user.type(screen.getByLabelText("Prénom"), "Rivka");
    await user.type(screen.getByLabelText("Téléphone (facultatif)"), "abc");
    await user.click(screen.getByRole("button", { name: "Continuer" }));
    expect(await screen.findByText("Ce numéro ne semble pas valide.")).toBeTruthy();

    await user.clear(screen.getByLabelText("Téléphone (facultatif)"));
    await user.type(screen.getByLabelText("Téléphone (facultatif)"), "+590 690 00 00 00");
    await user.click(screen.getByLabelText(/J'habite à St Barth/));
    await user.click(screen.getByLabelText(/Apparaître dans l'annuaire/));
    await user.click(screen.getByRole("button", { name: "Continuer" }));
    expect(await screen.findByRole("heading", { name: "Chalom Rivka" })).toBeTruthy();
    const saved = mockDb().users.find((u) => u.name === "Rivka");
    expect(saved).toMatchObject({ resident: true, directoryConsent: true, phone: "+590 690 00 00 00" });
  });

  it("envoie la position à l'ouverture quand le téléphone la donne", async () => {
    registerNative({ getPosition: async () => ({ lat: 17.9, lng: -62.85 }) });
    await signInAs("visitor", "Léa");
    renderApp("/");
    await screen.findByRole("heading", { name: "Chalom Léa" });
    await waitFor(() =>
      expect(mockDb().users.find((u) => u.name === "Léa")?.onIslandUntil).toBeGreaterThan(Date.now()),
    );
  });

  it("une session expirée renvoie à la connexion", async () => {
    await signInAs("david", "David");
    server.use(
      http.get(`${API_BASE}/me`, () =>
        HttpResponse.json({ error: { code: "unauthorized", message: "x" } }, { status: 401 }),
      ),
    );
    renderApp("/");
    expect(await screen.findByRole("button", { name: "Entrer" })).toBeTruthy();
  });
});

describe("navigation", () => {
  it("barre d'onglets : Accueil, Minyane, Événements, Demandes, Plus", async () => {
    await signInAs("david", "David");
    renderApp("/");
    const nav = await screen.findByRole("navigation", { name: "Navigation principale" });
    const labels = within(nav)
      .getAllByRole("link")
      .map((a) => a.textContent);
    expect(labels).toEqual(["Accueil", "Minyane", "Événements", "Demandes", "Plus"]);
    expect(within(nav).getByRole("link", { name: "Accueil" }).getAttribute("aria-current")).toBe("page");
  });

  it("un membre ne voit pas l'espace admin dans Plus", async () => {
    await signInAs("david", "David");
    renderApp("/more");
    await screen.findByRole("link", { name: /Infos/ });
    expect(screen.queryByRole("link", { name: /Espace admin/ })).toBeNull();
  });

  it("l'équipe voit l'espace admin, réservé côté app aussi", async () => {
    await signInAs("relay", "Yoni");
    renderApp("/more");
    expect(await screen.findByRole("link", { name: /Espace admin/ })).toBeTruthy();
  });

  it("les onglets des autres lots ont une place réservée", async () => {
    await signInAs("david", "David");
    renderApp("/minyan");
    expect(await screen.findByText("Bientôt disponible")).toBeTruthy();
  });

  it("un module de fonctionnalité ajoute ses routes sans toucher au routeur", async () => {
    await signInAs("david", "David");
    renderApp("/calls/abc", [{ routes: [{ path: "calls/:id", element: <p>écran appel</p> }] }]);
    expect(await screen.findByText("écran appel")).toBeTruthy();
  });

  it("adresse inconnue : page introuvable", async () => {
    await signInAs("david", "David");
    renderApp("/nulle-part");
    expect(await screen.findByRole("heading", { name: "Page introuvable" })).toBeTruthy();
  });

  it("l'app passe en anglais selon le profil", async () => {
    await signInAs("jacob", "Jacob");
    renderApp("/");
    expect(await screen.findByRole("heading", { name: "Shalom Jacob" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Events" })).toBeTruthy();
  });
});

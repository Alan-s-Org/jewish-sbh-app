import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { describe, expect, it, vi } from "vitest";
import { API_BASE } from "../src/lib/api";
import { ids, mockDb } from "../src/mocks/db";
import { server } from "../src/mocks/node";
import { renderApp, signInAs } from "./render";

const error500 = () => HttpResponse.json({ error: { code: "internal", message: "boom" } }, { status: 500 });

describe("accueil", () => {
  it("si le calendrier échoue, indique que les horaires arrivent", async () => {
    vi.resetModules();
    const fail = () => {
      throw new Error("calendrier indisponible");
    };
    vi.doMock("@sbh/shared/calendar", () => ({
      hebrewDate: fail,
      shabbatTimes: fail,
      sunTimes: fail,
      holidays: fail,
    }));
    const { renderApp: render2, signInAs: signIn2 } = await import("./render");
    await signIn2("visitor", "Léa");
    render2("/");
    await screen.findByRole("heading", { name: "Chalom Léa" });
    expect(screen.getAllByText("Les horaires ne sont pas encore disponibles.")).toHaveLength(2);
    vi.doUnmock("@sbh/shared/calendar");
    vi.resetModules();
  });

  it("met en avant l'appel sans réponse, les événements et les annonces", async () => {
    await signInAs("visitor", "Léa");
    renderApp("/");
    const answer = await screen.findByRole("link", { name: "Répondre" });
    expect(answer.getAttribute("href")).toBe(`/calls/${ids.call}`);
    expect(screen.getByText("6 personnes viennent sur 10")).toBeTruthy();
    expect(await screen.findByText("Dîner de Shabbat")).toBeTruthy();
    expect(await screen.findByText(/Allumage géant de la ménorah/)).toBeTruthy();
  });

  it("n'affiche pas l'appel auquel j'ai déjà répondu ; états vides", async () => {
    await signInAs("david", "David");
    mockDb().events = [];
    mockDb().announcements = [];
    renderApp("/");
    expect(await screen.findByText("Aucun événement prévu pour l'instant.")).toBeTruthy();
    expect(await screen.findByText("Pas d'annonce récente.")).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Répondre" })).toBeNull();
  });

  it("erreur d'une section : message et nouvel essai", async () => {
    await signInAs("david", "David");
    server.use(http.get(`${API_BASE}/events`, error500));
    renderApp("/");
    expect(await screen.findByText(/Le serveur a rencontré un problème/)).toBeTruthy();
    server.resetHandlers();
    await userEvent.setup().click(screen.getAllByRole("button", { name: "Réessayer" })[0] as HTMLElement);
    expect(await screen.findByText("Dîner de Shabbat")).toBeTruthy();
  });
});

describe("accueil avec le calendrier", () => {
  it("affiche allumage, havdala, zmanim et Hanoucca", async () => {
    vi.resetModules();
    const at = (h: number, m: number) => Date.UTC(2026, 11, 11, h + 4, m);
    vi.doMock("@sbh/shared/calendar", () => ({
      hebrewDate: () => ({ label: "1 tévet 5787" }),
      shabbatTimes: () => ({ candleLighting: at(17, 23), havdalah: at(18, 31) + 86_400_000 }),
      sunTimes: () => ({ dawn: at(5, 1), sunrise: at(6, 22), sunset: at(17, 41), nightfall: at(18, 4) }),
      holidays: () => [
        { id: "chanukah", startsAt: Date.now() - 2 * 86_400_000, endsAt: Date.now() + 5 * 86_400_000 },
      ],
    }));
    const { renderApp: render2, signInAs: signIn2 } = await import("./render");
    await signIn2("david", "David");
    render2("/");
    expect(await screen.findByText(/1 tévet 5787/)).toBeTruthy();
    expect(screen.getByText("17:23")).toBeTruthy();
    expect(screen.getByText("Havdala samedi à 18:31")).toBeTruthy();
    expect(screen.getByText("06:22")).toBeTruthy();
    expect(screen.getByText("Ce soir, on allume la 3e bougie")).toBeTruthy();
    expect(screen.getByText("Soir 3 sur 8")).toBeTruthy();
    vi.doUnmock("@sbh/shared/calendar");
  });
});

describe("infos", () => {
  it("liste les pages, ouvre une page en Markdown", async () => {
    const user = userEvent.setup();
    await signInAs("david", "David");
    renderApp("/info");
    expect((await screen.findByRole("link", { name: "WhatsApp" })).getAttribute("href")).toBe(
      "https://wa.me/590690712137",
    );
    await user.click(await screen.findByRole("link", { name: /Où trouver du casher/ }));
    expect(await screen.findByRole("heading", { name: "Épiceries" })).toBeTruthy();
    expect(screen.getByText("American Gourmet").tagName).toBe("STRONG");
  });

  it("état vide et état d'erreur", async () => {
    await signInAs("david", "David");
    mockDb().pages = [];
    const { unmount } = renderApp("/info");
    expect(await screen.findByText("Aucune page d'infos pour l'instant.")).toBeTruthy();
    unmount();
    // Sans copie gardée hors ligne, l'erreur s'affiche.
    localStorage.removeItem("sbh.cache.pages.info");
    server.use(http.get(`${API_BASE}/pages`, error500));
    renderApp("/info");
    expect(await screen.findByRole("button", { name: "Réessayer" })).toBeTruthy();
  });
});

describe("textes", () => {
  it("affiche hébreu, phonétique et traduction", async () => {
    await signInAs("david", "David");
    renderApp("/texts/kaddish");
    expect(await screen.findByRole("heading", { name: "Kaddish des endeuillés" })).toBeTruthy();
    expect(screen.getByText("יִתְגַּדַּל וְיִתְקַדַּשׁ שְׁמֵהּ רַבָּא").getAttribute("dir")).toBe("rtl");
    expect(screen.getByText("Yitgadal veyitkadach chemé raba.")).toBeTruthy();
    expect(screen.getByText("Texte à relire par le Rav")).toBeTruthy();
  });

  it("restent lisibles hors ligne une fois chargés", async () => {
    await signInAs("david", "David");
    const first = renderApp("/texts");
    await screen.findByRole("link", { name: /Kaddish des endeuillés/ });
    first.unmount();

    server.use(http.get(`${API_BASE}/pages`, () => HttpResponse.error()));
    renderApp("/texts/candle-blessing");
    expect(await screen.findByRole("heading", { name: "Allumage des bougies de Shabbat" })).toBeTruthy();
  });

  it("texte inconnu", async () => {
    await signInAs("david", "David");
    renderApp("/texts/inconnu");
    expect(await screen.findByText("Ce texte n'existe pas ou plus.")).toBeTruthy();
  });
});

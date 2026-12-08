import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { describe, expect, it } from "vitest";
import { queryKey } from "../src/app/query";
import { API_BASE } from "../src/lib/api";
import { localDate } from "../src/lib/format";
import { ids } from "../src/mocks/db";
import { server } from "../src/mocks/node";
import { renderApp, signInAs } from "./render";

describe("retours de relecture", () => {
  it("localDate donne AAAA-MM-JJ au fuseau de St Barth", () => {
    expect(localDate(Date.UTC(2026, 11, 8, 12))).toBe("2026-12-08");
    // 2 h UTC le 9 = 22 h le 8 à St Barth.
    expect(localDate(Date.UTC(2026, 11, 9, 2))).toBe("2026-12-08");
  });

  it("une session expirée vide le cache : le membre suivant ne voit pas les réponses du précédent", async () => {
    const user = userEvent.setup();
    await signInAs("david");
    const { client } = renderApp("/");
    await screen.findByRole("heading", { name: "Chalom David" });
    await screen.findByText("Dîner de Shabbat");
    expect(client.getQueryData(queryKey("calls.list"))).toBeTruthy();

    server.use(
      http.get(`${API_BASE}/events`, () =>
        HttpResponse.json({ error: { code: "unauthorized", message: "x" } }, { status: 401 }),
      ),
    );
    await client.refetchQueries({ queryKey: ["events.list"] }).catch(() => undefined);
    expect(await screen.findByRole("button", { name: "Entrer" })).toBeTruthy();
    expect(client.getQueryData(queryKey("calls.list"))).toBeUndefined();

    server.resetHandlers();
    await user.type(screen.getByLabelText("Prénom"), "Léa");
    await user.click(screen.getByRole("button", { name: "Entrer" }));
    // Léa n'a pas répondu : l'appel est mis en avant (David, lui, avait répondu).
    const answer = await screen.findByRole("link", { name: "Répondre" });
    expect(answer.getAttribute("href")).toBe(`/calls/${ids.call}`);
  });

  it("sans réseau, l'app s'ouvre avec le dernier profil et les textes gardés", async () => {
    await signInAs("david");
    const first = renderApp("/texts");
    await screen.findByRole("link", { name: /Kaddish des endeuillés/ });
    first.unmount();

    server.use(
      http.get(`${API_BASE}/me`, () => HttpResponse.error()),
      http.get(`${API_BASE}/pages`, () => HttpResponse.error()),
    );
    renderApp("/texts/kaddish");
    expect(await screen.findByRole("heading", { name: "Kaddish des endeuillés" })).toBeTruthy();
  });
});

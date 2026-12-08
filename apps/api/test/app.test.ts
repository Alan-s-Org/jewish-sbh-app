import { type RouteId, routes } from "@sbh/shared";
import { describe, expect, it } from "vitest";
import { lots } from "../src/handlers";
import { devLogin, makeClient } from "./helpers";

const call = makeClient();

describe("montage du contrat", () => {
  it("chaque handler est dans le fichier de son lot", () => {
    for (const [lot, handlers] of Object.entries(lots)) {
      for (const id of Object.keys(handlers) as RouteId[]) {
        expect(routes[id], id).toBeDefined();
        expect(routes[id].lot, `${id} est déclaré dans le lot ${lot}`).toBe(lot);
      }
    }
  });

  it("une route sans handler répond 501", async () => {
    // Route dont on retire le handler : le montage répond 501 tant qu'un lot ne l'a pas livrée.
    const without = makeClient({ "calls.list": undefined });
    const { token } = await devLogin(without, "Membre");
    const r = await without("calls.list", { token });
    expect(r.status).toBe(501);
    expect(r.json.error.code).toBe("not_implemented");
  });

  it("vérifie l'accès avant tout : 401 sans session, 403 hors équipe", async () => {
    expect((await call("calls.list")).status).toBe(401);
    const { token } = await devLogin(call, "Membre");
    expect((await call("audit.list", { token })).status).toBe(403);
    expect((await call("relays.list", { token })).status).toBe(403);
  });

  it("valide les entrées avec le contrat (400)", async () => {
    const r = await call("auth.dev", { body: { name: "" } });
    expect(r.status).toBe(400);
    expect(r.json.error.code).toBe("bad_request");
  });

  it("valide les paramètres de chemin", async () => {
    const { token } = await devLogin(call, "Rav", "rav");
    const withHandler = makeClient({ "calls.get": async () => ({}) as never });
    const r = await withHandler("calls.get", { token, params: { id: "pas-un-uuid" } });
    expect(r.status).toBe(400);
  });

  it("refuse une réponse hors contrat (500)", async () => {
    const broken = makeClient({ "me.get": async () => ({ id: "x" }) as never });
    const { token } = await devLogin(broken, "Membre");
    expect((await broken("me.get", { token })).status).toBe(500);
  });

  it("404 JSON pour une route inconnue", async () => {
    const res = await (await import("../src/app")).createApp().request("/nope", {}, {} as never);
    expect(res.status).toBe(404);
  });
});

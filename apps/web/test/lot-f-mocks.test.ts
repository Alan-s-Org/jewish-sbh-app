import { type RouteId, routes } from "@sbh/shared";
import { HttpResponse, http } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { API_BASE, ApiFailure, api, session } from "../src/lib/api";
import { ids, mockDb } from "../src/mocks/db";
import { mockToken, resolvers } from "../src/mocks/handlers";
import { server } from "../src/mocks/node";

const as = (who: keyof typeof ids) =>
  session.set(mockToken({ id: ids[who], name: who, role: who === "rav" ? "rav" : "member" }));

describe("faux serveur MSW", () => {
  beforeEach(() => as("david"));

  it("couvre toutes les routes du contrat", () => {
    expect(Object.keys(resolvers).sort()).toEqual(Object.keys(routes).sort());
  });

  it("toutes les lectures GET répondent selon le contrat pour l'équipe", async () => {
    await as("rav");
    const sample: Record<string, Record<string, string>> = {
      ":id": { id: ids.call },
      ":slug": { slug: "kaddish" },
    };
    for (const [id, def] of Object.entries(routes) as [RouteId, (typeof routes)[RouteId]][]) {
      if (def.method !== "GET" || def.response === "raw") continue;
      let params: Record<string, string> | undefined;
      if (def.path.includes(":id")) params = sample[":id"];
      if (def.path.includes(":slug")) params = sample[":slug"];
      if (id.startsWith("events.")) params = { id: ids.eventShabbat };
      if (id.startsWith("requests.")) params = { id: ids.requestKaddish };
      if (id.startsWith("directory.notes")) params = { id: ids.david };
      // La réponse est validée par le schéma du contrat dans le handler : elle lèverait sinon.
      await expect(api(id, { params } as never)).resolves.toBeTruthy();
    }
  });

  it("refuse sans session et hors de son niveau d'accès", async () => {
    await session.clear();
    await expect(api("calls.list")).rejects.toMatchObject({ status: 401 });
    await as("david");
    await expect(api("team.users")).rejects.toMatchObject({ status: 403 });
    await expect(api("calls.suggestions", { params: { id: ids.call } })).rejects.toMatchObject({
      status: 403,
    });
  });

  it("un relais dans ses dates fait partie de l'équipe", async () => {
    await as("relay");
    const me = await api("me.get");
    expect(me.isTeam).toBe(true);
    expect(me.relayUntil).not.toBeNull();
    await expect(api("arrivals.list")).resolves.toHaveProperty("arrivals");
  });

  it("valide le corps avec le contrat", async () => {
    const err = await api("calls.respond", {
      params: { id: ids.call },
      body: { answer: "peut-être" as "yes" },
    }).catch((e) => e);
    expect(err).toBeInstanceOf(ApiFailure);
    expect(err.status).toBe(400);
    expect(err.code).toBe("bad_request");
  });

  it("garde l'état : répondre à un appel met le compteur à jour, le 10e oui confirme", async () => {
    await as("visitor");
    let call = await api("calls.respond", { params: { id: ids.call }, body: { answer: "yes" } });
    expect(call.yesCount).toBe(7);
    expect(call.myAnswer).toBe("yes");
    for (let i = 0; i < 3; i++) {
      const name = `invité${i}`;
      const r = await api("auth.dev", { body: { name } });
      await session.set(r.token);
      call = await api("calls.respond", { params: { id: ids.call }, body: { answer: "yes" } });
    }
    expect(call.yesCount).toBe(10);
    expect(call.status).toBe("confirmed");
  });

  it("accepter une demande crée l'appel lié", async () => {
    await as("rav");
    const r = await api("requests.accept", {
      params: { id: ids.requestKaddish },
      body: { as: "call", call: { prayer: "mincha", startsAt: Date.now() + 3600_000, place: "Chabad" } },
    });
    expect(r.request.status).toBe("accepted");
    expect(r.linked?.kind).toBe("call");
    const calls = await api("calls.list");
    expect(calls.calls.some((c) => c.id === r.linked?.id && c.requestId === ids.requestKaddish)).toBe(true);
  });

  it("un membre ne voit pas la dédicace en attente d'un autre", async () => {
    await as("jacob");
    const ev = await api("events.get", { params: { id: ids.eventKiddush } });
    expect(ev.dedication).toBeNull();
    await as("rav");
    const ev2 = await api("events.get", { params: { id: ids.eventKiddush } });
    expect(ev2.dedication?.status).toBe("pending");
  });

  it("une connexion Apple sans prénom demande la première ouverture", async () => {
    const r = await api("auth.apple", { body: { identityToken: "x".repeat(30) } });
    expect(r.me.needsOnboarding).toBe(true);
  });

  it("se surcharge route par route dans un test", async () => {
    server.use(http.get(`${API_BASE}/calls`, () => HttpResponse.json({ calls: [] })));
    await expect(api("calls.list")).resolves.toEqual({ calls: [] });
    expect(mockDb().calls.length).toBeGreaterThan(0);
  });
});

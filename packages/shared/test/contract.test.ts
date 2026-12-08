import { describe, expect, it } from "vitest";
import { buildPath, CreateCall, CreateEvent, RequestDetails, routes, UpdateEvent, UpdateMe } from "../src";

describe("contrat", () => {
  const entries = Object.entries(routes);

  it("chaque route a une méthode et un chemin uniques", () => {
    const keys = entries.map(([, r]) => `${r.method} ${r.path}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("les paramètres du chemin correspondent au schéma params", () => {
    for (const [id, r] of entries) {
      const names = [...r.path.matchAll(/:([A-Za-z]+)/g)].map((m) => m[1]);
      const schema = "params" in r ? r.params : undefined;
      if (names.length === 0) {
        expect(schema, id).toBeUndefined();
        continue;
      }
      expect(schema, id).toBeDefined();
      const shape = (schema as unknown as { shape: Record<string, unknown> }).shape;
      expect(Object.keys(shape).sort(), id).toEqual([...names].sort());
    }
  });

  it("les routes GET et DELETE n'ont pas de corps", () => {
    for (const [id, r] of entries) {
      if (r.method === "GET" || r.method === "DELETE") expect("body" in r, id).toBe(false);
    }
  });

  it("buildPath remplit et encode les paramètres", () => {
    expect(buildPath("/directory/:id/notes/:noteId", { id: "a b", noteId: "c" })).toBe(
      "/directory/a%20b/notes/c",
    );
    expect(() => buildPath("/calls/:id", {})).toThrow();
  });

  it("CreateCall applique ses valeurs par défaut et exige un libellé pour other", () => {
    const ok = CreateCall.parse({ prayer: "mincha", startsAt: 1, place: "Chabad" });
    expect(ok).toMatchObject({ note: "", kaddish: false, audience: "on_island" });
    expect(CreateCall.safeParse({ prayer: "other", startsAt: 1, place: "X" }).success).toBe(false);
  });

  it("RequestDetails distingue les types", () => {
    expect(
      RequestDetails.safeParse({ type: "kaddish", deceasedName: "Moshe", occasion: "yahrzeit" }).success,
    ).toBe(true);
    expect(RequestDetails.safeParse({ type: "kaddish", occasion: "once" }).success).toBe(false);
  });
});

describe("schémas de mise à jour partielle", () => {
  it("UpdateEvent ne contient que les clés envoyées", () => {
    expect(UpdateEvent.parse({ place: "Plage" })).toEqual({ place: "Plage" });
    expect(UpdateEvent.parse({ endsAt: null })).toEqual({ endsAt: null });
  });

  it("UpdateMe ne contient que les clés envoyées", () => {
    expect(UpdateMe.parse({ name: "Léa" })).toEqual({ name: "Léa" });
  });

  it("CreateEvent garde ses valeurs par défaut", () => {
    expect(CreateEvent.parse({ title: { fr: "Dîner", en: "" }, startsAt: 1 })).toMatchObject({
      body: { fr: "", en: "" },
      endsAt: null,
      place: "",
      imageKey: null,
      notify: true,
    });
  });
});

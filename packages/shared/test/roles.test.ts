import { describe, expect, it } from "vitest";
import { activeRelayEnd, hasAccess, isTeam } from "../src";

describe("rôles", () => {
  const relay = { startsAt: 100, endsAt: 200 };

  it("Rav et admin font toujours partie de l'équipe", () => {
    expect(isTeam("rav", [], 0)).toBe(true);
    expect(isTeam("admin", [], 0)).toBe(true);
  });

  it("un relais fait partie de l'équipe seulement pendant ses dates", () => {
    expect(isTeam("member", [relay], 99)).toBe(false);
    expect(isTeam("member", [relay], 100)).toBe(true);
    expect(isTeam("member", [relay], 199)).toBe(true);
    expect(isTeam("member", [relay], 200)).toBe(false);
    expect(activeRelayEnd([relay], 150)).toBe(200);
    expect(activeRelayEnd([relay], 250)).toBeNull();
  });

  it("hasAccess applique les quatre niveaux", () => {
    const member = { role: "member" as const, isTeam: false };
    const relayNow = { role: "member" as const, isTeam: true };
    const rav = { role: "rav" as const, isTeam: true };
    expect(hasAccess("public", null)).toBe(true);
    expect(hasAccess("member", null)).toBe(false);
    expect(hasAccess("member", member)).toBe(true);
    expect(hasAccess("team", member)).toBe(false);
    expect(hasAccess("team", relayNow)).toBe(true);
    expect(hasAccess("rav", relayNow)).toBe(false);
    expect(hasAccess("rav", rav)).toBe(true);
  });
});

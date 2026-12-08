import { describe, expect, it, vi } from "vitest";
import { haptic, native, registerNative } from "../src/lib/native";
import { linkFor, nativeBridge, openInApp } from "../src/native/bridge";

// Le module de notifications charge le SDK web de Firebase en CommonJS, hors de l'alias de vite.config.ts.
vi.mock("@capacitor-firebase/messaging", () => ({ FirebaseMessaging: {} }));

describe("pont natif (Lot I)", () => {
  it("ouvre le bon écran au toucher d'une notification", () => {
    expect(linkFor({ kind: "call", id: "c1" })).toBe("/calls/c1");
    expect(linkFor({ kind: "event", id: "e1" })).toBe("/events/e1");
    expect(linkFor({ kind: "request", id: "r1" })).toBe("/requests/r1");
    expect(linkFor({ kind: "announcement" })).toBeUndefined();
  });

  it("navigue dans l'app sans recharger, et refuse une adresse externe", () => {
    const pop = vi.fn();
    window.addEventListener("popstate", pop);
    openInApp("/calls/c1");
    expect(window.location.pathname).toBe("/calls/c1");
    openInApp("https://exemple.com/");
    expect(window.location.pathname).toBe("/calls/c1");
    expect(pop).toHaveBeenCalledTimes(1);
    window.removeEventListener("popstate", pop);
  });

  it("haptique sans effet sur le web, transmise au pont sur téléphone", () => {
    expect(() => haptic("success")).not.toThrow();
    const spy = vi.fn();
    const before = native();
    registerNative({ haptic: spy });
    haptic("selection");
    expect(spy).toHaveBeenCalledWith("selection");
    registerNative(before);
  });

  it("branche la connexion Apple native sur iPhone seulement", () => {
    expect(nativeBridge("ios").appleSignIn).toBeTypeOf("function");
    expect(nativeBridge("android").appleSignIn).toBeUndefined();
  });
});

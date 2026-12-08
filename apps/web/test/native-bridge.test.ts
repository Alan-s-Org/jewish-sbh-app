import { describe, expect, it, vi } from "vitest";
import { haptic, native, registerNative } from "../src/lib/native";
import {
  linkFor,
  nativeBridge,
  onTokenRefreshed,
  openInApp,
  registerPush,
  unregisterPush,
} from "../src/native/bridge";

const fcm = vi.hoisted(() => ({
  checkPermissions: vi.fn(async () => ({ receive: "granted" })),
  requestPermissions: vi.fn(),
  getToken: vi.fn(async () => ({ token: "fcm-token-1234567890" })),
  deleteToken: vi.fn(async () => undefined),
}));
const apiCall = vi.hoisted(() => vi.fn());

// Le module de notifications charge le SDK web de Firebase en CommonJS, hors de l'alias de vite.config.ts.
vi.mock("@capacitor-firebase/messaging", () => ({ FirebaseMessaging: fcm }));
vi.mock("../src/lib/api", () => ({ api: apiCall }));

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

  it("réessaie d'enregistrer le jeton si l'API a échoué, et enregistre un jeton renouvelé", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    apiCall.mockRejectedValueOnce(new Error("réseau")).mockResolvedValue({ ok: true });
    await registerPush("ios");
    await registerPush("ios");
    const registers = () => apiCall.mock.calls.filter(([id]) => id === "devices.register");
    expect(registers()).toHaveLength(2);
    await registerPush("ios"); // déjà enregistré : rien de plus
    expect(registers()).toHaveLength(2);

    await onTokenRefreshed("fcm-token-nouveau-0987654321");
    expect(registers().at(-1)?.[1]).toEqual({
      body: { token: "fcm-token-nouveau-0987654321", platform: "ios" },
    });

    await unregisterPush();
    expect(apiCall).toHaveBeenLastCalledWith("devices.unregister", {
      params: { token: "fcm-token-nouveau-0987654321" },
    });
    await onTokenRefreshed("fcm-token-apres-deconnexion-000");
    expect(registers()).toHaveLength(3);
  });
});

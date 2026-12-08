import { describe, expect, it, vi } from "vitest";
import { type AppleIdAuth, webAppleSignIn } from "../src/lib/appleWeb";

function fakeApple(signIn: AppleIdAuth["signIn"]) {
  const auth: AppleIdAuth = { init: vi.fn(), signIn: vi.fn(signIn) };
  return { auth, load: vi.fn(async () => auth) };
}

describe("Sign in with Apple sur le web", () => {
  it("initialise avec le Services ID et l'origine de la page, et rend le jeton et le nom", async () => {
    const { auth, load } = fakeApple(async () => ({
      authorization: { id_token: "jeton" },
      user: { name: { firstName: "Sam", lastName: "Levy" } },
    }));
    const signIn = webAppleSignIn("com.jewishsbh.web", load);
    // Chargé avant le clic, pour que la pop-up ne soit pas bloquée.
    expect(load).toHaveBeenCalledTimes(1);
    expect(await signIn()).toEqual({ identityToken: "jeton", givenName: "Sam", familyName: "Levy" });
    expect(auth.init).toHaveBeenCalledWith({
      clientId: "com.jewishsbh.web",
      scope: "name email",
      redirectURI: `${window.location.origin}/`,
      usePopup: true,
    });
    await signIn();
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("sans nom (connexions suivantes), envoie null", async () => {
    const { load } = fakeApple(async () => ({ authorization: { id_token: "jeton" } }));
    expect(await webAppleSignIn("x", load)()).toEqual({
      identityToken: "jeton",
      givenName: null,
      familyName: null,
    });
  });

  it("fenêtre fermée : AbortError, sans message à l'écran", async () => {
    const { load } = fakeApple(() => Promise.reject({ error: "popup_closed_by_user" }));
    await expect(webAppleSignIn("x", load)()).rejects.toMatchObject({ name: "AbortError" });
  });

  it("autre erreur d'Apple : une vraie erreur", async () => {
    const { load } = fakeApple(() => Promise.reject({ error: "invalid_client" }));
    await expect(webAppleSignIn("x", load)()).rejects.toThrow("invalid_client");
  });
});

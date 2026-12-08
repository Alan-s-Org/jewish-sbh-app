import { setupWorker } from "msw/browser";
import { registerNative } from "../lib/native";
import { createHandlers } from "./handlers";

/**
 * Démarre le faux serveur dans le navigateur (VITE_MOCK=1).
 * Simule aussi Sign in with Apple : un nouveau membre sans prénom passe par l'écran de première ouverture.
 */
export async function startMockWorker() {
  registerNative({
    appleSignIn: async () => ({ identityToken: `mock-apple-${crypto.randomUUID()}` }),
  });
  const worker = setupWorker(...createHandlers({ delayMs: 300 }));
  await worker.start({ onUnhandledFrame: "bypass", quiet: true });
  return worker;
}

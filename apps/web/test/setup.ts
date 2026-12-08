import { cleanup } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, beforeEach } from "vitest";
import "../src/i18n";
import i18n from "../src/i18n";
import { session } from "../src/lib/api";
import { resetMockDb } from "../src/mocks/db";
import { server } from "../src/mocks/node";

/**
 * Chaque test tourne contre le faux serveur MSW (src/mocks), base remise à zéro entre deux tests.
 * Surcharger une route : server.use(http.get(`${API_BASE}/calls`, () => HttpResponse.json(...))).
 */
beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
beforeEach(() => i18n.changeLanguage("fr"));
afterEach(async () => {
  cleanup();
  server.resetHandlers();
  resetMockDb();
  await session.clear();
  localStorage.clear();
  await i18n.changeLanguage("fr");
});
afterAll(() => server.close());

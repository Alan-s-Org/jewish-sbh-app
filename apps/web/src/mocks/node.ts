import { setupServer } from "msw/node";
import { createHandlers } from "./handlers";

/** Faux serveur pour les tests (Vitest, jsdom). Voir test/setup.ts. */
export const server = setupServer(...createHandlers());

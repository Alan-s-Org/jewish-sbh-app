import { callHandlers } from "./a/calls";
import { meHandlers } from "./a/me";
import type { Handlers } from "./types";

/**
 * Lot A : Appels (minyane), profil, localisation, arrivées.
 * Les routes de ce lot sont dans packages/shared/src/routes.ts (lot: "A").
 * Pour les autres lots : `createCall` et `toCalls` (a/calls.ts), `audienceIds` et `isInStBarth` (a/presence.ts),
 * `isOnIsland` (lib/users.ts).
 */
export const handlers: Handlers = { ...meHandlers, ...callHandlers };

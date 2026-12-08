import { contentHandlers } from "./b/content";
import { eventHandlers } from "./b/events";
import { requestHandlers } from "./b/requests";
import type { Handlers } from "./types";

/**
 * Lot B : Demandes au Rav, événements, annonces, pages, photos.
 * Les routes de ce lot sont dans packages/shared/src/routes.ts (lot: "B").
 */
export const handlers: Handlers = {
  ...requestHandlers,
  ...eventHandlers,
  ...contentHandlers,
};

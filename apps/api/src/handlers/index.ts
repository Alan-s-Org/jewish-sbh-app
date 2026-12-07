import { handlers as lotA } from "./lot-a";
import { handlers as lotB } from "./lot-b";
import { handlers as lotC } from "./lot-c";
import { handlers as lotD } from "./lot-d";
import { handlers as lot0 } from "./lot0-auth";
import type { Handlers } from "./types";

/** Chaque route appartient à un seul lot : pas de chevauchement possible (vérifié par les tests). */
export const lots = { "0": lot0, A: lotA, B: lotB, C: lotC, D: lotD } as const;

export const allHandlers: Handlers = Object.assign({}, ...Object.values(lots));

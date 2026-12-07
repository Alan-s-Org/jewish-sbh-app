export * from "./roles";
export * from "./routes";
export * from "./schemas/auth";
export * from "./schemas/calls";
export * from "./schemas/common";
export * from "./schemas/content";
export * from "./schemas/events";
export * from "./schemas/me";
export * from "./schemas/requests";
export * from "./schemas/team";

/** Cadre géographique de Saint-Barthélemy, pour la détection « sur l'île ». */
export const ST_BARTH_BOUNDS = { minLat: 17.86, maxLat: 17.97, minLng: -62.96, maxLng: -62.78 } as const;

/** Durée pendant laquelle un membre reste « sur l'île » après sa dernière position. */
export const ON_ISLAND_TTL_MS = 3 * 24 * 60 * 60 * 1000;

export const TIME_ZONE = "America/St_Barthelemy";

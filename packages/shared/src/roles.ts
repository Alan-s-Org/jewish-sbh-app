import type { Access, Role } from "./schemas/common";

/** Période de relais : le membre fait partie de l'équipe entre startsAt (inclus) et endsAt (exclu). */
export interface RelayPeriod {
  startsAt: number;
  endsAt: number;
}

/** Vrai si le membre fait partie de l'équipe à l'instant `now`. */
export function isTeam(role: Role, relays: readonly RelayPeriod[], now: number): boolean {
  if (role === "rav" || role === "admin") return true;
  return relays.some((r) => r.startsAt <= now && now < r.endsAt);
}

/** Fin du relais actif à `now`, ou null. */
export function activeRelayEnd(relays: readonly RelayPeriod[], now: number): number | null {
  const active = relays.filter((r) => r.startsAt <= now && now < r.endsAt);
  if (active.length === 0) return null;
  return Math.max(...active.map((r) => r.endsAt));
}

/** Le membre a-t-il le niveau d'accès demandé ? */
export function hasAccess(access: Access, who: { role: Role; isTeam: boolean } | null): boolean {
  switch (access) {
    case "public":
      return true;
    case "member":
      return who !== null;
    case "team":
      return who?.isTeam === true;
    case "rav":
      return who?.role === "rav";
  }
}

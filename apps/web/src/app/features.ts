import type { RouteObject } from "react-router";

/**
 * Chaque dossier `src/features/<nom>/` peut exporter un fichier `module.tsx` :
 *
 *   export const module: FeatureModule = {
 *     routes: [{ path: "minyan", element: <MinyanScreen /> }, { path: "calls/:id", element: <CallScreen /> }],
 *   };
 *
 * Le routeur le découvre tout seul : les lots G et H n'ont aucun fichier du Lot F à modifier.
 * Les chemins sont relatifs à la racine, sous la barre d'onglets.
 */
export interface FeatureModule {
  routes: RouteObject[];
}

const found = import.meta.glob<{ module: FeatureModule }>("../features/*/module.tsx", { eager: true });

export const featureModules: FeatureModule[] = Object.values(found).map((m) => m.module);

/** Chemins de premier niveau déclarés par les modules (ex. "minyan", "calls/:id"). */
export function declaredPaths(modules: FeatureModule[] = featureModules) {
  return new Set(modules.flatMap((m) => m.routes.map((r) => r.path ?? "")));
}

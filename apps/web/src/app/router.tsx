import { createBrowserRouter, createMemoryRouter, type RouteObject } from "react-router";
import { ComingSoon } from "./ComingSoon";
import { declaredPaths, type FeatureModule, featureModules } from "./features";
import { Gate } from "./Gate";
import { MoreScreen } from "./MoreScreen";
import { NotFound, RouteError } from "./NotFound";

/** Onglets et écrans d'autres lots : une place réservée tant que leur module n'existe pas. */
const PLACEHOLDERS: [path: string, titleKey: string][] = [
  ["minyan", "nav.minyan"],
  ["events", "nav.events"],
  ["requests", "nav.requests"],
  ["profile", "more.profile"],
  ["admin/*", "more.admin"],
];

export function buildRoutes(modules: FeatureModule[] = featureModules): RouteObject[] {
  const declared = declaredPaths(modules);
  const placeholders = PLACEHOLDERS.filter(
    ([p]) => !declared.has(p) && !declared.has(p.replace("/*", "")),
  ).map(([path, titleKey]) => ({ path, element: <ComingSoon titleKey={titleKey} /> }));
  return [
    {
      path: "/",
      element: <Gate />,
      errorElement: <RouteError />,
      children: [
        ...modules.flatMap((m) => m.routes),
        ...placeholders,
        { path: "more", element: <MoreScreen /> },
        { path: "*", element: <NotFound /> },
      ],
    },
  ];
}

export const createAppRouter = () => createBrowserRouter(buildRoutes());

/** Pour les tests : routeur en mémoire sur l'adresse donnée. */
export const createTestRouter = (path = "/", modules?: FeatureModule[]) =>
  createMemoryRouter(buildRoutes(modules), { initialEntries: [path] });

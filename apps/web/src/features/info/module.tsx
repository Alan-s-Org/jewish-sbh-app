import type { FeatureModule } from "../../app/features";
import { InfoPageScreen } from "./InfoPageScreen";
import { InfoScreen } from "./InfoScreen";

export const module: FeatureModule = {
  routes: [
    { path: "info", element: <InfoScreen /> },
    { path: "info/:slug", element: <InfoPageScreen /> },
  ],
};

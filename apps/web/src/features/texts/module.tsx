import type { FeatureModule } from "../../app/features";
import { TextScreen } from "./TextScreen";
import { TextsScreen } from "./TextsScreen";

export const module: FeatureModule = {
  routes: [
    { path: "texts", element: <TextsScreen /> },
    { path: "texts/:slug", element: <TextScreen /> },
  ],
};

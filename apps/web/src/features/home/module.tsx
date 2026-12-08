import type { FeatureModule } from "../../app/features";
import { HomeScreen } from "./HomeScreen";

export const module: FeatureModule = {
  routes: [{ index: true, element: <HomeScreen /> }],
};

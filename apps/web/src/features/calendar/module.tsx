import type { FeatureModule } from "../../app/features";
import { CalendarScreen } from "./CalendarScreen";

export const module: FeatureModule = {
  routes: [{ path: "calendar", element: <CalendarScreen /> }],
};

import type { FeatureModule } from "../../app/features";
import { AlbumScreen } from "./AlbumScreen";
import { PhotosScreen } from "./PhotosScreen";

export const module: FeatureModule = {
  routes: [
    { path: "photos", element: <PhotosScreen /> },
    { path: "photos/:slug", element: <AlbumScreen /> },
  ],
};

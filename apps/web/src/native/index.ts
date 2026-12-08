/**
 * Pont natif (Lot I) : branche Capacitor sur l'interface de `lib/native.ts`.
 *
 * Chargé par `main.tsx` avant le premier rendu. Dans un navigateur, il ne fait rien : l'app web garde
 * ses valeurs par défaut. Dans l'app iPhone, il remplace le stockage, la connexion Apple, la position,
 * les notifications, le partage, les liens externes et le retour haptique par leurs versions natives.
 */
import { Capacitor } from "@capacitor/core";
import "./ios.css";
import { registerNative } from "../lib/native";
import { nativeBridge, startNativeShell } from "./bridge";

if (Capacitor.isNativePlatform()) {
  const platform = Capacitor.getPlatform() === "android" ? "android" : "ios";
  registerNative(nativeBridge(platform));
  void startNativeShell(platform);
}

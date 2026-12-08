/**
 * Remplace le SDK web `firebase/messaging` (voir vite.config.ts) : seul le code natif iOS/Android
 * de @capacitor-firebase/messaging sert. Sur le web, les notifications ne sont pas proposées.
 */
const unavailable = () => {
  throw new Error("Notifications Firebase indisponibles sur le web");
};
export const getMessaging = unavailable;
export const getToken = unavailable;
export const deleteToken = unavailable;
export const onMessage = unavailable;
export const isSupported = async () => false;

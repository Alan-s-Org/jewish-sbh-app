import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import en from "./en.json";
import fr from "./fr.json";

/** Clés plates ("login.title") : chaque lot ajoute les siennes dans fr.json et en.json. */
export const resources = { fr: { translation: fr }, en: { translation: en } } as const;

const deviceLang = typeof navigator !== "undefined" && navigator.language.startsWith("en") ? "en" : "fr";

void i18n.use(initReactI18next).init({
  resources,
  lng: deviceLang,
  fallbackLng: "fr",
  keySeparator: false,
  interpolation: { escapeValue: false },
});

export default i18n;

// Seule partie de Node dont les tests ont besoin. Évite d'ajouter @types/node au dépôt,
// ce qui changerait les types globaux vus par l'app web.
declare const process: { env: Record<string, string | undefined> };

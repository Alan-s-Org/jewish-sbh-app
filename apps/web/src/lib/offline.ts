/**
 * Cache hors ligne simple (localStorage) pour les contenus à lire sans réseau :
 * textes de prière et pages d'infos. Le réseau a la priorité ; le cache sert en secours.
 */

const PREFIX = "sbh.cache.";

export function readOffline<T>(key: string): T | undefined {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw ? (JSON.parse(raw) as T) : undefined;
  } catch {
    return undefined;
  }
}

export function writeOffline(key: string, value: unknown) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // Stockage plein ou indisponible : on garde seulement la version réseau.
  }
}

export function removeOffline(key: string) {
  try {
    localStorage.removeItem(PREFIX + key);
  } catch {
    // Rien à faire.
  }
}

/** Appelle `fetcher` ; en cas d'échec, renvoie la dernière version gardée si elle existe. */
export async function withOffline<T>(key: string, fetcher: () => Promise<T>): Promise<T> {
  try {
    const value = await fetcher();
    writeOffline(key, value);
    return value;
  } catch (e) {
    const cached = readOffline<T>(key);
    if (cached !== undefined) return cached;
    throw e;
  }
}

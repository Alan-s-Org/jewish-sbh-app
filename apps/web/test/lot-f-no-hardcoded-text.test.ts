import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/** Aucun texte visible en dur dans les fichiers du Lot F : tout passe par fr.json et en.json. */
const ROOTS = [
  "app",
  "features/home",
  "features/info",
  "features/texts",
  "features/auth",
  "features/photos",
  "features/calendar",
];
const SRC = join(__dirname, "../src");

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : p.endsWith(".tsx") ? [p] : [];
  });
}

describe("textes visibles", () => {
  for (const file of ROOTS.flatMap((r) => files(join(SRC, r)))) {
    it(file.slice(SRC.length + 1), () => {
      const code = readFileSync(file, "utf8").replace(/\{\/\*[\s\S]*?\*\/\}/g, "");
      // Texte entre deux balises JSX : >Bonjour<
      const jsxText = [...code.matchAll(/(?<![=-])>([^<>{}\n]*[A-Za-zÀ-ÿ]{2}[^<>{}\n]*)</g)]
        .map((m) => m[1]?.trim())
        .filter((s) => s && !/^[=&|?:]/.test(s) && !/=>/.test(s));
      // Attributs lus par l'utilisateur ou un lecteur d'écran.
      const attrs = [...code.matchAll(/\b(aria-label|placeholder|title|alt)="([^"]*[A-Za-zÀ-ÿ][^"]*)"/g)].map(
        (m) => m[0],
      );
      expect([...jsxText, ...attrs]).toEqual([]);
    });
  }
});

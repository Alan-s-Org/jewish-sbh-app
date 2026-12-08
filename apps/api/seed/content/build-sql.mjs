/**
 * Produit pages.sql à partir des pages de départ (info.mjs et texts.mjs).
 *   node apps/api/seed/content/build-sql.mjs
 * Une page déjà modifiée dans l'app (updated_by renseigné) n'est jamais écrasée.
 */

import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { infoPages } from "./info.mjs";
import { textPages } from "./texts.mjs";

export const pages = [...infoPages, ...textPages].sort((a, b) => a.position - b.position);

const q = (v) => (v === null || v === undefined ? "NULL" : `'${String(v).replaceAll("'", "''")}'`);

export function toSql(list = pages) {
  const rows = list.map((p) =>
    [
      q(p.slug),
      q(p.kind),
      p.position,
      q(p.title.fr),
      q(p.title.en),
      q(p.body.fr),
      q(p.body.en),
      q(p.hebrew ?? null),
      q(p.phonetic ?? null),
      q(p.reviewStatus ?? "to_review"),
      "(unixepoch() * 1000)",
    ].join(", "),
  );
  return `-- Généré par build-sql.mjs : ne pas modifier à la main.
-- Contenu de départ (Lot E). Sans effet sur une page déjà modifiée dans l'app.
INSERT INTO pages (slug, kind, position, title_fr, title_en, body_fr, body_en, hebrew, phonetic, review_status, updated_at) VALUES
${rows.map((r) => `  (${r})`).join(",\n")}
ON CONFLICT (slug) DO UPDATE SET
  kind = excluded.kind, position = excluded.position,
  title_fr = excluded.title_fr, title_en = excluded.title_en,
  body_fr = excluded.body_fr, body_en = excluded.body_en,
  hebrew = excluded.hebrew, phonetic = excluded.phonetic,
  review_status = excluded.review_status, updated_at = excluded.updated_at
WHERE pages.updated_by IS NULL;
`;
}

const SQL_FILE = new URL("./pages.sql", import.meta.url);

export function readSql() {
  return readFileSync(SQL_FILE, "utf8");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(SQL_FILE, toSql());
  console.log(`pages.sql : ${pages.length} pages`);
}

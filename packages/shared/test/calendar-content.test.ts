import { describe, expect, it } from "vitest";
import { Slug, UpsertPage } from "../src";

// Contenu de départ du Lot E (apps/api/seed/content), vérifié contre le contrat des pages.
const dir = new URL("../../../apps/api/seed/content/", import.meta.url);
const build: {
  pages: Array<Record<string, unknown> & { slug: string }>;
  toSql: () => string;
  readSql: () => string;
} = await import(new URL("build-sql.mjs", dir).href);

describe("contenu de départ", () => {
  it("chaque page respecte le contrat UpsertPage, avec FR et EN remplis", () => {
    for (const page of build.pages) {
      const { slug, ...input } = page;
      expect(Slug.safeParse(slug).success, slug).toBe(true);
      const parsed = UpsertPage.parse(input);
      expect(parsed.reviewStatus).toBe("to_review");
      for (const lang of ["fr", "en"] as const) {
        expect(parsed.title[lang].trim(), `${slug} title.${lang}`).not.toBe("");
        expect(parsed.body[lang].trim(), `${slug} body.${lang}`).not.toBe("");
      }
    }
  });

  it("a des slugs et des positions uniques", () => {
    expect(new Set(build.pages.map((p) => p.slug)).size).toBe(build.pages.length);
    expect(new Set(build.pages.map((p) => p.position)).size).toBe(build.pages.length);
  });

  it("donne l'hébreu et la phonétique des textes de prière courts", () => {
    for (const slug of ["bougies-shabbat", "kiddouch-vendredi", "havdala", "kaddish"]) {
      const page = build.pages.find((p) => p.slug === slug);
      expect(page?.kind).toBe("text");
      expect(String(page?.hebrew)).toMatch(/[֐-׿]/);
      expect(String(page?.phonetic).length).toBeGreaterThan(20);
    }
  });

  it("pages.sql est à jour (node apps/api/seed/content/build-sql.mjs)", () => {
    expect(build.readSql()).toBe(build.toSql());
  });
});

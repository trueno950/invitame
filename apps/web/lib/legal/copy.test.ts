import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import { LANDING_COPY } from "../landing/copy.ts";
import {
  LEGAL_COPY,
  LEGAL_DRAFT_NOTE,
  LEGAL_LAST_UPDATED,
  LEGAL_PAGES,
  legalNavigation,
  type LegalPageCopy,
} from "./copy.ts";

/*
 * The draft legal pages (odd/tasks/launch-readiness.md; S3). Each one is visibly a draft pending legal
 * review, carries the same date, speaks to the customer with "tú" and no em dash, and says only what the
 * repository does. The refund page repeats the landing FAQ's refund rule word for word, because the two
 * pages answer the same question and may never disagree.
 */

const DRAFT_NOTE = "Borrador: este texto está pendiente de revisión legal.";
const LAST_UPDATED = "8 de diciembre de 2026";

/** The three legal pages in the order the footer and the legal navigation show them. */
const pages: readonly LegalPageCopy[] = LEGAL_PAGES.map((entry) => LEGAL_COPY[entry.key]);

/** Every string of one page, so a rule can be checked over the whole text. */
function strings(value: unknown): string[] {
  if (typeof value === "string") {
    return [value];
  }
  if (Array.isArray(value)) {
    return value.flatMap((item) => strings(item));
  }
  if (value && typeof value === "object") {
    return Object.values(value).flatMap((item) => strings(item));
  }
  return [];
}

/** The placeholders a fact the owner still has to confirm is written as: an invented value never appears. */
const PLACEHOLDERS = [
  "Correo de contacto pendiente",
  "Domicilio pendiente",
  "Razón social pendiente",
];

describe("legal copy", () => {
  it("marks every page as a draft pending legal review", () => {
    assert.equal(LEGAL_DRAFT_NOTE, DRAFT_NOTE);
    for (const page of pages) {
      assert.equal(page.draftNote, DRAFT_NOTE, page.slug);
    }
  });

  it("dates every page 8 de diciembre de 2026", () => {
    assert.equal(LEGAL_LAST_UPDATED, LAST_UPDATED);
    for (const page of pages) {
      assert.equal(page.lastUpdated, LAST_UPDATED, page.slug);
      assert.equal(page.lastUpdatedLabel, "Última actualización", page.slug);
      assert.equal(page.lastUpdatedIso, "2026-12-08", page.slug);
    }
  });

  it("keeps the landing FAQ refund rule word for word on the refund page", () => {
    const refundAnswer = LANDING_COPY.faq.items.find((item) => item.question.includes("reembolso"));
    assert.ok(refundAnswer, "expected the landing FAQ refund answer");
    assert.equal(
      refundAnswer.answer,
      "Una vez publicada, la invitación no es reembolsable. Antes de publicar puedes editarla o archivarla sin costo.",
    );
    const refundText = strings(LEGAL_COPY.refund).join("\n");
    assert.ok(
      refundText.includes(refundAnswer.answer),
      "the refund page must contain the FAQ answer exactly",
    );
    // The page also states the two halves as its own rules, so a reader who skims meets both.
    assert.match(refundText, /nunca la publicaste[\s\S]*reembolso completo/);
    assert.match(refundText, /no es reembolsable/);
  });

  it("writes every page without an em dash, without usted, and without an empty string", () => {
    for (const page of pages) {
      const all = strings(page);
      assert.ok(all.length > 20, `expected the whole text of ${page.slug}`);
      for (const value of all) {
        assert.ok(value.trim().length > 0, `empty string in ${page.slug}`);
        assert.ok(!value.includes("—") && !value.includes("–"), `${page.slug}: ${value}`);
        assert.ok(!value.includes("--"), `${page.slug}: ${value}`);
        assert.doesNotMatch(
          value,
          /\b(usted|ustedes|ingrese|elija|personalice)\b/i,
          `${page.slug}: ${value}`,
        );
      }
    }
  });

  it("keeps the Mexican aviso de privacidad structure on the privacy page", () => {
    const headings = LEGAL_COPY.privacy.sections.map((section) => section.heading);
    for (const required of [
      "Responsable",
      "Datos personales",
      "Para qué",
      "Transferencias",
      "Cuánto tiempo",
      "ARCO",
      "Cómo ejercer",
      "Menores",
      "Cambios",
      "Contacto",
    ]) {
      assert.ok(
        headings.some((heading) => heading.includes(required)),
        `the notice has no «${required}» section: ${headings.join(" / ")}`,
      );
    }
    const privacy = strings(LEGAL_COPY.privacy).join("\n");
    for (const fact of ["Mercado Pago", "tarjeta", "Resend", "confirmación de asistencia"]) {
      assert.ok(privacy.includes(fact), `the notice never names «${fact}»`);
    }
  });

  it("says on the privacy page that card data never reaches InvitaMe", () => {
    const privacy = strings(LEGAL_COPY.privacy).join("\n");
    assert.match(privacy, /InvitaMe nunca los ve ni los almacena/);
  });

  it("keeps the package durations and the package-gated features truthful on the terms page", () => {
    const terms = strings(LEGAL_COPY.terms).join("\n");
    assert.match(terms, /Basic 30 días/);
    assert.match(terms, /Premium 90 días/);
    assert.match(terms, /Deluxe 180 días/);
    assert.match(terms, /desde Premium/);
    assert.match(terms, /Deluxe/);
    assert.match(terms, /código QR/);
  });

  it("states a price only as the amount shown before paying", () => {
    for (const page of pages) {
      for (const value of strings(page)) {
        assert.doesNotMatch(value, /\$\s?\d/, `a price in ${page.slug}: "${value}"`);
      }
    }
  });

  it("marks every unknown real-world fact as a placeholder instead of inventing it", () => {
    const found = new Set<string>();
    for (const page of pages) {
      for (const value of strings(page)) {
        assert.doesNotMatch(
          value,
          /[\w.+-]+@[\w-]+\.[a-z]{2,}/i,
          `an invented address: "${value}"`,
        );
        const brackets = value.match(/\[[^\]]*\]/g) ?? [];
        assert.equal(
          (value.match(/\[/g) ?? []).length,
          brackets.length,
          `an unclosed placeholder: "${value}"`,
        );
        for (const bracket of brackets) {
          found.add(bracket.slice(1, -1));
        }
      }
    }
    assert.deepEqual(
      [...found].sort(),
      [...PLACEHOLDERS].sort(),
      "every placeholder is one the owner still has to confirm",
    );
  });

  it("links each page to the other two", () => {
    assert.deepEqual(
      legalNavigation("privacy").map((link) => [link.label, link.href]),
      [
        ["Privacidad", "/privacidad"],
        ["Términos", "/terminos"],
        ["Reembolsos", "/reembolsos"],
      ],
    );
    for (const entry of LEGAL_PAGES) {
      const page = LEGAL_COPY[entry.key];
      const navigation = legalNavigation(entry.key);
      assert.equal(navigation.filter((link) => link.current).length, 1, page.slug);
      assert.equal(navigation.find((link) => link.current)?.href, page.slug, page.slug);
    }
  });

  it("renders every page from a real App Router route", () => {
    for (const page of pages) {
      const source = readFileSync(
        new URL(`../../app${page.slug}/page.tsx`, import.meta.url),
        "utf8",
      );
      assert.match(source, /export default/, page.slug);
      assert.match(source, /metadata/, page.slug);
    }
  });
});

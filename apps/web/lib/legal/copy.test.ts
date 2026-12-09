import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import { LANDING_COPY } from "../landing/copy.ts";
import {
  LEGAL_COPY,
  LEGAL_LAST_UPDATED,
  LEGAL_PAGES,
  legalNavigation,
  type LegalPageCopy,
} from "./copy.ts";

/*
 * The draft legal pages (odd/tasks/launch-readiness.md; S3). Each one carries the same date, speaks to
 * the customer with "tú" and no em dash, and says only what the repository does. The owner asked to
 * drop the draft note, so no page may still call itself a draft. The responsible party is the brand
 * InvitaMe and the only contact is hola@invitame.com, so no placeholder may remain. The refund page
 * repeats the landing FAQ's refund rule word for word, because the two pages answer the same question
 * and may never disagree.
 */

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

/** The only contact the owner gave: every page repeats it and no other address may be invented. */
const CONTACT = "hola@invitame.com";

describe("legal copy", () => {
  it("no page still calls itself a draft or pending legal review", () => {
    for (const page of pages) {
      for (const value of strings(page)) {
        assert.doesNotMatch(value, /borrador/i, `${page.slug}: ${value}`);
        assert.doesNotMatch(value, /pendiente de revisión/i, `${page.slug}: ${value}`);
      }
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

  it("keeps the short privacy notice structure: responsible party, data, purposes, sharing, retention, and ARCO", () => {
    const headings = LEGAL_COPY.privacy.sections.map((section) => section.heading);
    assert.ok(
      headings.length >= 5 && headings.length <= 6,
      `expected a short notice: ${headings.join(" / ")}`,
    );
    for (const required of [
      /responsable/i,
      /contact/i,
      /datos/i,
      /para qué/i,
      /compart/i,
      /cuánto tiempo/i,
      /arco/i,
    ]) {
      assert.ok(
        headings.some((heading) => required.test(heading)),
        `the notice has no ${required} section: ${headings.join(" / ")}`,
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

  it("names the brand InvitaMe as responsible and hola@invitame.com as the only contact, with no placeholder left", () => {
    for (const page of pages) {
      const all = strings(page);
      assert.ok(
        all.some((value) => value.includes(CONTACT)),
        `the contact is missing from ${page.slug}`,
      );
      for (const value of all) {
        assert.ok(!value.includes("["), `a placeholder remained in ${page.slug}: "${value}"`);
        assert.ok(!value.includes("]"), `a placeholder remained in ${page.slug}: "${value}"`);
        for (const address of value.match(/[\w.+-]+@[\w-]+\.[a-z]{2,}/gi) ?? []) {
          assert.equal(address, CONTACT, `an invented address in ${page.slug}: "${value}"`);
        }
      }
    }
    const privacy = strings(LEGAL_COPY.privacy).join("\n");
    assert.match(privacy, /InvitaMe es el responsable/);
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

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { RendererPropsError } from "./renderer-props-error.ts";
import { parseWeddingContent, type WeddingContent } from "./wedding-content.ts";
import { WEDDING_STATIONERY_COMPONENT_KEY } from "./wedding-stationery-01.ts";

// The wedding content contract of the elegant line (S4), the one «Papelería en capas» reads (T2). It stopped
// belonging to a single layout when the «Arco y foto» and «Ornamental» wedding layouts were removed (T3; S4),
// so the parser takes the key of the layout that reads it and names that layout in a refusal. The eighteen
// fields did not change: twelve required and six optional, the lists one name per line.

const KEY = WEDDING_STATIONERY_COMPONENT_KEY;

function weddingContent(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    coupleNameOne: "Ana Sofía",
    coupleNameTwo: "Daniel",
    date: "2026-09-12",
    ceremonyPlace: "Parroquia de Santa Ana",
    ceremonyAddress: "Av. Juárez 120, Centro, Querétaro",
    ceremonyTime: "17:00",
    receptionPlace: "Hacienda San Gabriel",
    receptionAddress: "Camino a la Hacienda 8, Querétaro",
    receptionTime: "19:30",
    dressCode: "Formal",
    message: "Nos encantaría celebrar contigo.",
    rsvpContact: "Confirma con Ana Sofía al 55 1234 5678",
    ...overrides,
  };
}

function issuesOf(run: () => unknown): string[] {
  try {
    run();
  } catch (error) {
    assert.ok(error instanceof RendererPropsError, `unexpected error: ${String(error)}`);
    return error.issues;
  }
  assert.fail("expected a RendererPropsError");
}

describe("parseWeddingContent", () => {
  it("returns the required fields and keeps the optional ones it has", () => {
    const parsed: WeddingContent = parseWeddingContent(
      weddingContent({
        firstFamilyParents: "Roberto Sánchez y Elena Vargas",
        secondFamilyParents: "Jorge Medina y Lucía Peña",
        weddingSponsors: "Andrés Reyes\nCamila Reyes",
        giftRegistry: "Mesa de regalos · Código 4471 2205",
        hashtag: "#AnaYDaniel",
        mainPhoto: "https://example.com/ana-y-daniel.jpg",
      }),
      KEY,
    );

    assert.equal(parsed.coupleNameOne, "Ana Sofía");
    assert.equal(parsed.coupleNameTwo, "Daniel");
    assert.equal(parsed.weddingSponsors, "Andrés Reyes\nCamila Reyes");
    assert.equal(parsed.hashtag, "#AnaYDaniel");
  });

  it("omits every optional key when the wedding has none", () => {
    const parsed = parseWeddingContent(weddingContent(), KEY);

    for (const name of [
      "firstFamilyParents",
      "secondFamilyParents",
      "weddingSponsors",
      "giftRegistry",
      "hashtag",
      "mainPhoto",
    ]) {
      assert.equal(Object.hasOwn(parsed, name), false, name);
    }
    assert.deepEqual(parsed, weddingContent() as unknown as WeddingContent);
  });

  it("names every missing required field", () => {
    assert.deepEqual(
      issuesOf(() => parseWeddingContent({}, KEY)),
      [
        "content.coupleNameOne must be a non-empty string",
        "content.coupleNameTwo must be a non-empty string",
        "content.date must be a calendar date as YYYY-MM-DD",
        "content.ceremonyPlace must be a non-empty string",
        "content.ceremonyAddress must be a non-empty string",
        "content.ceremonyTime must be a time as HH:MM",
        "content.receptionPlace must be a non-empty string",
        "content.receptionAddress must be a non-empty string",
        "content.receptionTime must be a time as HH:MM",
        "content.dressCode must be a non-empty string",
        "content.message must be a non-empty string",
        "content.rsvpContact must be a non-empty string",
      ],
    );
  });

  it("refuses wrong types, malformed values, and a bad optional value", () => {
    assert.deepEqual(
      issuesOf(() =>
        parseWeddingContent(
          weddingContent({
            coupleNameOne: "",
            coupleNameTwo: 7,
            date: "12-09-2026",
            ceremonyPlace: "Parroquia de Santa Ana",
            ceremonyAddress: " ",
            ceremonyTime: "5 pm",
            receptionPlace: "Hacienda San Gabriel",
            receptionAddress: "Camino a la Hacienda 8",
            receptionTime: "19:30",
            dressCode: "Formal",
            message: "Nos encantaría",
            rsvpContact: "Confirma con Ana Sofía",
            firstFamilyParents: 7,
            secondFamilyParents: "",
            weddingSponsors: null,
            giftRegistry: "Mesa de regalos",
            hashtag: ["#AnaYDaniel"],
            mainPhoto: "ftp://example.com/photo.jpg",
          }),
          KEY,
        ),
      ),
      [
        "content.coupleNameOne must be a non-empty string",
        "content.coupleNameTwo must be a non-empty string",
        "content.date must be a calendar date as YYYY-MM-DD",
        "content.ceremonyAddress must be a non-empty string",
        "content.ceremonyTime must be a time as HH:MM",
        "content.firstFamilyParents must be a non-empty string",
        "content.hashtag must be a non-empty string",
        "content.mainPhoto must be an http or https URL",
      ],
    );
  });

  it("ignores an undeclared key and refuses a snapshot that is not an object", () => {
    assert.deepEqual(parseWeddingContent(weddingContent({ age: 30 }), KEY), weddingContent());
    for (const value of [undefined, null, "boda", []]) {
      assert.deepEqual(
        issuesOf(() => parseWeddingContent(value, KEY)),
        ["content must be a JSON object"],
      );
    }
  });

  it("names the layout that reads it when it refuses a snapshot", () => {
    assert.throws(() => parseWeddingContent({}, KEY), {
      name: "RendererPropsError",
      message: new RegExp(`^Invalid ${KEY} content: `),
    });
  });

  it("reads a hidden field as absent (S8.3)", () => {
    const { message: _message, ...withoutMessage } = weddingContent();

    const parsed = parseWeddingContent(withoutMessage, KEY, ["message"]);

    assert.equal(parsed.message, "");
    assert.equal(parsed.coupleNameOne, "Ana Sofía");
    assert.deepEqual(
      issuesOf(() => parseWeddingContent(withoutMessage, KEY, ["dressCode"])),
      ["content.message must be a non-empty string"],
    );
  });
});

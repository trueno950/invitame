import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { RendererPropsError } from "./renderer-props-error.ts";
import { parseXVContent, type XVContent } from "./xv-content.ts";
import { XV_STATIONERY_COMPONENT_KEY } from "./xv-stationery-01.ts";

// The XV años content contract of the elegant line (S4), the one «Papelería en capas» reads (T2). It stopped
// belonging to a single layout when the «Arco y foto» and «Ornamental» XV años layouts were removed (T3; S4),
// so the parser takes the key of the layout that reads it and names that layout in a refusal. The sixteen
// fields did not change: thirteen required and three optional, the lists one name per line.

const KEY = XV_STATIONERY_COMPONENT_KEY;

function xvContent(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    celebrantName: "Valentina Ramírez",
    date: "2026-08-15",
    parents: "Miguel Ramírez Alcántara\nAdriana Solís de Ramírez",
    honorSponsors: "Joaquín Esquivel del Valle\nMariana Robles de Esquivel",
    ceremonyPlace: "Parroquia de San Agustín",
    ceremonyAddress: "Calle de los Fresnos 132, San Pedro de los Pinos, Ciudad de México",
    ceremonyTime: "18:00",
    receptionPlace: "Jardín de los Olivos",
    receptionAddress: "Camino Real a Santa Fe 41, Santa Fe, Ciudad de México",
    receptionTime: "20:30",
    dressCode: "Formal · etiqueta",
    message: "Hay días que se esperan toda una vida.",
    rsvpContact: "Adriana Solís · 55 8120 4471",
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

describe("parseXVContent", () => {
  it("returns the required fields with no optional key when the optional fields are absent", () => {
    const parsed: XVContent = parseXVContent(xvContent(), KEY);

    assert.deepEqual(parsed, xvContent() as unknown as XVContent);
    assert.equal(Object.hasOwn(parsed, "chambelanes"), false);
    assert.equal(Object.hasOwn(parsed, "giftRegistry"), false);
    assert.equal(Object.hasOwn(parsed, "mainPhoto"), false);
  });

  it("keeps the optional fields when the invitation has them", () => {
    assert.deepEqual(
      parseXVContent(
        xvContent({
          chambelanes: "Diego Fuentes\nRodrigo Salas",
          giftRegistry: "Liverpool 50894421",
          mainPhoto: "https://example.com/valentina.jpg",
        }),
        KEY,
      ),
      {
        ...xvContent(),
        chambelanes: "Diego Fuentes\nRodrigo Salas",
        giftRegistry: "Liverpool 50894421",
        mainPhoto: "https://example.com/valentina.jpg",
      } as unknown as XVContent,
    );
  });

  it("treats an empty optional field as absent", () => {
    assert.deepEqual(
      parseXVContent(xvContent({ chambelanes: " ", giftRegistry: null, mainPhoto: "" }), KEY),
      xvContent() as unknown as XVContent,
    );
  });

  it("names every missing required field", () => {
    assert.deepEqual(
      issuesOf(() => parseXVContent({}, KEY)),
      [
        "content.celebrantName must be a non-empty string",
        "content.date must be a calendar date as YYYY-MM-DD",
        "content.parents must be a non-empty string",
        "content.honorSponsors must be a non-empty string",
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

  it("refuses wrong types and malformed values instead of guessing", () => {
    assert.deepEqual(
      issuesOf(() =>
        parseXVContent(
          xvContent({
            celebrantName: 7,
            date: "2026-02-30",
            parents: "",
            honorSponsors: ["Joaquín"],
            ceremonyPlace: null,
            ceremonyAddress: "Calle de los Fresnos 132",
            ceremonyTime: "18 h",
            receptionPlace: "Jardín de los Olivos",
            receptionAddress: 7,
            receptionTime: "25:00",
            dressCode: " ",
            message: "Hay días",
            rsvpContact: " ",
            chambelanes: 3,
            giftRegistry: 50894421,
            mainPhoto: "javascript:alert(1)",
          }),
          KEY,
        ),
      ),
      [
        "content.celebrantName must be a non-empty string",
        "content.date must be a calendar date as YYYY-MM-DD",
        "content.parents must be a non-empty string",
        "content.honorSponsors must be a non-empty string",
        "content.ceremonyPlace must be a non-empty string",
        "content.ceremonyTime must be a time as HH:MM",
        "content.receptionAddress must be a non-empty string",
        "content.receptionTime must be a time as HH:MM",
        "content.dressCode must be a non-empty string",
        "content.rsvpContact must be a non-empty string",
        "content.chambelanes must be a non-empty string",
        "content.giftRegistry must be a non-empty string",
        "content.mainPhoto must be an http or https URL",
      ],
    );
  });

  it("ignores a key the schema does not declare, without resolving it through a prototype", () => {
    const parsed = parseXVContent(xvContent({ age: 15, constructor: "x", extra: true }), KEY);

    assert.equal(parsed.celebrantName, "Valentina Ramírez");
    assert.equal(Object.hasOwn(parsed, "age"), false);
    assert.equal(Object.hasOwn(parsed, "extra"), false);
    assert.deepEqual(parseXVContent(xvContent({ extra: true }), KEY), xvContent());
  });

  it("refuses a content snapshot that is not a JSON object", () => {
    for (const value of [null, "text", 7, ["Valentina"]]) {
      assert.deepEqual(
        issuesOf(() => parseXVContent(value, KEY)),
        ["content must be a JSON object"],
      );
    }
  });

  it("names the layout that reads it when it refuses a snapshot", () => {
    assert.throws(() => parseXVContent({}, KEY), {
      name: "RendererPropsError",
      message: new RegExp(`^Invalid ${KEY} content: `),
    });
  });

  it("reads a hidden field as absent (S8.3)", () => {
    const { message: _message, ...withoutMessage } = xvContent();

    const parsed = parseXVContent(withoutMessage, KEY, ["message"]);

    assert.equal(parsed.message, "");
    assert.equal(parsed.celebrantName, "Valentina Ramírez");
    assert.deepEqual(
      issuesOf(() => parseXVContent(withoutMessage, KEY, ["dressCode"])),
      ["content.message must be a non-empty string"],
    );
  });
});

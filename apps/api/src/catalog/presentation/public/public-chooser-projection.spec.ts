import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  toPublicChooserPackageResponse,
  toPublicChooserTemplateResponse,
} from "./public-chooser.response";

// Security boundaries (odd/tasks/start-without-account.md; S3): the projection is explicit, so a stored row that
// grows a field never answers it. No spread of the stored row, no `schema`, no lifecycle/audit/owner field.

const FORBIDDEN =
  /^(status|owner|ownerId|userId|createdAt|updatedAt|publishedAt|archivedAt|retiredAt|schema|internalNotes)$/;

function keysOf(value: unknown, path = "body"): string[] {
  if (Array.isArray(value)) {
    return value.flatMap((item, index) => keysOf(item, `${path}[${index}]`));
  }
  if (value === null || typeof value !== "object") {
    return [];
  }
  return Object.entries(value).flatMap(([key, child]) => {
    assert.equal(FORBIDDEN.test(key), false, `${path}.${key} leaked into the public body`);
    return [`${path}.${key}`, ...keysOf(child, `${path}.${key}`)];
  });
}

const STORED_TEMPLATE = {
  id: "t1",
  key: "aa-birthday",
  name: "Cumpleaños",
  description: null,
  category: { key: "birthday", name: "Cumpleaños" },
  // A field the projection must never forward, plus the one it must: the stored status.
  status: "PUBLISHED",
  ownerId: "someone",
  createdAt: new Date(0),
  updatedAt: new Date(0),
  internalNotes: "internal",
  publishedVersion: {
    id: "v2",
    version: 2,
    componentKey: "birthday-poster-01",
    schema: { type: "object" },
    configuration: { componentKey: "birthday-poster-01", theme: "dinosaurs" },
    status: "PUBLISHED",
    createdAt: new Date(0),
  },
} as never;

const STORED_PACKAGE = {
  id: "p1",
  key: "esencial",
  name: "Esencial",
  description: "Lo esencial",
  currentPrice: { amountMinor: 19_900, currency: "MXN" },
  includedFeatureKeys: ["RSVP", "MAP"],
  status: "ACTIVE",
  durationDays: 30,
  createdAt: new Date(0),
  ownerId: "someone",
} as never;

describe("public chooser projection (S3)", () => {
  it("answers exactly the chooser's template fields and no stored field", () => {
    const body = toPublicChooserTemplateResponse(STORED_TEMPLATE);

    assert.deepEqual(Object.keys(body).sort(), [
      "category",
      "description",
      "id",
      "key",
      "name",
      "publishedVersion",
    ]);
    assert.deepEqual(Object.keys(body.publishedVersion).sort(), [
      "componentKey",
      "configuration",
      "id",
      "version",
    ]);
    assert.deepEqual(keysOf(body), [
      "body.id",
      "body.key",
      "body.name",
      "body.description",
      "body.category",
      "body.category.key",
      "body.category.name",
      "body.publishedVersion",
      "body.publishedVersion.id",
      "body.publishedVersion.version",
      "body.publishedVersion.componentKey",
      "body.publishedVersion.configuration",
      "body.publishedVersion.configuration.componentKey",
      "body.publishedVersion.configuration.theme",
    ]);
  });

  it("answers exactly the chooser's package fields, with no id-less duplicate and no stored field", () => {
    const body = toPublicChooserPackageResponse(STORED_PACKAGE);

    assert.deepEqual(Object.keys(body).sort(), [
      "currentPrice",
      "description",
      "durationDays",
      "id",
      "includedFeatureKeys",
      "key",
      "name",
    ]);
    assert.deepEqual(body.currentPrice, { amountMinor: 19_900, currency: "MXN" });
    assert.deepEqual(body.includedFeatureKeys, ["RSVP", "MAP"]);
    // How long a published invitation stays live, so the chooser can say «30 días» without a second read (S6).
    assert.equal(body.durationDays, 30);
  });

  it("owns its nested values: the REST body is not the stored row", () => {
    const body = toPublicChooserTemplateResponse(STORED_TEMPLATE);
    const packageBody = toPublicChooserPackageResponse(STORED_PACKAGE);

    assert.notEqual(body as unknown, STORED_TEMPLATE);
    assert.notEqual(body.category, (STORED_TEMPLATE as never as { category: unknown }).category);
    assert.notEqual(
      body.publishedVersion as unknown,
      (STORED_TEMPLATE as never as { publishedVersion: unknown }).publishedVersion,
    );
    assert.notEqual(
      packageBody.includedFeatureKeys,
      (STORED_PACKAGE as never as { includedFeatureKeys: unknown }).includedFeatureKeys,
    );
    assert.notEqual(
      packageBody.currentPrice,
      (STORED_PACKAGE as never as { currentPrice: unknown }).currentPrice,
    );
  });
});

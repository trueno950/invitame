import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { PAYMENT_STATUSES } from "../../server/admin-payments-client.ts";
import { PAYMENT_STATUS_FILTER_LABELS, PAYMENTS_PATHS } from "./copy.ts";
import {
  hasPaymentFilters,
  nextPaymentsPageHref,
  paymentsPageHref,
  parsePaymentFilters,
  paymentListQuery,
} from "./search.ts";

// The filters of `/admin/pagos` (launch-readiness S18): the page validates its own query before any call reaches the API,
// so a mistyped or forged value narrows nothing instead of failing the page.

const CURSOR = "eyJjcmVhdGVkQXQiOiIyMDI2LTExLTEwVDEwOjAwOjAwLjAwMFoifQ";

describe("the filters of the payment list", () => {
  it("offers one filter for every state a payment can have", () => {
    const asked = Object.keys(PAYMENT_STATUS_FILTER_LABELS).map(
      (estado) => paymentListQuery(parsePaymentFilters({ estado })).status,
    );

    assert.deepEqual([...asked].sort(), [...PAYMENT_STATUSES].sort());
  });

  it("reads the filters and asks the API for them", () => {
    const filters = parsePaymentFilters({ slug: " ana-y ", estado: "pendiente", cursor: CURSOR });

    assert.deepEqual(filters, { slug: "ana-y", estado: "pendiente", cursor: CURSOR });
    assert.deepEqual(paymentListQuery(filters), {
      slug: "ana-y",
      status: "pending",
      cursor: CURSOR,
    });
    assert.deepEqual(paymentListQuery(parsePaymentFilters({})), {});
  });

  it("shows a value it did not offer as no filter", () => {
    for (const parameters of [
      { slug: "   ", estado: "pending", cursor: "no es un cursor" },
      { estado: "toString" },
      { slug: ["ana", "luis"], estado: ["pagado", "pendiente"] },
    ]) {
      assert.deepEqual(parsePaymentFilters(parameters), {}, JSON.stringify(parameters));
    }
  });

  it("keeps a text that cannot be a link, and never asks the API for it (S19)", () => {
    for (const slug of [" ana y daniel ", "peña", "a".repeat(61)]) {
      const filters = parsePaymentFilters({ slug, estado: "pagado" });

      assert.deepEqual(filters, { unreadableSlug: slug.trim(), estado: "pagado" });
      assert.equal(hasPaymentFilters({ unreadableSlug: slug.trim() }), true);
      assert.deepEqual(paymentListQuery(filters), { status: "paid" });
    }
  });

  it("links the page it is showing (S19)", () => {
    assert.equal(paymentsPageHref({}), PAYMENTS_PATHS.index);
    assert.equal(
      paymentsPageHref({ slug: "ana-y", estado: "pagado", cursor: CURSOR }),
      `${PAYMENTS_PATHS.index}?slug=ana-y&estado=pagado&cursor=${CURSOR}`,
    );
  });

  it("knows whether the list is narrowed; the page being read is not a filter", () => {
    assert.equal(hasPaymentFilters({}), false);
    assert.equal(hasPaymentFilters({ cursor: CURSOR }), false);
    assert.equal(hasPaymentFilters({ slug: "ana" }), true);
    assert.equal(hasPaymentFilters({ estado: "pagado" }), true);
  });

  it("links the next page with the same filters, and none for a cursor it could not read back", () => {
    assert.equal(
      nextPaymentsPageHref({ slug: "ana-y", estado: "rechazado", cursor: "anterior" }, CURSOR),
      `${PAYMENTS_PATHS.index}?slug=ana-y&estado=rechazado&cursor=${CURSOR}`,
    );
    assert.equal(nextPaymentsPageHref({}, CURSOR), `${PAYMENTS_PATHS.index}?cursor=${CURSOR}`);
    assert.equal(nextPaymentsPageHref({}, "no es un cursor"), undefined);
  });
});

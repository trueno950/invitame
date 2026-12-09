import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { isSiteActivitySource, SITE_ACTIVITY_SOURCES } from "./site-activity";

// The two anonymous pages whose openings are counted (T8; S8): the landing and the public chooser at `/crear`. The
// allow-list is the domain's, so no transport value outside it can ever reach the counter.

describe("site activity sources (T8; S8)", () => {
  it("allows exactly the landing and the chooser", () => {
    assert.deepEqual([...SITE_ACTIVITY_SOURCES], ["LANDING_VIEW", "CHOOSER_VIEW"]);
  });

  it("accepts each allowed source", () => {
    for (const source of SITE_ACTIVITY_SOURCES) {
      assert.equal(isSiteActivitySource(source), true, source);
    }
  });

  it("refuses every other value, including the invitation view sources", () => {
    const refused: unknown[] = [
      "PUBLIC",
      "GUEST",
      "landing_view",
      "LANDING_VIEW ",
      "",
      " LANDING_VIEW",
      null,
      undefined,
      0,
      true,
      {},
      [],
    ];

    for (const value of refused) {
      assert.equal(isSiteActivitySource(value), false, String(value));
    }
  });
});

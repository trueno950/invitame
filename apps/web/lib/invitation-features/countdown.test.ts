import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  type CountdownParts,
  countdownGroups,
  countdownLabel,
  countdownParts,
} from "./countdown.ts";
import { startInstant } from "./start-instant.ts";

// The countdown of the guest page (S3, S4): days, hours, minutes, and — for the three premium skins (refine S2) — the
// seconds to the start, in the invitation's zone. It says the celebration is today or has passed when it should, and the
// same parts render on the server and in the client island, so the block shows its value before any JavaScript runs.

const ZONE = "America/Mexico_City";

/** The parts of an invitation that starts at `date`/`time` in `zone`, seen from `now`. */
function partsFrom(date: string, time: string, now: string, zone: string = ZONE): CountdownParts {
  return countdownParts(startInstant(date, time, zone), new Date(now), zone);
}

describe("countdown parts", () => {
  it("counts days, hours, and minutes to a future celebration", () => {
    assert.deepEqual(partsFrom("2026-12-05", "16:30", "2026-12-01T18:00:00Z"), {
      status: "upcoming",
      days: 4,
      hours: 4,
      minutes: 30,
      seconds: 0,
    });
  });

  it("counts the seconds a premium skin shows", () => {
    // Five seconds later, the same countdown reads one minute less and fifty-five seconds.
    assert.deepEqual(partsFrom("2026-12-05", "16:30", "2026-12-01T18:00:05Z"), {
      status: "upcoming",
      days: 4,
      hours: 4,
      minutes: 29,
      seconds: 55,
    });
  });

  it("counts across a daylight saving transition with real elapsed time", () => {
    // Tijuana 2026-03-07 12:00 PST (20:00Z) to 2026-03-09 12:00 PDT (19:00Z) is 47 hours, not 48.
    assert.deepEqual(partsFrom("2026-03-09", "12:00", "2026-03-07T20:00:00Z", "America/Tijuana"), {
      status: "upcoming",
      days: 1,
      hours: 23,
      minutes: 0,
      seconds: 0,
    });
  });

  it("says the celebration is today when the start is still ahead on the same day in its zone", () => {
    // 2026-12-05T16:00Z is 10:00 in Mexico City, six and a half hours before the start, same calendar day.
    assert.deepEqual(partsFrom("2026-12-05", "16:30", "2026-12-05T16:00:00Z"), {
      status: "today",
      days: 0,
      hours: 6,
      minutes: 30,
      seconds: 0,
    });
  });

  it("compares the day in the invitation's zone, not in UTC", () => {
    const now = "2026-12-06T05:00:00Z";

    // Mexico City is still on 2026-12-05 at that instant, so a start at 00:30 belongs to the next day.
    assert.deepEqual(partsFrom("2026-12-06", "00:30", now), {
      status: "upcoming",
      days: 0,
      hours: 1,
      minutes: 30,
      seconds: 0,
    });
    // Cancún is already on 2026-12-06, so the same wall clock is today.
    assert.deepEqual(partsFrom("2026-12-06", "00:30", now, "America/Cancun"), {
      status: "today",
      days: 0,
      hours: 0,
      minutes: 30,
      seconds: 0,
    });
  });

  it("says it is today while the celebration lasts, from its start to four hours later", () => {
    // 16:30 in Mexico City is 22:30Z; 23:00Z is half an hour into the celebration.
    assert.deepEqual(partsFrom("2026-12-05", "16:30", "2026-12-05T23:00:00Z"), {
      status: "live",
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
    });
    assert.equal(partsFrom("2026-12-05", "16:30", "2026-12-06T02:29:00Z").status, "live");
  });

  it("counts a start exactly at the current instant as live", () => {
    assert.equal(
      countdownParts(
        startInstant("2026-12-05", "16:30", ZONE),
        startInstant("2026-12-05", "16:30", ZONE),
        ZONE,
      ).status,
      "live",
    );
  });

  it("says the celebration has passed once its four hours are over", () => {
    assert.deepEqual(partsFrom("2026-12-05", "16:30", "2026-12-06T02:30:00Z"), {
      status: "passed",
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
    });
    assert.equal(partsFrom("2026-12-05", "16:30", "2027-01-01T00:00:00Z").status, "passed");
  });
});

describe("countdown groups", () => {
  it("shows days, hours, and minutes while the celebration is ahead", () => {
    assert.deepEqual(
      countdownGroups({ status: "upcoming", days: 4, hours: 4, minutes: 30, seconds: 0 }),
      [
        { key: "days", value: 4, unit: "días" },
        { key: "hours", value: 4, unit: "horas" },
        { key: "minutes", value: 30, unit: "minutos" },
      ],
    );
  });

  it("adds the seconds only when the look asks for them", () => {
    const parts = { status: "upcoming", days: 4, hours: 4, minutes: 30, seconds: 7 } as const;

    // The default look keeps the three units it has always shown (refine S2).
    assert.deepEqual(
      countdownGroups(parts).map((group) => group.key),
      ["days", "hours", "minutes"],
    );
    assert.deepEqual(countdownGroups(parts, "es", { seconds: true }).at(-1), {
      key: "seconds",
      value: 7,
      unit: "segundos",
    });
    assert.deepEqual(countdownGroups({ ...parts, seconds: 1 }, "es", { seconds: true }).at(-1), {
      key: "seconds",
      value: 1,
      unit: "segundo",
    });
    assert.deepEqual(countdownGroups(parts, "en", { seconds: true }).at(-1), {
      key: "seconds",
      value: 7,
      unit: "seconds",
    });
    // A clock that hides a unit jumps: the seconds are shown at zero, exactly as the minutes are.
    assert.deepEqual(countdownGroups({ ...parts, seconds: 0 }, "es", { seconds: true }).at(-1), {
      key: "seconds",
      value: 0,
      unit: "segundos",
    });
  });

  it("drops the days of a celebration that is today", () => {
    assert.deepEqual(
      countdownGroups({ status: "today", days: 0, hours: 6, minutes: 30, seconds: 0 }),
      [
        { key: "hours", value: 6, unit: "horas" },
        { key: "minutes", value: 30, unit: "minutos" },
      ],
    );
  });

  it("uses the singular unit for a value of one", () => {
    assert.deepEqual(
      countdownGroups({ status: "upcoming", days: 1, hours: 1, minutes: 1, seconds: 0 }),
      [
        { key: "days", value: 1, unit: "día" },
        { key: "hours", value: 1, unit: "hora" },
        { key: "minutes", value: 1, unit: "minuto" },
      ],
    );
  });

  it("shows no number once the celebration has passed", () => {
    const ended = { status: "passed", days: 0, hours: 0, minutes: 0, seconds: 0 } as const;

    assert.deepEqual(countdownGroups(ended), []);
    assert.deepEqual(countdownGroups({ ...ended, status: "live" }), []);
    // The seconds do not survive the celebration either, whatever the look asks for.
    assert.deepEqual(countdownGroups(ended, "es", { seconds: true }), []);
    assert.deepEqual(countdownGroups({ ...ended, status: "live" }, "es", { seconds: true }), []);
  });
});

describe("countdown label", () => {
  it("reads as a neutral Spanish sentence with tú", () => {
    assert.equal(
      countdownLabel({ status: "upcoming", days: 3, hours: 4, minutes: 12, seconds: 0 }),
      "Faltan 3 días, 4 horas y 12 minutos",
    );
    assert.equal(
      countdownLabel({ status: "upcoming", days: 1, hours: 0, minutes: 0, seconds: 0 }),
      "Falta 1 día",
    );
    assert.equal(
      countdownLabel({ status: "today", days: 0, hours: 6, minutes: 30, seconds: 0 }),
      "Faltan 6 horas y 30 minutos",
    );
    assert.equal(
      countdownLabel({ status: "today", days: 0, hours: 0, minutes: 40, seconds: 0 }),
      "Faltan 40 minutos",
    );
  });

  it("reads the seconds in the sentence when the look shows them", () => {
    assert.equal(
      countdownLabel({ status: "upcoming", days: 4, hours: 4, minutes: 29, seconds: 55 }, "es", {
        seconds: true,
      }),
      "Faltan 4 días, 4 horas, 29 minutos y 55 segundos",
    );
    assert.equal(
      countdownLabel({ status: "today", days: 0, hours: 0, minutes: 0, seconds: 1 }, "es", {
        seconds: true,
      }),
      "Falta 1 segundo",
    );
    // A look without seconds keeps the sentence it has always written, with no fourth number in it.
    assert.equal(
      countdownLabel({ status: "upcoming", days: 4, hours: 4, minutes: 29, seconds: 55 }),
      "Faltan 4 días, 4 horas y 29 minutos",
    );
  });

  it("does not read «0 minutos» when less than a minute is left", () => {
    assert.equal(
      countdownLabel({ status: "today", days: 0, hours: 0, minutes: 0, seconds: 0 }),
      "Falta menos de un minuto",
    );
  });

  it("says the celebration is today or has passed in words", () => {
    assert.equal(
      countdownLabel({ status: "passed", days: 0, hours: 0, minutes: 0, seconds: 0 }),
      "La celebración ya pasó",
    );
    assert.equal(
      countdownLabel({ status: "live", days: 0, hours: 0, minutes: 0, seconds: 0 }),
      "¡Es hoy!",
    );
  });
});

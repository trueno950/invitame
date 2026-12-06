import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  type FeatureSkin,
  InvitationFeaturesBlock,
  type InvitationFeaturesBlockProps,
} from "../../app/_components/invitation-features/invitation-features-block.ts";
import type { EventFacts } from "./event-facts.ts";
import type { FeatureSectionId, InvitationFeatures } from "./invitation-features.ts";

/*
 * The owner's second refinement of the elegant line (S1, S2, S3, S6, S10): every card sits straight, the three premium
 * skins count the seconds, the calendar shows the month of the great day with a heart on it, and a store of the gift
 * registry carries its own QR. The default look of every other layout is untouched, so the same tests prove both sides:
 * what the three premium skins add, and what the rest of the product keeps.
 */

const FEATURES_DIRECTORY = fileURLToPath(
  new URL("../../app/_components/invitation-features/", import.meta.url),
);
const PREMIUM_SKINS: readonly FeatureSkin[] = ["stationery", "editorial", "scenes"];
const NOW = new Date("2027-04-01T18:00:00Z");
const CALENDAR_HREF = "/i/boda-ana-luis/calendario.ics";

const FACTS: EventFacts = {
  title: "Boda de Ana y Luis",
  date: "2027-05-15",
  time: "17:00",
  places: [
    {
      label: "Ceremonia",
      field: "ceremonyAddress",
      name: "Parroquia de Santa Ana",
      address: "Av. Juárez 120, Centro, Querétaro",
    },
  ],
};

/** One invitation with a countdown, a plan, gifts, a calendar, and a playlist: every section these tests name. */
const FEATURES: InvitationFeatures = {
  timeZone: "America/Mexico_City",
  countdown: true,
  map: false,
  calendar: true,
  whatsapp: null,
  music: {
    url: "https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M",
    provider: "spotify",
    title: "Nuestra boda",
  },
  giftRegistry: true,
  giftRegistryDetails: {
    stores: [
      {
        name: "Liverpool",
        reference: "Evento 51234567",
        url: "https://mesaderegalos.liverpool.com.mx/milestaderegalos/51234567",
      },
      { name: "Amazon", url: "https://www.amazon.com.mx/wedding/ana-y-luis" },
    ],
    transfer: null,
    envelopes: false,
    note: null,
  },
  itinerary: [
    {
      time: "17:00",
      title: "Misa",
      place: "Parroquia de Santa Ana",
      address: "Av. Juárez 120, Centro, Querétaro",
    },
  ],
};

/** The same invitation with a registry that stores no store at all, so it draws no QR. */
const NO_STORES: InvitationFeatures = {
  ...FEATURES,
  giftRegistryDetails: { stores: [], transfer: null, envelopes: true, note: null },
};

function render(
  features: InvitationFeatures = FEATURES,
  options: Omit<InvitationFeaturesBlockProps, "features" | "facts"> = {},
): string {
  return renderToStaticMarkup(
    createElement(InvitationFeaturesBlock, {
      features,
      facts: FACTS,
      ...options,
      calendarHref: options.calendarHref ?? CALENDAR_HREF,
      now: options.now ?? NOW,
    }),
  );
}

/** How many times a piece of markup appears in a render. */
function count(html: string, needle: string): number {
  return html.split(needle).length - 1;
}

function attributeOf(tag: string, name: string): string | undefined {
  return new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1];
}

/** The feature ids a render draws, in document order. */
function sectionOrder(html: string): string[] {
  return [...html.matchAll(/data-feature="([^"]+)"/g)].map((match) => match[1] ?? "");
}

/** Every tag of one render that carries `marker`. */
function tagsWith(html: string, marker: string): string[] {
  return html.match(new RegExp(`<[a-z]+[^>]*${marker}[^>]*>`, "g")) ?? [];
}

/** The opening tags of the registry's store links, which are the only anchors that say «Ver mesa». */
function storeLinkTags(html: string): string[] {
  return (html.match(/<a\b[^>]*>[^<]*Ver mesa[^<]*<\/a>/g) ?? []).map((link) =>
    link.slice(0, link.indexOf(">") + 1),
  );
}

describe("the countdown of the premium skins counts the seconds (S2)", () => {
  // Seven seconds after the whole second, so the countdown has a real value to count in every unit.
  const TICKED = new Date("2027-04-01T18:00:07Z");

  it("adds a fourth unit, and its own word, to the three premium skins", () => {
    for (const skin of PREMIUM_SKINS) {
      const html = render(FEATURES, { skin, now: TICKED });

      for (const part of ["days", "hours", "minutes", "seconds"]) {
        assert.equal(count(html, `data-countdown-cell="${part}"`), 1, `${skin} draws ${part}`);
      }
      assert.match(html, />segundos</, skin);
      // The accessible name states the same numbers the cells show.
      assert.match(html, /aria-label="[^"]*segundos"/, skin);
    }
  });

  it("writes the seconds in the locale the page renders", () => {
    for (const skin of PREMIUM_SKINS) {
      const html = render(FEATURES, { skin, locale: "en", now: TICKED });

      assert.match(html, />seconds</, skin);
      assert.match(html, /aria-label="[^"]*seconds"/, skin);
      assert.doesNotMatch(html, /segundos/, skin);
    }
  });

  it("keeps the default countdown at days, hours, and minutes", () => {
    const html = render();

    for (const part of ["days", "hours", "minutes"]) {
      assert.equal(count(html, `data-countdown-part="${part}"`), 1, part);
    }
    assert.equal(count(html, 'data-countdown-part="seconds"'), 0);
    assert.doesNotMatch(html, /segundos|seconds/);
    assert.equal(count(html, "data-countdown-cell="), 0);
  });

  it("ticks the seconds without animating them", () => {
    const island = readFileSync(join(FEATURES_DIRECTORY, "countdown-island.ts"), "utf8");

    // The second tick is the one a skin that shows seconds asks for; every other look keeps the half-minute tick.
    assert.match(island, /}, 1_000\)/);
    // …and stops once the celebration has started, so a past invitation does not wake every second.
    assert.match(island, /next\.status === "live" \|\| next\.status === "passed"/);
    assert.match(island, /clearInterval\(secondTimer\)/);
    assert.match(island, /setInterval\(tick, TICK_MS\)/);
    assert.match(island, /setParts\(countdownParts\(target, new Date\(\), timeZone\)\)/);
    // A number that changes every second is not a number that moves: no animation, no transition, no live region.
    assert.doesNotMatch(island, /animate-|animation:|transition-/);
    assert.doesNotMatch(island, /aria-live/);
  });
});

describe("«El gran día»: the month calendar of the celebration (S3)", () => {
  it("draws the month of the event, with the day inside a heart", () => {
    for (const skin of PREMIUM_SKINS) {
      const html = render(FEATURES, { skin });

      assert.equal(count(html, 'data-month-calendar=""'), 1, skin);
      assert.match(html, /data-month-name="[^"]*"[^>]*>mayo</, skin);
      assert.match(html, /data-month-year="[^"]*"[^>]*>2027</, skin);
      assert.equal(count(html, 'data-month-heart=""'), 1, skin);
      // The day keeps its number and is named in words, so the heart is never the only cue.
      assert.match(html, /data-month-event=""[^>]*>[\s\S]*?data-month-heart/, skin);
      assert.match(html, />15 de mayo, el gran día</, skin);
      assert.match(html, />El gran día</, skin);
    }
  });

  it("starts the week on Monday in Spanish and on Sunday in English", () => {
    const spanish = render(FEATURES, { skin: "stationery" });
    const english = render(FEATURES, { skin: "stationery", locale: "en" });

    assert.deepEqual(
      [...spanish.matchAll(/data-month-weekday="[^"]*"[^>]*>([^<]+)</g)].map((match) => match[1]),
      ["lun", "mar", "mié", "jue", "vie", "sáb", "dom"],
    );
    assert.deepEqual(
      [...english.matchAll(/data-month-weekday="[^"]*"[^>]*>([^<]+)</g)].map((match) => match[1]),
      ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
    );
    assert.match(english, /data-month-name="[^"]*"[^>]*>May</);
    assert.match(english, />May 15, the big day</);
    assert.match(english, />The big day</);
    // The grid names the month it shows, so a reader knows which calendar this is.
    assert.match(spanish, /aria-label="Calendario de mayo de 2027"/);
    assert.match(english, /aria-label="May 2027 calendar"/);
  });

  it("keeps the day inside its own week and aligns the first day with its weekday", () => {
    const html = render(FEATURES, { skin: "editorial" });
    // May 2027 starts on a Saturday and the Spanish week starts on Monday: five blanks open the grid, and the last
    // week is completed so the month reads as a rectangle of seven columns.
    const cells = [...html.matchAll(/data-month-(blank|day)=""/g)].map((match) => match[1]);

    assert.equal(count(html, 'data-month-day=""'), 31);
    // Six whole weeks of seven cells: five blanks before the first day and six after the last one.
    assert.equal(cells.length, 42);
    assert.equal(count(html, 'data-month-blank=""'), 11);
    assert.deepEqual(cells.slice(0, 6), ["blank", "blank", "blank", "blank", "blank", "day"]);
    assert.equal(cells.at(-1), "blank");
  });

  it("leaves the default calendar with its two actions and no grid", () => {
    const html = render();

    assert.equal(count(html, "data-month-calendar="), 0);
    assert.doesNotMatch(html, /data-month-heart/);
    assert.match(html, />Agregar al calendario</);
    assert.match(html, /Google Calendar/);
    assert.match(html, /Descargar \.ics/);
    // The premium skins keep both actions under the grid.
    for (const skin of PREMIUM_SKINS) {
      const premium = render(FEATURES, { skin });

      assert.match(premium, /Google Calendar/, skin);
      assert.match(premium, /Descargar \.ics/, skin);
      assert.match(premium, /calendar\.google\.com/, skin);
    }
  });
});

describe("the gift registry and its QR (S6)", () => {
  it("draws a QR beside the store button of every store that has a link", () => {
    for (const skin of PREMIUM_SKINS) {
      const html = render(FEATURES, { skin });
      const codes = tagsWith(html, 'data-gift-qr=""');

      assert.equal(codes.length, 2, skin);
      for (const code of codes) {
        assert.match(code, /src="data:image\/svg\+xml/, code);
        // The QR is a picture of the store's page: it is not a second link, and it says what it opens.
        assert.doesNotMatch(code, /href=/, code);
      }
      assert.match(html, /alt="Código QR de la mesa de regalos de Liverpool"/, skin);
      assert.match(html, />Escanea el código para abrir la mesa</, skin);
    }
  });

  it("writes the QR's description in the locale the page renders", () => {
    for (const skin of PREMIUM_SKINS) {
      const html = render(FEATURES, { skin, locale: "en" });

      assert.match(html, /alt="QR code for the Liverpool gift registry"/, skin);
      assert.match(html, />Scan the code to open the registry</, skin);
    }
  });

  it("draws no QR when the registry stores no store", () => {
    for (const skin of PREMIUM_SKINS) {
      assert.equal(count(render(NO_STORES, { skin }), "data-gift-qr="), 0, skin);
    }
    assert.equal(count(render(), "data-gift-qr="), 0);
  });

  it("draws no QR for a store link the encoder cannot read", () => {
    // A store link is an https address the API validates; a value that is not one draws no code, never a broken image.
    const unreadable: InvitationFeatures = {
      ...FEATURES,
      giftRegistryDetails: {
        stores: [{ name: "Liverpool", url: "mailto:regalos@example.com" }],
        transfer: null,
        envelopes: false,
        note: null,
      },
    };

    for (const skin of PREMIUM_SKINS) {
      assert.equal(count(render(unreadable, { skin }), "data-gift-qr="), 0, skin);
      // The store itself still renders, so the guest keeps the link the owner stored.
      assert.match(render(unreadable, { skin }), /Liverpool/, skin);
    }
  });

  it("keeps the preview's QR inert: the picture draws, the store button stays a placeholder", () => {
    const html = render({ ...FEATURES, preview: true }, { skin: "stationery" });

    assert.equal(count(html, 'data-gift-qr=""'), 2);
    const links = storeLinkTags(html);

    assert.equal(links.length, 2);
    for (const link of links) {
      // A preview sends nothing anywhere: the store button is a placeholder, and the QR is only a picture of it.
      assert.equal(attributeOf(link, "href"), undefined, link);
      assert.equal(attributeOf(link, "data-preview-demo"), "", link);
    }
  });

  it("leaves the default registry exactly as it was: no QR, the same store links", () => {
    const html = render();

    assert.equal(count(html, "data-gift-qr="), 0);
    const links = storeLinkTags(html);

    assert.equal(links.length, 2);
    for (const link of links) {
      assert.match(attributeOf(link, "href") ?? "", /^https:\/\//, link);
    }
  });
});

describe("«only» and «exclude»: the layout chooses which sections a slot carries (S10)", () => {
  it("renders just the named sections, in the block's own order", () => {
    const html = render(FEATURES, { skin: "stationery", only: ["music"] });

    assert.deepEqual(sectionOrder(html), ["music"]);
    // The part carries its own section marker and no block id, so a layout places it freely.
    assert.match(html, /data-section="features-part"/);
    assert.doesNotMatch(html, /data-section="features"/);
    // A part render is not a features block: it draws no second block heading of its own.
    assert.doesNotMatch(html, /-features"/);
    assert.doesNotMatch(html, /Todo lo que necesitas/);
    // It is still the skin's paper, so a layout can hang it anywhere on the page.
    assert.match(html, /data-insert="music"/);

    const reordered = render(FEATURES, { only: ["calendar", "countdown"] });

    assert.deepEqual(sectionOrder(reordered), ["countdown", "calendar"]);
  });

  it("renders everything but the named sections, under the block's own heading", () => {
    const all = sectionOrder(render(FEATURES, { skin: "stationery" }));
    const html = render(FEATURES, { skin: "stationery", exclude: ["music"] });

    assert.deepEqual(
      sectionOrder(html),
      all.filter((id) => id !== "music"),
    );
    assert.match(html, /data-section="features"/);
    assert.match(html, /-features"/);
    assert.doesNotMatch(html, /data-insert="music"/);
  });

  it("renders nothing when the choice leaves no section", () => {
    assert.equal(render(FEATURES, { only: [] }), "");
    assert.equal(render(FEATURES, { exclude: [...SECTION_IDS] }), "");
  });

  it("keeps the whole block, byte for byte, when neither prop is given", () => {
    assert.equal(render(), render(FEATURES, { only: undefined, exclude: undefined }));
    for (const skin of PREMIUM_SKINS) {
      assert.equal(render(FEATURES, { skin }), render(FEATURES, { skin, exclude: undefined }));
    }
    // A layout that names sections still gets the skin's islands and forms.
    const html = render(FEATURES, { skin: "scenes", only: ["countdown", "gift-registry"] });

    assert.match(html, /data-countdown-target=/);
    assert.match(html, /data-copy-clabe=|data-gift-store=/);
  });
});

describe("every card straight (S1)", () => {
  it("draws no rotation in the three premium skins' sources", () => {
    for (const file of ["stationery-skin.ts", "editorial-skin.ts", "scenes-skin.ts"]) {
      const source = readFileSync(join(FEATURES_DIRECTORY, file), "utf8");

      assert.doesNotMatch(source, /rotate/i, file);
    }
  });

  it("draws no rotation in the three premium renders", () => {
    for (const skin of PREMIUM_SKINS) {
      const html = render(FEATURES, { skin });

      assert.doesNotMatch(html, /rotate[-(]/, skin);
      assert.doesNotMatch(html, /transform:/, skin);
    }
  });
});

/** Every section of the product, for the one test that excludes all of them. */
const SECTION_IDS: readonly FeatureSectionId[] = [
  "countdown",
  "itinerary",
  "gift-registry",
  "lodging",
  "livestream",
  "map",
  "calendar",
  "whatsapp",
  "music",
  "gallery",
  "rsvp",
  "pass",
  "guestAlbum",
  "guestbook",
];

describe("month calendar day gate (review advisory)", () => {
  it("refuses a day the month does not have, and keeps a real one", async () => {
    const { monthCalendarDate } = await import(
      "../../app/_components/invitation-features/month-calendar.ts"
    );

    assert.equal(monthCalendarDate("2027-02-31"), undefined);
    assert.equal(monthCalendarDate("2027-04-31"), undefined);
    assert.deepEqual(monthCalendarDate("2028-02-29"), { year: 2028, month: 2, day: 29 });
    assert.deepEqual(monthCalendarDate("2027-05-15"), { year: 2027, month: 5, day: 15 });
  });
});

describe("scenes gift-registry QR note contrast (verify finding)", () => {
  it("writes the note with the scene's full ink and keeps 4.5:1 on the glass tile over the accent band", async () => {
    const { SCENES_QR } = await import("../../app/_components/invitation-features/scenes-skin.ts");
    const { ELEGANT_THEMES, ELEGANT_THEME } = await import("../renderers/elegant-themes.ts");
    const { contrastRatio } = await import("../theme/contrast.ts");
    const channels = (hex: string): number[] =>
      [1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16));
    // The tile's glass: the surface at 10 % over the accent band.
    const glass = (surface: string, accent: string): string =>
      `#${channels(surface)
        .map((value, index) => Math.round(value * 0.1 + (channels(accent)[index] ?? 0) * 0.9))
        .map((value) => value.toString(16).padStart(2, "0"))
        .join("")}`;

    assert.match(SCENES_QR.noteClassName, /--scn-ink/);
    for (const key of ELEGANT_THEMES) {
      const { colors } = ELEGANT_THEME[key];
      const ratio = contrastRatio(colors.surface, glass(colors.surface, colors.accent));

      assert.ok(ratio >= 4.5, `${key}: ${ratio.toFixed(2)}:1`);
    }
  });
});

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { InvitationFeaturesBlock } from "../../app/_components/invitation-features/invitation-features-block.ts";
import type { EventFacts } from "./event-facts.ts";
import { type InvitationFeatures, PREVIEW_FORM_NOTE } from "./invitation-features.ts";

/**
 * The example invitation of the chooser is inert (odd/tasks/chooser-flow.md, S5): in preview mode no link leaves the
 * page and no form posts anywhere, with or without plan marks, while the guest page keeps its real links.
 */
const FACTS: EventFacts = {
  title: "XV años de Valentina",
  date: "2027-08-15",
  time: "18:00",
  places: [{ label: "Ceremonia", field: "ceremonyAddress", name: "Parroquia", address: "Calle 1" }],
};

const included = (name: string) => ({ name, label: "Incluido en Deluxe", locked: false as const });

const BASE: InvitationFeatures = {
  timeZone: "America/Mexico_City",
  countdown: true,
  map: true,
  calendar: true,
  whatsapp: { phone: "+525512345678" },
  music: { url: "https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M", provider: "spotify" },
  giftRegistry: true,
  gallery: [{ url: "https://invitame.mx/media/f1.jpg", width: 1200, height: 800, alt: "Foto" }],
  guestbook: {
    slug: "xv",
    entries: [{ authorName: "Ruiz", message: "¡Felicidades!" }],
    closed: false,
  },
  guestAlbum: { slug: "xv", photos: [], count: 0, closed: false },
  rsvp: { slug: "xv", partyLimit: 4, deadline: null, closed: false },
};

const MARKS = {
  map: included("Mapa"),
  calendar: included("Calendario"),
  whatsapp: included("WhatsApp"),
  music: included("Música"),
  gallery: included("Galería"),
  guestbook: included("Libro de firmas"),
  guestAlbum: included("Álbum"),
  rsvp: included("Confirmación"),
  countdown: included("Cuenta regresiva"),
};

function render(features: InvitationFeatures): string {
  return renderToStaticMarkup(
    createElement(InvitationFeaturesBlock, {
      features,
      facts: FACTS,
      calendarHref: "/i/xv/calendario.ics",
      now: new Date("2027-01-01T12:00:00Z"),
    }),
  );
}

describe("a preview render is inert (S5)", () => {
  for (const [label, marks] of [
    ["with included marks", MARKS],
    ["without any mark", undefined],
  ] as const) {
    it(`sends no visitor anywhere and posts nothing, ${label}`, () => {
      const html = render(
        marks === undefined
          ? { ...BASE, preview: true }
          : { ...BASE, preview: true, previewMarks: marks },
      );

      assert.deepEqual(
        [...html.matchAll(/<a[^>]*\shref="([^"]*)"/g)].map((match) => match[1]),
        [],
      );
      assert.doesNotMatch(html, /\saction="/);

      const forms = html.match(/<form[\s>][\s\S]*?<\/form>/g) ?? [];
      assert.equal(forms.length, 3);
      for (const form of forms) {
        assert.match(form, /<fieldset disabled=""/);
        assert.ok(form.includes(PREVIEW_FORM_NOTE));
      }
    });
  }

  it("keeps the guest links when preview is off", () => {
    assert.match(render(BASE), /href="https:\/\/wa\.me\//);
  });
});

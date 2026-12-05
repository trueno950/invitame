import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { InvitationFeaturesBlock } from "../../app/_components/invitation-features/invitation-features-block.ts";
import type { EventFacts } from "./event-facts.ts";
import {
  type FeaturePreviewMark,
  type InvitationFeatures,
  PREVIEW_FORM_NOTE,
} from "./invitation-features.ts";

/*
 * The preview marks of the chooser's example invitation (S5, T2). A mark travels inside `features`, so every
 * renderer passes it through without a code change: an included section keeps its content and carries the plan
 * that grants it in text above it, and a section the chosen plan lacks is replaced by one compact card that
 * names the plan and offers the action that switches to it. A block with no mark renders exactly the markup a
 * guest page ships today, which is what the baseline below pins.
 */

const BASELINE = fileURLToPath(new URL("./features-block.baseline.txt", import.meta.url));

const FACTS: EventFacts = {
  title: "XV años de Valentina",
  date: "2026-08-15",
  time: "18:00",
  places: [
    {
      label: "Ceremonia",
      field: "ceremonyAddress",
      name: "Parroquia de San Agustín",
      address: "Calle de los Fresnos 132, Ciudad de México",
    },
  ],
};

const ALL_OFF: InvitationFeatures = {
  timeZone: "America/Mexico_City",
  countdown: false,
  map: false,
  calendar: false,
  whatsapp: null,
  music: null,
  giftRegistry: false,
};

const PLAYLIST = "https://open.spotify.com/playlist/0000000000000000000000";

const PHOTO = {
  url: "https://invitame.mx/samples/quinceanera-valentina.svg",
  width: 600,
  height: 800,
  alt: "Mesa de la celebración",
};

const INCLUDED: FeaturePreviewMark = {
  name: "Música",
  label: "Incluido en Premium",
  locked: false,
};

const LOCKED_GALLERY: FeaturePreviewMark = {
  name: "Galería de fotos",
  label: "Deluxe",
  locked: true,
  unlockLabel: "Disponible en Deluxe",
  unlockHref: "/crear?paquete=pkg-deluxe",
  unlockActionLabel: "Agregar",
};

const WHATSAPP: InvitationFeatures = { ...ALL_OFF, whatsapp: { phone: "+525512345678" } };

const GUESTBOOK: InvitationFeatures = {
  ...ALL_OFF,
  guestbook: {
    slug: "xv-valentina",
    entries: [{ authorName: "Familia Ruiz", message: "¡Con muchas ganas!" }],
    closed: false,
  },
};

/** The features of one case, with everything a case does not name switched off. */
function featuresOf(overrides: Partial<InvitationFeatures>): InvitationFeatures {
  return { ...ALL_OFF, ...overrides };
}

function render(features: InvitationFeatures): string {
  return renderToStaticMarkup(createElement(InvitationFeaturesBlock, { features, facts: FACTS }));
}

/** The id prefix React derives for the first server render, normalized so the fixture never pins it. */
function stable(html: string): string {
  return html.replace(/_R_[0-9a-z]+_/g, "«id»");
}

/** The captured markup of one section, keyed by the name the fixture heads it with. */
function baseline(): ReadonlyMap<string, string> {
  const sections = new Map<string, string>();
  let current: string | undefined;

  for (const line of readFileSync(BASELINE, "utf8").split("\n")) {
    if (line === "" || line.startsWith("#")) {
      continue;
    }
    if (line.startsWith("--- ")) {
      current = line.slice(4);
    } else if (current !== undefined) {
      sections.set(current, line);
    }
  }

  return sections;
}

describe("the plan badge of an included section (S5)", () => {
  it("names the plan in text above the section it keeps", () => {
    const html = render(
      featuresOf({
        music: { url: PLAYLIST, provider: "spotify" },
        previewMarks: { music: INCLUDED },
      }),
    );

    assert.match(html, /data-preview-badge=""/);
    assert.match(html, />Incluido en Premium</);
    assert.match(html, /data-feature="music"/);
    assert.ok(html.includes(PLAYLIST), "the section keeps its own content");
    assert.ok(
      html.indexOf("Incluido en Premium") < html.indexOf('data-feature="music"'),
      "the badge sits above the section",
    );
  });

  it("draws the badge with an icon that is not the only cue", () => {
    const html = render(
      featuresOf({
        music: { url: PLAYLIST, provider: "spotify" },
        previewMarks: { music: INCLUDED },
      }),
    );
    const badge = /<p[^>]*data-preview-badge=""[\s\S]*?<\/p>/.exec(html)?.[0] ?? "";

    assert.match(badge, /<svg[^>]*aria-hidden="true"/);
    assert.match(badge, /Incluido en Premium/);
  });
});

describe("the locked card of a section the chosen plan lacks (S5)", () => {
  it("replaces the section and offers the action that switches plan", () => {
    const html = render(
      featuresOf({ gallery: [PHOTO], previewMarks: { gallery: LOCKED_GALLERY } }),
    );

    assert.match(html, /data-preview-locked=""/);
    assert.doesNotMatch(html, /data-gallery-grid/, "the section body is gone");
    assert.ok(!html.includes(PHOTO.url), "no photo of the locked section is rendered");
    assert.match(html, />Galería de fotos</, "the card names the feature");
    assert.match(html, />Disponible en Deluxe</);
    assert.match(html, />Agregar</);

    const action = /<a[^>]*href="\/crear\?paquete=pkg-deluxe"[^>]*>/.exec(html)?.[0] ?? "";

    assert.match(action, /data-preview-unlock=""/, "the unlock action is a real link");
    assert.match(action, /aria-label="Agregar: Galería de fotos"/);
  });

  it("keeps the unlock link working inside a preview render", () => {
    const html = render(
      featuresOf({
        gallery: [PHOTO],
        preview: true,
        previewMarks: { gallery: LOCKED_GALLERY },
      }),
    );

    assert.match(html, /href="\/crear\?paquete=pkg-deluxe"/);
    assert.match(html, />Disponible en Deluxe</);
  });
});

describe("a block without preview marks (S5, PRESERVE)", () => {
  it("renders exactly the markup this block rendered before the marks existed", () => {
    const captured = baseline();

    assert.equal(stable(render(WHATSAPP)), stable(captured.get("whatsapp") ?? "missing"));
    assert.equal(stable(render(GUESTBOOK)), stable(captured.get("guestbook") ?? "missing"));
  });

  it("renders no preview markup at all", () => {
    for (const features of [WHATSAPP, GUESTBOOK]) {
      assert.doesNotMatch(render(features), /data-preview/);
    }
  });

  it("treats an empty mark map as no marks", () => {
    assert.equal(render({ ...WHATSAPP, previewMarks: {} }), render(WHATSAPP));
    assert.equal(render({ ...GUESTBOOK, previewMarks: {} }), render(GUESTBOOK));
  });
});

describe("the preview mode of the block (S5)", () => {
  const PREVIEW: InvitationFeatures = featuresOf({
    preview: true,
    map: true,
    calendar: true,
    whatsapp: { phone: "+525512345678" },
    gallery: [PHOTO],
    guestbook: {
      slug: "xv-valentina",
      entries: [],
      closed: false,
    },
    guestAlbum: { slug: "xv-valentina", photos: [], count: 0, closed: false },
  });

  it("sends no outbound action anywhere", () => {
    const html = render(PREVIEW);

    assert.doesNotMatch(html, /href="https?:/);
    assert.doesNotMatch(html, /href="\/i\//, "not even the sample's own calendar download");
    assert.match(html, /data-preview-demo=""/);
  });

  it("keeps every form on screen but disabled under the sample note", () => {
    const html = render(PREVIEW);
    const forms = html.match(/<form[\s>][\s\S]*?<\/form>/g) ?? [];

    assert.equal(forms.length, 2, "the guestbook and the album");
    for (const form of forms) {
      assert.match(form, /data-preview-form=""/);
      assert.doesNotMatch(form, /\saction="/);
      assert.doesNotMatch(form, /\smethod="/);
      assert.match(form, /<fieldset disabled=""/);
      assert.ok(form.includes(PREVIEW_FORM_NOTE), "the note is on the card");
    }
  });

  it("is off unless the features say so", () => {
    const html = render({ ...WHATSAPP, previewMarks: {} });

    assert.doesNotMatch(html, /data-preview-form/);
    assert.doesNotMatch(html, /data-preview-demo/);
    assert.match(html, /href="https:\/\/wa\.me\//);
  });
});

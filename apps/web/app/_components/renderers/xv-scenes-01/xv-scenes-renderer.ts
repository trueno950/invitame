import { createElement, type ReactElement } from "react";

import { xvScenesEventFacts } from "../../../../lib/invitation-features/event-facts.ts";
import {
  type InvitationFeatures,
  showsGiftRegistry,
} from "../../../../lib/invitation-features/invitation-features.ts";
import type { Locale } from "../../../../lib/i18n/locale.ts";
import { rendererTextsFor } from "../../../../lib/i18n/renderer-texts.ts";
import { ELEGANT_THEME } from "../../../../lib/renderers/elegant-themes.ts";
import { hiddenFieldSet, nameLines } from "../../../../lib/renderers/invitation-fields.ts";
import {
  parseXVScenesConfiguration,
  parseXVScenesContent,
  XV_SCENES_COMPONENT_KEY,
} from "../../../../lib/renderers/xv-scenes-01.ts";
import type { ArchNameRow } from "../elegant-arch/arch-layout.ts";
import { ScenesLayout } from "../elegant-scenes/scenes-layout.ts";

/*
 * The `xv-scenes-01` invitation — «Escenas inmersivas» for XV años (T2; S1, S3, S5), following
 * `design/elegant-premium/03-escenas-inmersivas.html`: the sealed envelope, the hero inside a three-line gold
 * arch with a tiara and rose petals (or the celebrant's own framed photograph), her name very large in the
 * display face, the message, her parents with the honor sponsors and the chambelanes, the mass and the
 * reception, the dress code, the gift registry, the shared features block, the reply line, and the closing
 * medallion. The shared `ScenesLayout` draws the scenes; this module reads the XV años content and writes the
 * few strings only an XV uses.
 *
 * A server component with no client script: `.ts` + `createElement`, because `node --test` strips types but
 * does not compile JSX.
 */

export interface XVScenesRendererProperties {
  /** The `TemplateVersion.configuration` snapshot; parsed here, so an invalid one throws. */
  readonly configuration: unknown;
  /** The invitation data that fits the version's schema; parsed here, so an invalid one throws. */
  readonly content: unknown;
  /** The features the API gated for this invitation; absent when it has none, which renders nothing. */
  readonly features?: InvitationFeatures;
  /** The `.ics` download the public page owns; absent leaves the Google Calendar link alone. */
  readonly calendarHref?: string;
  /** The content fields of the sections this customer switched off (S8.3); absent hides nothing. */
  readonly hiddenFields?: readonly string[];
  /** The locale the guest page renders (F14; L19.2); absent reads as Spanish. */
  readonly locale?: Locale;
}

const h = createElement;

export function XVScenesRenderer({
  configuration,
  content,
  features,
  calendarHref,
  hiddenFields,
  locale,
}: XVScenesRendererProperties): ReactElement {
  const { theme: themeKey } = parseXVScenesConfiguration(configuration);
  const data = parseXVScenesContent(content, hiddenFields);
  const hidden = hiddenFieldSet(hiddenFields);
  const theme = ELEGANT_THEME[themeKey];
  const texts = rendererTextsFor(locale);

  // A section the customer switched off draws nothing, and a row it covered arrives empty (S8.3).
  const family: ArchNameRow[] = [
    ...(hidden.has("parents")
      ? []
      : [
          {
            key: "parents",
            label: texts["label.parents"],
            values: nameLines(data.parents),
          },
        ]),
    ...(hidden.has("honorSponsors")
      ? []
      : [
          {
            key: "honor-sponsors",
            label: texts["label.honorSponsors"],
            values: nameLines(data.honorSponsors),
          },
        ]),
    ...(data.chambelanes === undefined
      ? []
      : [
          {
            key: "chambelanes",
            label: texts["label.chambelanes"],
            values: nameLines(data.chambelanes),
          },
        ]),
  ];

  // The gift registry is rendered only when the API gated it on and the content carries a value (F7; S7);
  // with no features at all this is a preview, and the content alone decides.
  const giftRegistry = showsGiftRegistry(features, data.giftRegistry)
    ? data.giftRegistry
    : undefined;

  return h(ScenesLayout, {
    componentKey: XV_SCENES_COMPONENT_KEY,
    theme,
    themeKey,
    celebration: "quinceanera",
    ariaLabel: `${texts["xv.ariaInvitation"]} ${data.celebrantName}`,
    kicker: texts["xv.kicker"],
    names: [data.celebrantName],
    date: data.date,
    photoAlt: `${texts["invitation.photoAlt"]} ${data.celebrantName}`,
    ...(hidden.has("ceremonyPlace")
      ? {}
      : {
          ceremony: {
            key: "ceremony",
            label: texts["label.mass"],
            place: data.ceremonyPlace,
            address: data.ceremonyAddress,
            time: data.ceremonyTime,
          },
        }),
    ...(hidden.has("receptionPlace")
      ? {}
      : {
          reception: {
            key: "reception",
            label: texts["label.reception"],
            place: data.receptionPlace,
            address: data.receptionAddress,
            time: data.receptionTime,
          },
        }),
    family,
    ...(hidden.has("dressCode") ? {} : { dressCode: data.dressCode }),
    ...(giftRegistry === undefined ? {} : { giftRegistry }),
    ...(hidden.has("message")
      ? {}
      : { message: { text: data.message, signature: data.celebrantName } }),
    ...(hidden.has("rsvpContact") ? {} : { rsvpContact: data.rsvpContact }),
    ...(data.mainPhoto === undefined ? {} : { mainPhoto: data.mainPhoto }),
    headings: {
      message: texts["scenes.message"],
      family: texts["scenes.familyXV"],
      celebration: texts["scenes.celebration"],
      dressCode: texts["scenes.dressCode"],
      thanks: texts["scenes.thanks"],
    },
    facts: xvScenesEventFacts(data, hiddenFields, locale),
    ...(features === undefined ? {} : { features }),
    ...(calendarHref === undefined ? {} : { calendarHref }),
    ...(locale === undefined ? {} : { locale }),
  });
}

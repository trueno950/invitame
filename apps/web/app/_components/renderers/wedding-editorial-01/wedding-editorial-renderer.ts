import { createElement, type ReactElement } from "react";

import { weddingEditorialEventFacts } from "../../../../lib/invitation-features/event-facts.ts";
import {
  type InvitationFeatures,
  showsGiftRegistry,
} from "../../../../lib/invitation-features/invitation-features.ts";
import type { Locale } from "../../../../lib/i18n/locale.ts";
import { rendererTextsFor } from "../../../../lib/i18n/renderer-texts.ts";
import { ELEGANT_THEME } from "../../../../lib/renderers/elegant-themes.ts";
import { hiddenFieldSet, nameLines } from "../../../../lib/renderers/invitation-fields.ts";
import {
  parseWeddingEditorialConfiguration,
  parseWeddingEditorialContent,
  WEDDING_EDITORIAL_COMPONENT_KEY,
} from "../../../../lib/renderers/wedding-editorial-01.ts";
import type { ArchNameRow } from "../elegant-arch/arch-layout.ts";
import { EditorialLayout } from "../elegant-editorial/editorial-layout.ts";

/*
 * The `wedding-editorial-01` invitation — «Editorial de lujo» for a wedding (T2; S1, S3, S5), following
 * `design/elegant-premium/01-editorial-de-lujo.html`: the full-bleed still life of blooms and the couple's
 * rings (or the couple's own photograph), the names very large in the display face, the thin date line, and the
 * numbered chapters — the story, the two families and the padrinos, the celebration, the dress code, the gift
 * registry — then the shared features block, the reply line, and the closing. The shared `EditorialLayout`
 * draws the spread; this module reads the wedding content and writes the few strings only a wedding uses.
 *
 * A server component with no client script: `.ts` + `createElement`, because `node --test` strips types but
 * does not compile JSX.
 */

export interface WeddingEditorialRendererProperties {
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

export function WeddingEditorialRenderer({
  configuration,
  content,
  features,
  calendarHref,
  hiddenFields,
  locale,
}: WeddingEditorialRendererProperties): ReactElement {
  const { theme: themeKey } = parseWeddingEditorialConfiguration(configuration);
  const data = parseWeddingEditorialContent(content, hiddenFields);
  const hidden = hiddenFieldSet(hiddenFields);
  const theme = ELEGANT_THEME[themeKey];
  const texts = rendererTextsFor(locale);
  const couple = `${data.coupleNameOne} ${texts["invitation.nameJoin"]} ${data.coupleNameTwo}`;

  // A wedding that announces no family and no sponsors shows no family chapter at all.
  const family: ArchNameRow[] = [
    ...(data.firstFamilyParents === undefined
      ? []
      : [
          {
            key: "first-family",
            label: `${texts["label.familyOf"]} ${data.coupleNameOne}`,
            values: nameLines(data.firstFamilyParents),
          },
        ]),
    ...(data.secondFamilyParents === undefined
      ? []
      : [
          {
            key: "second-family",
            label: `${texts["label.familyOf"]} ${data.coupleNameTwo}`,
            values: nameLines(data.secondFamilyParents),
          },
        ]),
    ...(data.weddingSponsors === undefined
      ? []
      : [
          {
            key: "sponsors",
            label: texts["label.sponsors"],
            values: nameLines(data.weddingSponsors),
          },
        ]),
  ];

  // The gift registry is rendered only when the API gated it on and the content carries a value (F7; S7);
  // with no features at all this is a preview, and the content alone decides.
  const giftRegistry = showsGiftRegistry(features, data.giftRegistry)
    ? data.giftRegistry
    : undefined;

  return h(EditorialLayout, {
    componentKey: WEDDING_EDITORIAL_COMPONENT_KEY,
    theme,
    themeKey,
    celebration: "couple",
    ariaLabel: `${texts["wedding.ariaInvitation"]} ${couple}`,
    kicker: texts["wedding.kicker"],
    names: [data.coupleNameOne, data.coupleNameTwo],
    date: data.date,
    photoAlt: `${texts["invitation.photoAlt"]} ${couple}`,
    ...(hidden.has("ceremonyPlace")
      ? {}
      : {
          ceremony: {
            key: "ceremony",
            label: texts["label.ceremony"],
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
      : {
          message: {
            text: data.message,
            signature: couple,
            ...(data.hashtag === undefined ? {} : { hashtag: data.hashtag }),
          },
        }),
    ...(hidden.has("rsvpContact") ? {} : { rsvpContact: data.rsvpContact }),
    ...(data.mainPhoto === undefined ? {} : { mainPhoto: data.mainPhoto }),
    chapters: {
      story: texts["editorial.storyCouple"],
      family: texts["editorial.familyCouple"],
      celebration: texts["editorial.celebration"],
      details: texts["editorial.details"],
      gifts: texts["label.giftRegistry"],
      thanks: texts["editorial.thanks"],
    },
    facts: weddingEditorialEventFacts(data, hiddenFields, locale),
    ...(features === undefined ? {} : { features }),
    ...(calendarHref === undefined ? {} : { calendarHref }),
    ...(locale === undefined ? {} : { locale }),
  });
}

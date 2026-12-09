import type { CSSProperties, ReactNode } from "react";

import {
  type GalleryDesign,
  type Heading,
  LANDING_COPY,
  type PricingPackage,
} from "../../../lib/landing/copy.ts";
import { planAdditions, planPrice, type LandingCatalog } from "../../../lib/landing/pricing.ts";
import { BABY_SHOWER_THEME } from "../../../lib/renderers/baby-shower-themes.ts";
import { BAPTISM_THEME } from "../../../lib/renderers/baptism-themes.ts";
import { BIRTHDAY_THEME } from "../../../lib/renderers/birthday-themes.ts";
import { ELEGANT_THEME } from "../../../lib/renderers/elegant-themes.ts";
import type { GalleryOccasionKey } from "../../../lib/landing/copy.ts";
import { Ornament } from "../ornament.tsx";
import { focusRing } from "../ui.ts";
import { CreateInvitationLink } from "./actions.tsx";
import { Art, type ArtName, pick } from "./art.tsx";
import styles from "./landing.module.css";
import { DesignThumbnail } from "./stationery.tsx";

const { gallery, pricing, steps, faq, trust } = LANDING_COPY;

/** The first cards of the gallery, XV años and bodas, take a wide horizontal layout. */
const FEATURED_DESIGNS = 2;

/** The trust strip under the hero: what every celebration gets, in four short facts. */
export function TrustStrip() {
  return (
    <section aria-label={trust.label} className={styles.trust}>
      <ul className={`${styles.wrap} ${styles.trustList}`}>
        {trust.items.map((item) => (
          <li key={item.title}>
            <b>{item.title}</b>
            <span>{item.detail}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

interface SectionHeadProperties {
  id: string;
  eyebrow: string;
  heading: Heading;
  intro: string;
  /** Show the gold flourish under the heading. */
  flourish?: boolean;
  className?: string;
}

/** The centered head of a section: eyebrow pill, heading with its accent, flourish, and intro. */
export function SectionHead({
  id,
  eyebrow,
  heading,
  intro,
  flourish = true,
  className = "",
}: SectionHeadProperties) {
  return (
    <div className={`${styles.sectionHead} ${className}`}>
      <p className={styles.eyebrow}>
        <Ornament name="bud" />
        {eyebrow}
      </p>
      <h2 className={styles.sectionTitle} id={id}>
        <AccentHeading heading={heading} />
      </h2>
      {flourish ? <Ornament className={styles.flourish} name="divider" /> : null}
      <p className={styles.sectionIntro}>{intro}</p>
    </div>
  );
}

export function AccentHeading({ heading }: { heading: Heading }): ReactNode {
  return (
    <>
      {heading.before}
      <em className={styles.accent}>{heading.accent}</em>
      {heading.after}
    </>
  );
}

/** «Diseños para cada celebración»: the published occasion lines, each one a way to start (S3). */
interface ThemeColors {
  colors: { background: string; soft: string; accent: string };
}

/** The published themes of each occasion line, so a card shows the real palettes a customer can choose from. */
const OCCASION_THEMES: Record<GalleryOccasionKey, readonly ThemeColors[]> = {
  quinceanera: Object.values(ELEGANT_THEME),
  wedding: [...Object.values(ELEGANT_THEME)].reverse(),
  birthday: Object.values(BIRTHDAY_THEME),
  "baby-shower": Object.values(BABY_SHOWER_THEME),
  baptism: Object.values(BAPTISM_THEME),
};

/** The card's palette: its lead theme tints the backdrop and the next two color the sheets fanned behind the sample. */
function cardPalette(themes: readonly ThemeColors[]): CSSProperties {
  const [lead, second = lead, third = lead] = themes;
  return {
    "--card-soft": lead?.colors.soft,
    "--card-accent": lead?.colors.accent,
    "--sheet-one": second?.colors.background,
    "--sheet-one-edge": second?.colors.accent,
    "--sheet-two": third?.colors.background,
    "--sheet-two-edge": third?.colors.accent,
  } as CSSProperties;
}

export function DesignGallery() {
  return (
    <section
      aria-labelledby="disenos-title"
      className={`${styles.section} ${styles.gallery}`}
      id="disenos"
    >
      <div className={styles.wrap}>
        <SectionHead
          eyebrow={gallery.eyebrow}
          heading={gallery.heading}
          id="disenos-title"
          intro={gallery.intro}
        />
        <ul className={styles.designs}>
          {gallery.designs.map((design: GalleryDesign, index) => {
            const themes = OCCASION_THEMES[design.occasionKey];
            return (
              <li
                className={`${styles.design} ${index < FEATURED_DESIGNS ? styles.designFeatured : ""}`}
                key={design.occasion}
                style={cardPalette(themes)}
              >
                <span className={styles.shell}>
                  <DesignThumbnail design={design} />
                </span>
                <div className={styles.designMeta}>
                  <span className={styles.tag}>{design.occasion}</span>
                  <h3 className={styles.designName}>{design.name}</h3>
                  <div className={styles.palette}>
                    <span aria-hidden="true" className={styles.swatches}>
                      {themes.map((theme) => (
                        <span
                          key={theme.colors.accent + theme.colors.soft}
                          style={{ background: theme.colors.accent }}
                        />
                      ))}
                    </span>
                    <p className={styles.designDetail}>{design.detail}</p>
                  </div>
                  <CreateInvitationLink action={design.action} small variant="ghost" />
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

/**
 * One package card: name, the MXN price the catalog answers, its feature set, and the start action (S4). The price
 * and the features come from the read the page made, so a card never states an amount the administration has not
 * set: without a price it says «Precio por definir», and without a catalog it keeps the seeded feature list.
 */
function PlanCard({ item, catalog }: { item: PricingPackage; catalog: LandingCatalog }) {
  const price = planPrice(catalog, item);
  const { base, features } = planAdditions(catalog, item);

  return (
    <article className={`${styles.plan} ${item.featured ? styles.planFeatured : ""}`}>
      <header className={styles.planHead}>
        <h3 className={styles.planName}>{item.name}</h3>
        {item.badge ? <span className={styles.planBadge}>{item.badge}</span> : null}
      </header>
      <p className={styles.planPrice}>
        {price === null ? (
          <span className={styles.planPriceUnknown}>{pricing.unknownPrice}</span>
        ) : (
          <>
            {price.amount}
            <small>{price.currency}</small>
          </>
        )}
      </p>
      <p className={styles.planSummary}>{item.summary}</p>
      {base === null ? null : <p className={styles.planBase}>{pricing.includesBase(base)}</p>}
      <ul className={styles.planFeatures}>
        {features.map((feature) => (
          <li key={feature}>
            <Ornament name="bud" />
            {feature}
          </li>
        ))}
      </ul>
      <CreateInvitationLink
        action={item.action}
        small
        variant={item.featured ? "primary" : "ghost"}
      />
    </article>
  );
}

/** «Elige tu paquete»: the three seeded packages and the MXN prices the catalog answers (S4). */
export function Pricing({ catalog }: { catalog: LandingCatalog }) {
  return (
    <section aria-labelledby="precios-title" className={styles.section} id="precios">
      <div className={styles.wrap}>
        <SectionHead
          eyebrow={pricing.eyebrow}
          heading={pricing.heading}
          id="precios-title"
          intro={pricing.intro}
        />
        <div className={styles.plans}>
          {pricing.packages.map((item) => (
            <PlanCard catalog={catalog} item={item} key={item.key} />
          ))}
        </div>
        <p className={styles.plansNote}>{pricing.note}</p>
      </div>
    </section>
  );
}

const STEP_ICONS: readonly [ArtName, ...ArtName[]] = [
  "iconCards",
  "iconQuill",
  "iconCalendar",
  "iconEnvelope",
];

/** «Cómo funciona»: the four steps that work today, in the present tense (S5). */
export function HowItWorks() {
  return (
    <section
      aria-labelledby="como-funciona-title"
      className={`${styles.section} ${styles.steps}`}
      id="como-funciona"
    >
      <div className={styles.wrap}>
        <SectionHead
          eyebrow={steps.eyebrow}
          heading={steps.heading}
          id="como-funciona-title"
          intro={steps.intro}
        />
        <ol className={styles.stepList}>
          {steps.items.map((step, index) => (
            <li className={styles.step} key={step.title}>
              <div className={styles.medallion}>
                <span aria-hidden="true" className={styles.stepNumber}>
                  {index + 1}
                </span>
                <Art name={pick(STEP_ICONS, index)} />
              </div>
              <h3 className={styles.stepTitle}>{step.title}</h3>
              <p className={styles.stepBody}>{step.body}</p>
            </li>
          ))}
        </ol>
        <div className={styles.stepsAction}>
          <CreateInvitationLink action={steps.action} />
        </div>
      </div>
    </section>
  );
}

/** «Preguntas frecuentes»: duration, RSVP, payment, and refunds, as native disclosures (S6). */
export function Faq() {
  return (
    <section aria-labelledby="faq-title" className={styles.section} id="faq">
      <div className={styles.wrap}>
        <SectionHead eyebrow={faq.eyebrow} heading={faq.heading} id="faq-title" intro={faq.intro} />
        <div className={styles.faq}>
          {faq.items.map((item, index) => (
            <details className={styles.faqItem} key={item.question} open={index === 0}>
              <summary className={`${styles.faqQuestion} ${focusRing}`}>{item.question}</summary>
              <p className={styles.faqAnswer}>{item.answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

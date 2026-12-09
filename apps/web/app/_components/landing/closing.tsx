import Link from "next/link";

import { accountAction, LANDING_COPY, shouldShowTestimonials } from "../../../lib/landing/copy.ts";
import { Ornament } from "../ornament.tsx";
import { focusRing } from "../ui.ts";
import { Wordmark } from "../wordmark.tsx";
import { CreateInvitationLink, SignInLink } from "./actions.tsx";
import { Art } from "./art.tsx";
import styles from "./landing.module.css";

const { closing, footer, hero, stickyAction, testimonials } = LANDING_COPY;

/** Real customers' words (S10). With no testimonial yet the section is not rendered at all. */
export function Testimonials() {
  if (!shouldShowTestimonials(testimonials.items)) {
    return null;
  }
  return (
    <section aria-labelledby="opiniones-title" className={styles.section}>
      <div className={styles.wrap}>
        <div className={styles.sectionHead}>
          <p className={styles.eyebrow}>
            <Ornament name="bud" />
            {testimonials.eyebrow}
          </p>
          <h2 className={styles.sectionTitle} id="opiniones-title">
            {testimonials.heading.before}
            <em className={styles.accent}>{testimonials.heading.accent}</em>
          </h2>
        </div>
        <ul className={styles.testimonials}>
          {testimonials.items.map((item) => (
            <li key={item.name + item.quote}>
              <figure className={styles.testimonial}>
                <blockquote>{item.quote}</blockquote>
                <figcaption>
                  <b>{item.name}</b>
                  <span>{item.occasion}</span>
                </figcaption>
              </figure>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** The main action fixed to the bottom of narrow screens; hidden on wide screens, where the header is enough. */
export function StickyCreateBar() {
  return (
    <div className={styles.stickyBar}>
      <CreateInvitationLink action={stickyAction} />
    </div>
  );
}

/** The closing band: the wax seal in its crest, the invitation, and the two ways forward. */
export function ClosingBand({ signedIn }: { signedIn: boolean }) {
  return (
    <>
      <Testimonials />
      <section aria-labelledby="cierre-title" className={styles.section}>
        <div className={`${styles.wrap} ${styles.closingShell}`}>
          <div className={styles.closing}>
            <Art className={`${styles.closingRoses} ${styles.closingRosesLow}`} name="bouquet" />
            <Art className={`${styles.closingRoses} ${styles.closingRosesHigh}`} name="bouquet" />
            <div aria-hidden="true" className={styles.crest}>
              <span className={styles.seal}>
                <span className={styles.monogram}>{hero.monogram}</span>
              </span>
            </div>
            <h2 className={`${styles.sectionTitle} ${styles.closingTitle}`} id="cierre-title">
              {closing.heading}
            </h2>
            <p className={styles.closingBody}>{closing.body}</p>
            <div className={styles.closingActions}>
              <CreateInvitationLink action={closing.create} />
              <SignInLink
                action={signedIn ? accountAction(true) : closing.account}
                variant="ghost"
              />
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

/**
 * The footer: the wordmark, the landing's three sections, the three legal pages (odd/tasks/launch-readiness.md;
 * S3), the account link, and the copyright line. Every label and every target is the landing copy's own, so the
 * component holds no literal link.
 */
export function LandingFooter({ signedIn }: { signedIn: boolean }) {
  const account = signedIn ? accountAction(true) : footer.signIn;
  return (
    <footer className={styles.footer}>
      <Ornament className={styles.footerDivider} name="divider" />
      <div className={`${styles.wrap} ${styles.footerRow}`}>
        <Wordmark />
        <nav aria-label={footer.label} className={styles.footerNav}>
          {footer.links.map((link) => (
            <a className={`${styles.footerLink} ${focusRing}`} href={link.href} key={link.href}>
              {link.label}
            </a>
          ))}
          {footer.legal.map((link) => (
            <Link className={`${styles.footerLink} ${focusRing}`} href={link.href} key={link.href}>
              {link.label}
            </Link>
          ))}
          <Link className={`${styles.footerLink} ${focusRing}`} href={account.href}>
            {account.label}
          </Link>
        </nav>
        <small className={styles.footerNote}>{footer.copyright(new Date().getFullYear())}</small>
      </div>
    </footer>
  );
}

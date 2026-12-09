import Link from "next/link";

import { CustomerPageFrame } from "../../app/_components/customer-shell.tsx";
import { Ornament } from "../../app/_components/ornament.tsx";
import { statusNote, textButton } from "../../app/_components/ui.ts";
import { legalNavigation, type LegalPageCopy, type LegalPageKey } from "./copy.ts";

/**
 * The shared shell of the three draft legal pages (odd/tasks/launch-readiness.md; S3): the public frame
 * of `/ingresar`, so a visitor without a session lands on a page of the same product, around one reading
 * column. The head carries the eyebrow, the title, the intro, the draft note, and the date; the body is
 * the typed sections of `copy.ts`, rendered as paragraphs and description lists, so no page markup can
 * drift from the text the test checks. A server component without client JavaScript, and indexable: it
 * answers no `robots` metadata.
 */
export function LegalDocument({
  page,
  current,
}: {
  page: LegalPageCopy;
  /** The page the reader is on, so the legal navigation marks it instead of linking to it. */
  current: LegalPageKey;
}) {
  const navigation = legalNavigation(current);

  return (
    <CustomerPageFrame className="pb-24 sm:pb-32" nav="public">
      <article className="mx-auto w-full max-w-3xl pt-10 sm:pt-14">
        <div className="rounded-card bg-surface/55 p-2 shadow-paper ring-1 ring-gold/45">
          <div className="rounded-panel bg-surface px-6 pb-10 pt-9 ring-1 ring-rose/50 sm:px-10 sm:pb-12 sm:pt-11">
            <header>
              <p className="inline-flex items-center gap-2.5 rounded-full bg-surface/75 py-1.5 pl-3 pr-4 text-xs font-medium uppercase tracking-[0.18em] text-primary ring-1 ring-gold/55">
                <Ornament className="size-4.5" name="bud" />
                {page.eyebrow}
              </p>
              <Ornament className="mt-3 h-auto w-48" name="divider" />
              <h1 className="font-display text-[2rem] font-semibold leading-[1.1] text-balance text-ink sm:text-[2.375rem]">
                {page.heading}
              </h1>
              <p className="mt-3 text-[0.9375rem] leading-relaxed text-pretty text-muted">
                {page.intro}
              </p>
              <p className={`${statusNote} mt-6 font-medium`}>{page.draftNote}</p>
              <p className="mt-3 text-sm text-muted">
                {page.lastUpdatedLabel}:{" "}
                <time dateTime={page.lastUpdatedIso}>{page.lastUpdated}</time>
              </p>
            </header>

            <nav
              aria-label="Documentos legales"
              className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 border-y border-gold/40 py-3"
            >
              {navigation.map((link) =>
                link.current ? (
                  <span
                    aria-current="page"
                    className="text-sm font-medium text-ink"
                    key={link.href}
                  >
                    {link.label}
                  </span>
                ) : (
                  <Link className={textButton} href={link.href} key={link.href}>
                    {link.label}
                  </Link>
                ),
              )}
            </nav>

            {page.sections.map((section) => (
              <section className="mt-10" key={section.heading}>
                <h2 className="font-display text-2xl font-semibold leading-tight text-ink">
                  {section.heading}
                </h2>
                {section.callout === undefined ? null : (
                  <p className="mt-4 rounded-field border border-gold/60 border-l-4 border-l-primary bg-rose-50 px-5 py-4 font-medium text-ink">
                    {section.callout}
                  </p>
                )}
                {section.paragraphs?.map((paragraph) => (
                  <p
                    className="mt-3 text-[0.9375rem] leading-relaxed text-pretty text-muted"
                    key={paragraph}
                  >
                    {paragraph}
                  </p>
                ))}
                {section.items === undefined || section.items.length === 0 ? null : (
                  <dl className="mt-5 grid gap-4">
                    {section.items.map((item) => (
                      <div
                        className="rounded-field bg-rose-50/60 px-4 py-3 ring-1 ring-gold/35"
                        key={item.term}
                      >
                        <dt className="text-sm font-medium text-ink">{item.term}</dt>
                        <dd className="mt-1 text-[0.9375rem] leading-relaxed text-pretty text-muted">
                          {item.description}
                        </dd>
                      </div>
                    ))}
                  </dl>
                )}
              </section>
            ))}
          </div>
        </div>
      </article>
    </CustomerPageFrame>
  );
}

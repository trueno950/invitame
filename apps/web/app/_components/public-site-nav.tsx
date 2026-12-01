import Link from "next/link";

import { LANDING_COPY } from "../../lib/landing/copy.ts";
import { focusRing, textButton } from "./ui.ts";
import { Wordmark } from "./wordmark.tsx";

const { nav } = LANDING_COPY;

/**
 * The header of a page a visitor without a session reads (odd/tasks/start-without-account.md; S2): the public chooser
 * and its sample preview show the landing's navigation — the wordmark, «Diseños», «Precios», and «Ingresar» — instead
 * of the account's «Mi cuenta» / «Mis invitaciones».
 *
 * The labels and the sign-in target are the landing's own copy, so the two pages can never disagree, and the two
 * anchors are written as paths to the landing (`/#disenos`, `/#precios`) because this page is not that one. A signed-in
 * visitor never sees this header: the chooser keeps the account shell for them.
 */
export function PublicSiteNav() {
  return (
    <nav
      aria-label={nav.label}
      className="flex items-center gap-4 rounded-full bg-surface/80 px-6 py-2.5 shadow-soft ring-1 ring-gold/35 backdrop-blur-md sm:px-7"
    >
      <Link className={`rounded-lg ${focusRing}`} href="/">
        <Wordmark />
      </Link>
      <div className="ml-auto flex items-center gap-4">
        {/*
          The section links leave a phone's header at the landing's own breakpoint (720 px), so a 390 px header keeps
          the wordmark and «Ingresar» on one line instead of scrolling the page sideways.
        */}
        <div className="hidden items-center gap-4 min-[721px]:flex">
          {nav.links.map((link) => (
            <Link className={textButton} href={`/${link.href}`} key={link.href}>
              {link.label}
            </Link>
          ))}
        </div>
        {/*
          Not prefetched: `/ingresar` reads the session through `proxy.ts`, so a prefetch would run that read in the
          background, exactly like the account header's links.
        */}
        <Link className={textButton} href={nav.signIn.href} prefetch={false}>
          {nav.signIn.label}
        </Link>
      </div>
    </nav>
  );
}

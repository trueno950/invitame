import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { connection } from "next/server";

import { INVITATION_COPY } from "../../../../lib/customer/copy.ts";
import { INVITATION_PATHS } from "../../../../lib/customer/invitations.ts";
import { findPreviewTarget } from "../../../../lib/customer/template-preview.ts";
import { themeStepPath } from "../../../../lib/customer/template-steps.ts";
import { findRenderer } from "../../../../lib/renderers/registry.ts";
import { sessionCookieHeader } from "../../../../lib/server/api-client.ts";
import { requestOrigin } from "../../../../lib/server/request-origin.ts";
import { BackLink } from "../../../_components/back-link.tsx";
import { CustomerWorkspaceShell } from "../../../_components/customer-workspace-shell.tsx";
import { PublicSiteNav } from "../../../_components/public-site-nav.tsx";
import { quietButton, textButton } from "../../../_components/ui.ts";
import { chooserCatalog } from "../../_lib/catalog.ts";

export const metadata: Metadata = {
  title: INVITATION_COPY.previewPageTitle,
  // A sample of one published design: nothing personal, and nothing a search result should index.
  robots: { index: false, follow: false },
};

/** The width of the phone the sample is rendered at: the same 390 px the layouts are designed for. */
const PHONE_WIDTH = "24.375rem";

/** The notice of a page that has no sample to show, with the shared way back to the chooser (T2; S2.3). */
function PlainShell({
  heading,
  body,
  signedIn,
}: {
  heading: string;
  body: string;
  signedIn: boolean;
}) {
  return (
    <CustomerWorkspaceShell
      back={signedIn}
      eyebrow={INVITATION_COPY.previewEyebrow}
      heading={heading}
      intro={body}
      nav={signedIn ? "account" : "public"}
    >
      <Link className={quietButton} href={INVITATION_PATHS.create}>
        {INVITATION_COPY.previewBack}
      </Link>
    </CustomerWorkspaceShell>
  );
}

/**
 * `/crear/vista/[versionId]` (odd/tasks/start-without-account.md; S2; T9, T10b; S9, S10): «Ver completa» from the theme
 * step of the public chooser. The page shows the sample invitation of one published version at phone width, rendered by
 * the same allow-listed renderer the guest page uses, with the configuration the version stores — never a screenshot. It
 * reads the catalog anonymously, like the chooser, so a visitor without a session sees the same sample, and only the
 * header and the «← Mis invitaciones» pill follow the session. An id the catalog does not publish, a template id instead
 * of a version id, and a snapshot the renderer refuses all answer the same friendly notice, and the page leads back to
 * choosing that template, which is the theme step with this theme still selected. The sample is never a dead end (T2;
 * S2.3).
 */
export default async function TemplatePreviewPage({
  params,
}: {
  params: Promise<{ versionId: string }>;
}) {
  await connection();
  const [{ versionId }, requestHeaders] = await Promise.all([params, headers()]);
  const origin = requestOrigin(requestHeaders);
  const signedIn = sessionCookieHeader(requestHeaders.get("cookie")) !== undefined;
  const catalog = await chooserCatalog();

  if (catalog === undefined) {
    return (
      <PlainShell
        body={INVITATION_COPY.unavailableBody}
        heading={INVITATION_COPY.previewUnavailableHeading}
        signedIn={signedIn}
      />
    );
  }

  const target =
    origin === undefined ? undefined : findPreviewTarget(catalog.templates, versionId, origin);
  const Renderer =
    target === undefined ? undefined : findRenderer(target.template.publishedVersion.componentKey);

  if (target === undefined || Renderer === undefined) {
    return (
      <PlainShell
        body={INVITATION_COPY.previewNotFoundBody}
        heading={INVITATION_COPY.previewNotFoundHeading}
        signedIn={signedIn}
      />
    );
  }

  // The way back keeps the choice: the theme step, with this published version selected.
  const chooser = themeStepPath(versionId);

  return (
    <main className="paper-wash relative isolate min-h-screen px-4 py-5 text-ink sm:px-8 sm:py-8">
      {signedIn ? null : (
        <div className="mx-auto mb-4 w-full max-w-6xl">
          <PublicSiteNav />
        </div>
      )}
      <div className="mx-auto flex w-full flex-col gap-4" style={{ maxWidth: PHONE_WIDTH }}>
        {signedIn ? (
          <div className="flex items-center">
            <BackLink />
          </div>
        ) : null}

        <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-panel bg-surface/90 px-4 py-2.5 ring-1 ring-gold/45">
          <div className="min-w-0">
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-primary">
              {INVITATION_COPY.sampleNote}
            </p>
            <p className="truncate font-medium text-ink">{target.template.name}</p>
          </div>
          <Link className={textButton} href={chooser}>
            {INVITATION_COPY.previewChoose}
          </Link>
        </header>

        <h1 className="sr-only">{INVITATION_COPY.previewHeading(target.template.name)}</h1>
        <p className="text-center text-sm leading-6 text-pretty text-muted">
          {INVITATION_COPY.previewIntro}
        </p>

        <Renderer configuration={target.sample.configuration} content={target.sample.content} />

        <div className="flex justify-center pb-4">
          <Link className={textButton} href={chooser}>
            {INVITATION_COPY.previewBack}
          </Link>
        </div>
      </div>
    </main>
  );
}

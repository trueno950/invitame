import type { Metadata } from "next";
import { headers } from "next/headers";
import { connection } from "next/server";

import { planOptions, selectedPackage } from "../../../../lib/customer/chooser-view.ts";
import { INVITATION_COPY } from "../../../../lib/customer/copy.ts";
import { hostOnlyFeatures, previewMarksFor } from "../../../../lib/customer/feature-plans.ts";
import { INVITATION_PATHS, packageChoices } from "../../../../lib/customer/invitations.ts";
import { findPreviewTarget } from "../../../../lib/customer/template-preview.ts";
import {
  type ChooserQuery,
  PACKAGE_PARAM,
  previewAdvanceHref,
  previewCloseHref,
  previewPlanHref,
} from "../../../../lib/customer/template-steps.ts";
import { findRenderer } from "../../../../lib/renderers/registry.ts";
import { sampleFeaturesFor } from "../../../../lib/renderers/sample-features.ts";
import { sessionCookieHeader } from "../../../../lib/server/api-client.ts";
import { requestOrigin } from "../../../../lib/server/request-origin.ts";
import { CustomerWorkspaceShell } from "../../../_components/customer-workspace-shell.tsx";
import { PublicSiteNav } from "../../../_components/public-site-nav.tsx";
import { primaryButton, quietButton } from "../../../_components/ui.ts";
import { PlanSwitcher } from "../../_components/chooser-preview.tsx";
import { chooserCatalog } from "../../_lib/catalog.ts";

export const metadata: Metadata = {
  title: INVITATION_COPY.previewPageTitle,
  // A sample of one published design: nothing personal, and nothing a search result should index.
  robots: { index: false, follow: false },
};

/** The width of the phone the sample is rendered at: the same 390 px the layouts are designed for. */
const PHONE_WIDTH = "24.375rem";

type SearchParameters = Promise<ChooserQuery>;

/** The one value of a query parameter, or nothing: a repeated parameter names no plan. */
function single(query: ChooserQuery, name: string): string | undefined {
  const value = query[name];

  return typeof value === "string" ? value : undefined;
}

/** The notice of a page that has no sample to show, with the shared way back to the chooser (T2; S2.3, S3). */
function PlainShell({
  body,
  heading,
  signedIn,
  closeHref,
}: {
  body: string;
  heading: string;
  signedIn: boolean;
  closeHref: string;
}) {
  return (
    <CustomerWorkspaceShell
      back={signedIn}
      eyebrow={INVITATION_COPY.previewEyebrow}
      heading={heading}
      intro={body}
      nav={signedIn ? "account" : "public"}
    >
      <a className={quietButton} href={closeHref}>
        {INVITATION_COPY.closeAndReturn}
      </a>
    </CustomerWorkspaceShell>
  );
}

/**
 * `/crear/vista/[versionId]` (odd/tasks/start-without-account.md; S2; T9, T10b; T3, T4; S2, S3, S4, S5): the full
 * example invitation of one published version, opened from «Ver invitación completa» on any design or theme.
 *
 * The page shows the real, allow-listed renderer at phone width with the fixed sample content and the sample's
 * features, every section marked with the plan that includes it and, for a chosen plan, the sections it does not
 * include locked with «Disponible en <Plan>» and the action that switches to it (S5). It reads the whole query, so it
 * knows the plan it shows and both ways out:
 *
 * - «Cerrar y volver» returns to the chooser with exactly the same occasion, design, theme, plan, and step (S3) — for a
 *   signed-in visitor too, who gets no link to the account here;
 * - «Usar este tema» keeps the shown design and theme and advances to the plan step, never back to choosing (S4).
 *
 * The plan switcher above the invitation stays in the preview, so comparing what each plan includes never loses the
 * place. An id the catalog does not publish, a template id instead of a version id, and a snapshot the renderer refuses
 * all answer the same friendly notice with the same way back. The sample is never a dead end (T2; S2.3).
 */
export default async function TemplatePreviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ versionId: string }>;
  searchParams: SearchParameters;
}) {
  await connection();
  const [{ versionId }, query, requestHeaders] = await Promise.all([
    params,
    searchParams,
    headers(),
  ]);
  const origin = requestOrigin(requestHeaders);
  const signedIn = sessionCookieHeader(requestHeaders.get("cookie")) !== undefined;
  const closeHref = previewCloseHref(query);
  const catalog = await chooserCatalog();

  if (catalog === undefined) {
    return (
      <PlainShell
        body={INVITATION_COPY.unavailableBody}
        closeHref={INVITATION_PATHS.create}
        heading={INVITATION_COPY.previewUnavailableHeading}
        signedIn={signedIn}
      />
    );
  }

  const target =
    origin === undefined ? undefined : findPreviewTarget(catalog.templates, versionId, origin);
  const Renderer =
    target === undefined ? undefined : findRenderer(target.template.publishedVersion.componentKey);

  if (target === undefined || Renderer === undefined || origin === undefined) {
    return (
      <PlainShell
        body={INVITATION_COPY.previewNotFoundBody}
        closeHref={closeHref}
        heading={INVITATION_COPY.previewNotFoundHeading}
        signedIn={signedIn}
      />
    );
  }

  const packageCards = packageChoices(catalog.packages);
  const current = selectedPackage(packageCards, single(query, PACKAGE_PARAM));
  const options = planOptions(packageCards, current, (card) =>
    previewPlanHref(query, versionId, card.value),
  );
  const sampleBlock = sampleFeaturesFor(target.template.category.key, origin);
  const features =
    sampleBlock === undefined
      ? undefined
      : {
          ...sampleBlock.features,
          previewMarks: previewMarksFor(catalog.packages, current?.value, (packageId) =>
            previewPlanHref(query, versionId, packageId),
          ),
        };
  const hostOnly = hostOnlyFeatures(catalog.packages, current?.value);

  return (
    <main className="paper-wash relative isolate min-h-screen px-4 py-5 text-ink sm:px-8 sm:py-8">
      {signedIn ? null : (
        <div className="mx-auto mb-4 w-full max-w-6xl">
          <PublicSiteNav />
        </div>
      )}
      <div className="mx-auto flex w-full flex-col gap-4" style={{ maxWidth: PHONE_WIDTH }}>
        <header className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-panel bg-surface/95 px-4 py-2.5 ring-1 ring-gold/45 backdrop-blur">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-primary">
              {INVITATION_COPY.sampleNote}
            </p>
            <p className="truncate font-medium text-ink">{target.template.name}</p>
          </div>
          <a className={`${quietButton} min-h-11 shrink-0 px-4 text-xs`} href={closeHref}>
            {INVITATION_COPY.closeAndReturn}
          </a>
        </header>

        <h1 className="sr-only">{INVITATION_COPY.previewHeading(target.template.name)}</h1>

        {options.length === 0 ? null : <PlanSwitcher options={options} />}

        <p className="text-center text-sm leading-6 text-pretty text-muted">
          {INVITATION_COPY.previewIntro}
        </p>

        <div className="overflow-hidden rounded-panel ring-1 ring-gold/45">
          <Renderer
            configuration={target.sample.configuration}
            content={target.sample.content}
            {...(features === undefined ? {} : { features })}
          />
        </div>

        {hostOnly.length === 0 ? null : (
          <div className="rounded-panel bg-surface px-4 py-3 ring-1 ring-rose-100">
            <p className="mb-1.5 text-[0.6875rem] font-semibold uppercase tracking-[0.1em] text-muted">
              {INVITATION_COPY.includesFeatures(hostOnly.length)}
            </p>
            <ul className="flex flex-col gap-1 text-xs">
              {hostOnly.map((feature) => (
                <li className="flex items-start justify-between gap-2" key={feature.featureKey}>
                  <span className="min-w-0 text-pretty text-ink">{feature.label}</span>
                  <span
                    className={
                      feature.included ? "shrink-0 text-primary" : "shrink-0 text-right text-muted"
                    }
                  >
                    {feature.included
                      ? "✓"
                      : feature.planName === null
                        ? ""
                        : INVITATION_COPY.availableIn(feature.planName)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="sticky bottom-0 z-10 flex flex-col gap-2 rounded-panel bg-surface/95 px-4 py-3 ring-1 ring-gold/45 backdrop-blur">
          <p className="text-center text-xs leading-5 text-muted">
            {INVITATION_COPY.changePlanNote}
          </p>
          <a className={`${primaryButton} min-h-12`} href={previewAdvanceHref(query, versionId)}>
            {INVITATION_COPY.useTheme}
          </a>
        </div>
      </div>
    </main>
  );
}

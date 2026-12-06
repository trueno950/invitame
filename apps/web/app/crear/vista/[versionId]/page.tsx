import type { Metadata } from "next";
import { headers } from "next/headers";
import { connection } from "next/server";

import {
  planOptions,
  planFeatureLines,
  selectedPackage,
} from "../../../../lib/customer/chooser-view.ts";
import { INVITATION_COPY } from "../../../../lib/customer/copy.ts";
import { previewMarksFor } from "../../../../lib/customer/feature-plans.ts";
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

/**
 * The width the invitation takes on a wide screen (T6; V1): the renderer's own 30rem, so the example is a page and not a
 * narrow strip in the middle of a desktop. On a phone it keeps the phone's width.
 */
const SAMPLE_WIDTH = "max-w-[30rem]";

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
 * The plan switcher stays in the preview, so comparing what each plan includes never loses the place, and it is
 * answered by «Qué incluye <Plan>» in the same panel: a ✓ for every feature the plan grants and, for the ones a
 * costlier plan grants, its name in words (T6; V1). A phone stacks those parts around the invitation with the action
 * pinned to the bottom of the screen; from 1024 px they are one panel beside the invitation, which scrolls with the page
 * and is up to the renderer's own 30rem wide, so the example stops being a narrow column with a bar over its end.
 *
 * An id the catalog does not publish, a template id instead of a version id, and a snapshot the renderer refuses all
 * answer the same friendly notice with the same way back. The sample is never a dead end (T2; S2.3).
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
  const sampleBlock = sampleFeaturesFor(
    target.template.category.key,
    origin,
    target.template.publishedVersion.componentKey,
  );
  const features =
    sampleBlock === undefined
      ? undefined
      : {
          ...sampleBlock.features,
          previewMarks: previewMarksFor(catalog.packages, current?.value, (packageId) =>
            previewPlanHref(query, versionId, packageId),
          ),
        };
  const featureLines = planFeatureLines(catalog.packages, current?.value);

  /*
   * The four parts the two layouts share (T6; V1), built once so a phone and a wide screen never state two different
   * things: the sample's own bar, the plan switcher, what the plan includes, and the action that uses the theme. The
   * phone stacks them around the invitation and pins the action to the bottom of the screen; from 1024 px they form one
   * panel beside the invitation, which scrolls with the page, so no bar covers the end of the example.
   */
  const sampleBar = (
    <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-panel bg-surface/95 px-4 py-2.5 ring-1 ring-gold/45 backdrop-blur">
      {/* `w-0` so the truncating name never sets the grid's column width on a narrow phone. */}
      <div className="w-0 min-w-0 flex-1">
        <p className="text-xs font-medium uppercase tracking-[0.18em] text-primary">
          {INVITATION_COPY.sampleNote}
        </p>
        <p className="truncate font-medium text-ink">{target.template.name}</p>
      </div>
      <a className={`${quietButton} min-h-11 shrink-0 px-4 text-xs`} href={closeHref}>
        {INVITATION_COPY.closeAndReturn}
      </a>
    </header>
  );

  const switcher = options.length === 0 ? null : <PlanSwitcher options={options} />;

  const includes = (
    <div className="rounded-panel bg-surface px-4 py-3 ring-1 ring-rose-100">
      <h2 className="mb-1.5 text-[0.6875rem] font-semibold uppercase tracking-[0.1em] text-muted">
        {current === undefined
          ? INVITATION_COPY.packageLabel
          : INVITATION_COPY.includesPlan(current.name)}
      </h2>
      <ul className="flex flex-col gap-1 text-xs">
        {featureLines.map((line) => (
          <li className="flex items-start justify-between gap-2" key={line.featureKey}>
            <span className="min-w-0 text-pretty text-ink">{line.label}</span>
            {line.included ? (
              <span className="shrink-0 font-semibold text-primary">
                <span aria-hidden="true">✓</span>
                <span className="sr-only">{INVITATION_COPY.includedFeature}</span>
              </span>
            ) : line.planName === null ? null : (
              <span className="shrink-0 text-right text-muted">
                {INVITATION_COPY.availableIn(line.planName)}
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );

  const advance = (
    <div className="flex flex-col gap-2 rounded-panel bg-surface/95 px-4 py-3 ring-1 ring-gold/45 backdrop-blur">
      <p className="text-center text-xs leading-5 text-muted">{INVITATION_COPY.changePlanNote}</p>
      <a className={`${primaryButton} min-h-12`} href={previewAdvanceHref(query, versionId)}>
        {INVITATION_COPY.useTheme}
      </a>
    </div>
  );

  const invitation = (
    <div className="flex flex-col gap-4">
      <h1 className="sr-only">{INVITATION_COPY.previewHeading(target.template.name)}</h1>
      <p className="text-center text-sm leading-6 text-pretty text-muted">
        {INVITATION_COPY.previewIntro}
      </p>
      <div
        className={`mx-auto w-full overflow-hidden rounded-panel ring-1 ring-gold/45 ${SAMPLE_WIDTH}`}
      >
        <Renderer
          configuration={target.sample.configuration}
          content={target.sample.content}
          {...(features === undefined ? {} : { features })}
        />
      </div>
    </div>
  );

  return (
    <main className="paper-wash relative isolate min-h-screen px-4 pt-5 pb-10 text-ink sm:px-8 sm:pt-8 lg:pb-8">
      {signedIn ? null : (
        <div className="mx-auto mb-4 w-full max-w-6xl">
          <PublicSiteNav />
        </div>
      )}
      <div className="mx-auto grid w-full max-w-6xl grid-cols-[minmax(0,1fr)] gap-4 lg:max-w-[56rem] lg:grid-cols-[24rem_minmax(0,1fr)] lg:items-start lg:gap-8">
        <aside className="hidden lg:sticky lg:top-6 lg:col-start-1 lg:row-start-1 lg:flex lg:flex-col lg:gap-3">
          {sampleBar}
          {switcher}
          {includes}
          {advance}
        </aside>

        <div className="flex flex-col gap-4 lg:hidden">
          {sampleBar}
          {switcher}
        </div>

        <div className="lg:col-start-2 lg:row-start-1">{invitation}</div>

        <div className="flex flex-col gap-3 lg:hidden">{includes}</div>
      </div>

      {/*
        The phone's action (S7): pinned to the bottom of the screen while the example scrolls, and in its own place at
        the end, so it never sits over the last section once the visitor reaches it.
      */}
      <div className="sticky bottom-0 z-10 mx-auto mt-4 w-full max-w-6xl pb-2 lg:hidden">
        {advance}
      </div>
    </main>
  );
}

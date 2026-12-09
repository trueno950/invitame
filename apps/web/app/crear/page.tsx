import type { Metadata } from "next";
import { headers } from "next/headers";
import { after, connection } from "next/server";
import type { ReactNode } from "react";

import {
  chooserSections,
  planComparison,
  planOptions,
  previewChoice,
  summaryValues,
} from "../../lib/customer/chooser-view.ts";
import { INVITATION_COPY } from "../../lib/customer/copy.ts";
import { hostOnlyFeatures, previewMarksFor } from "../../lib/customer/feature-plans.ts";
import {
  INVITATION_PATHS,
  invitationPageNotices,
  packageChoices,
} from "../../lib/customer/invitations.ts";
import { sampleFeaturesFor } from "../../lib/renderers/sample-features.ts";
import { TEMPLATE_FIELD_NAME, templateChoiceCards } from "../../lib/customer/template-preview.ts";
import {
  chooserOccasions,
  chosenFacts,
  type ChooserStep,
  continueHref,
  DESIGN_PARAM,
  draftChoice,
  OCCASION_PARAM,
  planHref,
  resolveChooserStep,
  stepHref,
} from "../../lib/customer/template-steps.ts";
import { sessionCookieHeader } from "../../lib/server/api-client.ts";
import { requestOrigin } from "../../lib/server/request-origin.ts";
import { isPrefetchRequest, recordSiteActivity } from "../../lib/server/site-activity-api.ts";
import { CustomerPageFrame } from "../_components/customer-shell.tsx";
import { pageActionButton } from "../_components/customer-workspace-shell.tsx";
import { errorNote, primaryButton, quietButton } from "../_components/ui.ts";
import {
  ChooserPhoneBar,
  ChooserSummaryBar,
} from "../cuenta/invitaciones/_components/chooser-stepper.tsx";
import { Notices } from "../cuenta/invitaciones/_components/notices.tsx";
import { ChoiceSample } from "../cuenta/invitaciones/_components/template-choice-card.tsx";
import { createInvitationAction } from "../cuenta/invitaciones/actions.ts";
import { ChooserHeader } from "./_components/chooser-header.tsx";
import { ChooserPreview } from "./_components/chooser-preview.tsx";
import {
  DesignPanel,
  OccasionPanel,
  PlanPanel,
  StepSection,
  ThemePanel,
} from "./_components/chooser-sections.tsx";
import {
  ChoiceRows,
  ComparePlans,
  HostOnlyFeatures,
  PlanFacts,
} from "./_components/chooser-summary.tsx";
import { SaveChoiceDialog } from "./_components/save-choice-dialog.tsx";
import { chooserCatalog } from "./_lib/catalog.ts";

export const metadata: Metadata = {
  title: INVITATION_COPY.createPageTitle,
};

type SearchParameters = Promise<Record<string, string | string[] | undefined>>;

/** The id of the page's one create form, so both «Crear mi invitación» buttons submit it. */
const CREATE_FORM_ID = "chooser-create";

/**
 * The height of the columns on a wide screen (T6; D1): the viewport minus the compact header above the workspace — the
 * page's own top padding, the navigation bar, the header row and the gap under it. Each column then fills the screen and
 * scrolls inside itself, so the example invitation starts as high as the layout allows and never runs past the fold.
 * The subtracted length is the measured offset of the workspace (169 px of header and 11 px of air under it).
 */
const WORKSPACE_HEIGHT = "lg:h-[calc(100dvh-11.25rem)]";

/** The same height from `xl` up, where the summary returns to its own column on the right (D5). */
const SUMMARY_COLUMN_HEIGHT = "xl:h-[calc(100dvh-11.25rem)]";

/**
 * `/crear` (odd/tasks/start-without-account.md; S2, S6; M4 T5, T8; T9, T10b; T3, T4; S1, S3, S4, S6, S7, S8): the
 * public «Paso a paso» chooser, one workspace on a wide screen and a guided walkthrough on a phone.
 *
 * The choice lives in the address (`paso`, `ocasion`, `diseno`, `tema`, `paquete`) and is resolved against the catalog
 * on every request, so the whole flow still ships no client script beyond the save dialog a visitor without a session
 * needs. One markup serves both layouts: the four steps are rendered once, the desktop workspace shows them as an
 * accordion whose open section is the current step beside the example invitation and the summary, and the phone flow
 * hides every closed section so each screen holds one decision — with «Atrás» naming the previous step, «Paso N de 4»,
 * a summary of the choices, and a fixed bottom action (S6, S7).
 *
 * The center column renders the full example invitation of the chosen design and theme — the real renderer, with the
 * sample's features and the plan marks of the chosen plan — above the plan switcher, so the visitor sees what each plan
 * includes while changing it (S5, S6). Its «Abrir a pantalla completa» opens the same example as a page of its own, and
 * closing that page returns here with the same query and the same step (S3).
 *
 * The header above it is the chooser's own, smaller than the shared page header (T6; D1, M1): on a wide screen the badge,
 * the title and one short line, and a workspace that fills the viewport with each column scrolling inside itself; on a
 * phone the full introduction only on the first step, since the other steps must show their one decision without
 * scrolling.
 *
 * Every served `/crear` also counts one `CHOOSER_VIEW` (T8; S8): the write is scheduled after this response (`after`),
 * so the page never waits for it and renders the same whether the counter is healthy or not. The router's own prefetch of
 * a `<Link>` to `/crear` is not a visit and is not counted, and the page calls what it counts «aperturas», never people.
 *
 * The catalog comes from the anonymous public read for everyone, so a signed-in customer and a visitor without a
 * session see exactly the same designs and packages. A visitor with a session keeps the account header, the
 * «← Mis invitaciones» pill, and the create form it posts; a visitor without one sees the public header, and the same
 * actions, whose «Crear mi invitación» opens the save dialog that signs the visitor in and then posts that form (S8).
 */
export default async function ChooserPage({ searchParams }: { searchParams: SearchParameters }) {
  await connection();
  const [parameters, requestHeaders] = await Promise.all([searchParams, headers()]);
  // Counted after the response, and never for a prefetch the visitor may not follow (T8; S8).
  if (!isPrefetchRequest(requestHeaders)) {
    after(() => recordSiteActivity("CHOOSER_VIEW"));
  }
  const notices = invitationPageNotices(parameters);
  const origin = requestOrigin(requestHeaders);
  // The cookie only decides which header and which create action this page renders. The API still authorizes the
  // create itself, so a stale cookie can never create anything the API would refuse.
  const signedIn = sessionCookieHeader(requestHeaders.get("cookie")) !== undefined;
  const catalog = await chooserCatalog();
  const available = catalog !== undefined;
  // A page with no trustworthy origin still offers every template; only the miniatures and the example invitation need
  // one, so they are dropped instead of the choice (`samples.ts` builds the sample photo from the origin).
  const cards = catalog === undefined ? [] : templateChoiceCards(catalog.templates, origin ?? "");
  const packageCards = catalog === undefined ? [] : packageChoices(catalog.packages);
  const occasions = chooserOccasions(cards);
  const state = resolveChooserStep(occasions, packageCards, parameters);
  const sections = chooserSections(state);
  const preview = previewChoice(state);
  const draft = draftChoice(state);
  const design = state.design;
  const designs = state.occasion?.designs ?? [];

  // The example invitation: the fixed sample of the occasion, with the mark of the plan each of its sections needs and
  // the chosen plan's own lock on the sections it does not include (S5). The unlock action keeps the visitor on this
  // step with that plan chosen, so the section opens in place.
  const sampleBlock =
    preview === undefined || state.occasion === undefined || origin === undefined
      ? undefined
      : sampleFeaturesFor(state.occasion.key, origin, design?.componentKey);
  const features =
    sampleBlock === undefined || catalog === undefined
      ? undefined
      : {
          ...sampleBlock.features,
          previewMarks: previewMarksFor(catalog.packages, state.package?.value, (packageId) => {
            const card = packageCards.find((candidate) => candidate.value === packageId);
            return card === undefined ? stepHref(state, 4) : planHref(state, card);
          }),
        };

  const options = planOptions(packageCards, state.package, (card) => planHref(state, card));
  const comparison = planComparison(packageCards);
  const hostOnly =
    catalog === undefined ? [] : hostOnlyFeatures(catalog.packages, state.package?.value);

  // A visitor without a session creates through the save dialog, which signs them in and then submits this same form;
  // a signed-in customer's buttons submit it directly. Both buttons live outside the form and name it (S8).
  const signedOutAction =
    signedIn || design === undefined || preview === undefined ? undefined : (
      <SaveChoiceDialog
        facts={chosenFacts(state)}
        formId={CREATE_FORM_ID}
        sample={
          <ChoiceSample componentKey={preview.design.componentKey} sample={preview.style.sample} />
        }
        triggerClass={pageActionButton}
      />
    );
  const createAction: ReactNode =
    draft === undefined
      ? null
      : (signedOutAction ?? (
          <button className={`${primaryButton} min-h-12`} form={CREATE_FORM_ID} type="submit">
            {INVITATION_COPY.createSubmit}
          </button>
        ));
  // The summary always ends in one forward action: creating once there is a version and a plan, and the next step
  // before that, so the column never leaves the visitor without a way on.
  const forward = continueHref(state);
  const summaryAction: ReactNode =
    createAction ??
    (forward === undefined ? null : (
      <a className={`${primaryButton} min-h-12`} href={forward}>
        {INVITATION_COPY.continueStep}
      </a>
    ));

  const panels: Readonly<Record<ChooserStep, ReactNode>> = {
    1: <OccasionPanel occasions={occasions} state={state} />,
    2: <DesignPanel designs={designs} state={state} />,
    3: <ThemePanel design={design} state={state} style={state.style} />,
    4: <PlanPanel packages={packageCards} state={state} />,
  };

  /** The phone's summary line (M2): the values chosen so far, never the step count the bar above already states. */
  const chosenSummary = summaryValues(state).join(" · ");

  return (
    <CustomerPageFrame className="pb-28 lg:pb-3" nav={signedIn ? "account" : "public"}>
      <div className="mx-auto flex w-full max-w-[100rem] flex-col gap-3 pt-4 lg:pt-3">
        <ChooserHeader available={available} back={signedIn} step={state.step} />
        <Notices error={notices.error} notice={notices.notice} />

        {available ? (
          <>
            <ChooserPhoneBar state={state} />

            <details className="rounded-panel bg-surface px-3 py-2 ring-[1.5px] ring-rose-100 lg:hidden">
              <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 text-sm font-semibold text-ink">
                {INVITATION_COPY.selectionTitle}
                {chosenSummary === "" ? null : (
                  <span className="min-w-0 truncate text-xs font-normal text-muted">
                    {chosenSummary}
                  </span>
                )}
              </summary>
              <ChoiceRows sections={sections} />
            </details>

            <div className="grid gap-3 lg:grid-cols-[minmax(0,19rem)_minmax(0,1fr)] lg:items-start xl:grid-cols-[20rem_minmax(0,1fr)_19rem]">
              {/*
                The four steps, rendered once: the desktop accordion opens the current one and states the value of every
                closed one with its «Cambiar», and the phone shows only the open section. The steps that live inside the
                plan step are the phone's last screen (S7).
              */}
              <div
                className={`divide-y divide-rose-100 overflow-hidden rounded-panel bg-surface ring-[1.5px] ring-rose-100 lg:overflow-y-auto ${WORKSPACE_HEIGHT}`}
              >
                {sections.map((section) => (
                  <StepSection key={section.step} view={section}>
                    {panels[section.step]}
                    {section.step === 4 ? (
                      <div className="flex flex-col gap-3 rounded-field bg-rose-50/70 p-3 lg:hidden">
                        <h3 className="font-display text-base font-semibold text-ink">
                          {INVITATION_COPY.yourInvitation}
                        </h3>
                        <ChoiceRows sections={sections} />
                        {state.package === undefined ? null : <PlanFacts plan={state.package} />}
                        {hostOnly.length === 0 ? null : <HostOnlyFeatures features={hostOnly} />}
                        <p className="text-xs leading-5 text-pretty text-muted">
                          {INVITATION_COPY.changePlanNote}
                        </p>
                      </div>
                    ) : null}
                  </StepSection>
                ))}
              </div>

              <div className={`hidden min-h-0 flex-col lg:flex ${WORKSPACE_HEIGHT}`}>
                <ChooserPreview
                  features={features}
                  options={options}
                  preview={preview}
                  state={state}
                />
              </div>

              <aside
                className={`hidden flex-col gap-3 rounded-panel bg-surface p-3.5 ring-[1.5px] ring-rose-100 lg:col-span-2 lg:flex xl:col-span-1 xl:overflow-y-auto ${SUMMARY_COLUMN_HEIGHT}`}
              >
                <h2 className="font-display text-lg font-semibold text-ink">
                  {INVITATION_COPY.summaryTitle}
                </h2>
                <ChoiceRows sections={sections} />
                {state.package === undefined ? null : <PlanFacts plan={state.package} />}
                {hostOnly.length === 0 ? null : <HostOnlyFeatures features={hostOnly} />}
                <p className="text-xs leading-5 text-pretty text-muted">
                  {INVITATION_COPY.changePlanNote}
                </p>
                {packageCards.length === 0 ? null : <ComparePlans comparison={comparison} />}
                {summaryAction}
              </aside>
            </div>
          </>
        ) : null}

        {available && cards.length === 0 ? (
          <p className="leading-7 text-pretty text-muted">{INVITATION_COPY.noTemplates}</p>
        ) : null}

        {available && cards.length > 0 && packageCards.length === 0 ? (
          <p className="leading-7 text-pretty text-muted">{INVITATION_COPY.noPackages}</p>
        ) : null}

        {available ? null : (
          <div className="flex flex-col items-start gap-4">
            <p className={errorNote}>{INVITATION_COPY.unavailableBody}</p>
            <a className={quietButton} href={INVITATION_PATHS.create}>
              {INVITATION_COPY.retry}
            </a>
          </div>
        )}

        {/*
          The one create form of the page (S8): both «Crear mi invitación» buttons submit it by id, and the API still
          validates the version and the package. The occasion and the design travel with it so a refused create returns
          to the plan step with the selection kept; the theme and the package are the two values above.
        */}
        {draft === undefined || design === undefined ? null : (
          <form action={createInvitationAction} id={CREATE_FORM_ID}>
            <input name={TEMPLATE_FIELD_NAME} type="hidden" value={draft.templateVersionId} />
            <input name="packageId" type="hidden" value={draft.packageId} />
            <input name={OCCASION_PARAM} type="hidden" value={state.occasion?.key ?? ""} />
            <input name={DESIGN_PARAM} type="hidden" value={design.componentKey} />
          </form>
        )}
      </div>

      {available && cards.length > 0 ? (
        <ChooserSummaryBar
          canCreate={draft !== undefined}
          formId={CREATE_FORM_ID}
          signedOutAction={signedOutAction}
          state={state}
        />
      ) : null}
    </CustomerPageFrame>
  );
}

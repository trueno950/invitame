import type { Metadata } from "next";
import { headers } from "next/headers";
import { connection } from "next/server";
import type { ReactElement } from "react";

import { INVITATION_COPY } from "../../lib/customer/copy.ts";
import {
  INVITATION_PATHS,
  invitationPageNotices,
  packageChoices,
} from "../../lib/customer/invitations.ts";
import {
  previewPath,
  TEMPLATE_FIELD_NAME,
  templateChoiceCards,
} from "../../lib/customer/template-preview.ts";
import {
  chooserOccasions,
  chosenFacts,
  DESIGN_PARAM,
  draftChoice,
  OCCASION_PARAM,
  resolveChooserStep,
  stepHref,
} from "../../lib/customer/template-steps.ts";
import { sessionCookieHeader } from "../../lib/server/api-client.ts";
import { requestOrigin } from "../../lib/server/request-origin.ts";
import {
  CustomerWorkspaceShell,
  pageActionButton,
} from "../_components/customer-workspace-shell.tsx";
import { errorNote, quietButton, textButton } from "../_components/ui.ts";
import {
  ChooserStepper,
  ChooserSummaryBar,
} from "../cuenta/invitaciones/_components/chooser-stepper.tsx";
import { Notices } from "../cuenta/invitaciones/_components/notices.tsx";
import { OptionCard } from "../cuenta/invitaciones/_components/option-card.tsx";
import {
  ChoiceSample,
  DesignCard,
  OccasionCard,
  SampleStage,
  ThemeTile,
} from "../cuenta/invitaciones/_components/template-choice-card.tsx";
import { createInvitationAction } from "../cuenta/invitaciones/actions.ts";
import { SaveChoiceDialog } from "./_components/save-choice-dialog.tsx";
import { chooserCatalog } from "./_lib/catalog.ts";

export const metadata: Metadata = {
  title: INVITATION_COPY.createPageTitle,
};

type SearchParameters = Promise<Record<string, string | string[] | undefined>>;

/** The id the footer bar's «Crear mi invitación» button submits, so the create form stays one field set. */
const CREATE_FORM_ID = "chooser-create";

/** The query flag that reopens the occasion picker after an occasion is already chosen. */
const PICK_OCCASION_PARAM = "ocasiones";

/** The heading of one step: the title only, because the stepper already carries the step number. */
function StepHeading({ id, title }: { id: string; title: string }): ReactElement {
  return (
    <h2 className="font-display text-[1.375rem] font-semibold text-ink" id={id}>
      {title}
    </h2>
  );
}

/**
 * The signed-out «Crear mi invitación» action (odd/tasks/start-without-account.md; S2). It is the placeholder hook point
 * for T3: the same button, rendered in the same place of the summary bar, but it never posts the create action, because
 * a draft needs an owner. T3 replaces this function with the save dialog (S4); until then it sends the visitor to
 * `/ingresar` instead of failing silently.
 */

/**
 * `/crear` (odd/tasks/start-without-account.md; S2, S6; M4 T5, T8; T9, T10b; S8, S9, S10, S11): the public
 * «Paso a paso» chooser. A visitor picks the occasion, the design, the theme, then the package, each one a server URL
 * addressed by its own query (`paso`, `ocasion`, `diseno`, `tema`, `paquete`) and resolved against the catalog, so the
 * whole flow ships no client script. Step 1 shows the occasion's designs in a row with a live miniature of the real
 * renderer; step 2 shows the chosen design in each of its themes beside the large sample of the chosen one; step 3
 * shows the packages and the create form, which still posts the published version id. «Ver completa» opens that sample
 * at phone width. The API is the authority on whether a package fits the pinned version. Creating and editing the
 * draft is free (S6).
 *
 * The catalog comes from the anonymous public read for everyone, so a signed-in customer and a visitor without a
 * session see exactly the same designs and packages. A visitor with a section keeps the account header, the
 * «← Mis invitaciones» pill, and the create form it posts; a visitor without one sees the public header, and the same
 * summary bar with a placeholder action T3 replaces with the save dialog. The old account address redirects here.
 */
export default async function ChooserPage({ searchParams }: { searchParams: SearchParameters }) {
  await connection();
  const [parameters, requestHeaders] = await Promise.all([searchParams, headers()]);
  const notices = invitationPageNotices(parameters);
  const origin = requestOrigin(requestHeaders);
  // The cookie only decides which header and which create action this page renders. The API still authorizes the
  // create itself, so a stale cookie can never create anything the API would refuse.
  const signedIn = sessionCookieHeader(requestHeaders.get("cookie")) !== undefined;
  const catalog = await chooserCatalog();
  const available = catalog !== undefined;
  // A page with no trustworthy origin still offers every template; only the miniatures need one, so they
  // are dropped instead of the choice (`samples.ts` builds the sample photo from the origin).
  const cards = catalog === undefined ? [] : templateChoiceCards(catalog.templates, origin ?? "");
  const packageCards = catalog === undefined ? [] : packageChoices(catalog.packages);
  const occasions = chooserOccasions(cards);
  const state = resolveChooserStep(occasions, packageCards, parameters);
  const pickingOccasion =
    parameters[PICK_OCCASION_PARAM] === "1" || parameters[OCCASION_PARAM] === undefined;
  const hasChosenOccasion = parameters[OCCASION_PARAM] !== undefined;
  const draft = draftChoice(state);
  const designs = state.occasion?.designs ?? [];
  const design = state.design;
  const style = state.style;

  return (
    <CustomerWorkspaceShell
      back={signedIn}
      eyebrow={INVITATION_COPY.createEyebrow}
      heading={available ? INVITATION_COPY.createHeading : INVITATION_COPY.unavailableHeading}
      intro={available ? INVITATION_COPY.createIntro : INVITATION_COPY.unavailableBody}
      nav={signedIn ? "account" : "public"}
    >
      <div className="flex flex-col gap-5 pb-24">
        <Notices error={notices.error} notice={notices.notice} />

        {available ? (
          <>
            <div className="flex flex-col gap-4">
              <ChooserStepper state={state} />
              {pickingOccasion ? (
                <section aria-labelledby="ocasion" className="flex flex-col gap-3">
                  <h2 className="font-display text-[1.375rem] font-semibold text-ink" id="ocasion">
                    {INVITATION_COPY.occasionLabel}
                  </h2>
                  <ul
                    aria-label={INVITATION_COPY.occasionLabel}
                    className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5"
                  >
                    {occasions.map((occasion) => (
                      <li key={occasion.key}>
                        <OccasionCard
                          href={stepHref({ occasion }, 1)}
                          occasion={occasion}
                          selected={hasChosenOccasion && occasion.key === state.occasion?.key}
                        />
                      </li>
                    ))}
                  </ul>
                </section>
              ) : (
                <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
                  <span>{INVITATION_COPY.occasionLabel}:</span>
                  <span className="font-semibold text-ink">{state.occasion?.name ?? ""}</span>
                  <a
                    className={textButton}
                    href={`${stepHref({ occasion: state.occasion }, 1)}&${PICK_OCCASION_PARAM}=1`}
                  >
                    {INVITATION_COPY.changeOccasion}
                  </a>
                </p>
              )}
            </div>

            {!pickingOccasion && state.step === 1 ? (
              <section aria-labelledby="paso-diseno" className="flex flex-col gap-3">
                <StepHeading id="paso-diseno" title={INVITATION_COPY.stepDesignHeading} />
                <p className="text-sm leading-6 text-pretty text-muted">
                  {state.design === undefined
                    ? INVITATION_COPY.designStepHint
                    : INVITATION_COPY.chosenNote(state.design.title)}
                </p>
                <ul
                  aria-label={INVITATION_COPY.templateLabel}
                  className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-4 sm:overflow-visible sm:px-0 lg:grid-cols-4"
                >
                  {designs.map((design) => (
                    <li
                      className="w-[78%] shrink-0 snap-center sm:w-auto sm:shrink"
                      key={design.componentKey}
                    >
                      <DesignCard
                        design={design}
                        href={stepHref(
                          { occasion: state.occasion, design, package: state.package },
                          2,
                        )}
                        selected={design.componentKey === state.design?.componentKey}
                      />
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {!pickingOccasion && state.step === 2 && design !== undefined && style !== undefined ? (
              <section aria-labelledby="paso-tema" className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <StepHeading id="paso-tema" title={INVITATION_COPY.stepThemeHeading} />
                  <a className={textButton} href={previewPath(style.versionId)}>
                    {INVITATION_COPY.viewFull}
                  </a>
                </div>
                <p className="text-sm leading-6 text-pretty text-muted">
                  {design.styles.length === 1
                    ? INVITATION_COPY.singleStyleNote
                    : INVITATION_COPY.chosenNote(style.label)}
                </p>
                <div className="grid gap-4 lg:grid-cols-2">
                  <SampleStage componentKey={design.componentKey} sample={style.sample} />
                  <div className="flex flex-col gap-2">
                    <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.1em] text-muted">
                      {INVITATION_COPY.themeLabel}
                    </p>
                    <ul
                      aria-label={INVITATION_COPY.themeLabel}
                      className="grid grid-cols-4 gap-2 sm:gap-3"
                    >
                      {design.styles.map((option) => (
                        <li key={option.versionId}>
                          <ThemeTile
                            componentKey={design.componentKey}
                            href={stepHref(
                              {
                                occasion: state.occasion,
                                design,
                                style: option,
                                package: state.package,
                              },
                              2,
                            )}
                            selected={option.versionId === style.versionId}
                            style={option}
                          />
                        </li>
                      ))}
                    </ul>
                    <p className="text-xs leading-5 text-pretty text-muted">
                      {INVITATION_COPY.themeNote}
                    </p>
                  </div>
                </div>
              </section>
            ) : null}

            {!pickingOccasion && state.step === 3 && design !== undefined && style !== undefined ? (
              <section aria-labelledby="paso-paquete" className="flex flex-col gap-3">
                <StepHeading id="paso-paquete" title={INVITATION_COPY.stepPackageHeading} />
                <p className="text-sm leading-6 text-pretty text-muted">
                  {INVITATION_COPY.packageNote}
                </p>
                <ul
                  aria-label={INVITATION_COPY.packageLabel}
                  className="grid items-stretch gap-3 pt-3 sm:grid-cols-3"
                >
                  {packageCards.map((card) => (
                    <li className={card.featured ? "lg:-mt-2" : ""} key={card.value}>
                      <OptionCard
                        description={card.description}
                        features={card.features}
                        featured={card.featured}
                        href={stepHref(
                          {
                            occasion: state.occasion,
                            design,
                            style,
                            package: card,
                          },
                          3,
                        )}
                        meta={card.meta}
                        selected={card.value === state.package?.value}
                        title={card.name}
                        value={card.value}
                      />
                    </li>
                  ))}
                </ul>
                {/*
                  Both paths post this same form (S2, S4): a signed-in customer's «Crear mi invitación» submits it at
                  once, and a visitor's save dialog submits it once the email code has signed them in.
                */}
                {draft === undefined || design === undefined ? null : (
                  <form
                    action={createInvitationAction}
                    className="flex justify-end"
                    id={CREATE_FORM_ID}
                  >
                    <input
                      name={TEMPLATE_FIELD_NAME}
                      type="hidden"
                      value={draft.templateVersionId}
                    />
                    <input name="packageId" type="hidden" value={draft.packageId} />
                    {/*
                      The occasion and the design come back with the form so a refused create returns to this
                      step with the selection kept (S12). The server rebuilds the URL from them, adding the
                      theme and the package from the two values above, and the page resolves every value
                      against the catalog again before it renders anything.
                    */}
                    {state.occasion === undefined ? null : (
                      <input name={OCCASION_PARAM} type="hidden" value={state.occasion.key} />
                    )}
                    <input name={DESIGN_PARAM} type="hidden" value={design.componentKey} />
                  </form>
                )}
              </section>
            ) : null}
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
      </div>

      {available && cards.length > 0 ? (
        <ChooserSummaryBar
          canCreate={draft !== undefined}
          formId={CREATE_FORM_ID}
          signedOutAction={
            signedIn || design === undefined ? undefined : (
              <SaveChoiceDialog
                facts={chosenFacts(state)}
                formId={CREATE_FORM_ID}
                sample={<ChoiceSample componentKey={design.componentKey} sample={style?.sample} />}
                triggerClass={pageActionButton}
              />
            )
          }
          state={state}
        />
      ) : null}
    </CustomerWorkspaceShell>
  );
}

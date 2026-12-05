import type { ReactElement, ReactNode } from "react";

import { INVITATION_COPY } from "../../../../lib/customer/copy.ts";
import { previousStepName } from "../../../../lib/customer/chooser-view.ts";
import {
  backHref,
  CHOOSER_STEPS,
  type ChooserState,
  type ChooserStep,
  continueHref,
  selectionSummary,
  stepHref,
} from "../../../../lib/customer/template-steps.ts";
import { pageActionButton } from "../../../_components/customer-workspace-shell.tsx";
import { textButton } from "../../../_components/ui.ts";

/*
 * The progress and the two bars of the chooser (T10b; S10; T4; S6, S7), following `design/chooser-flow/`. The desktop
 * workspace states the four steps in its accordion, so the stepper belongs to the phone flow: it says how far the
 * visitor is, and the steps already done are plain links to their own server URL with the whole selection kept, so
 * going back never loses a choice. The fixed bar under the step carries the way back and the primary action; on the
 * plan step that action submits the create form.
 *
 * Nothing here needs client script: every control is a link or a submit button of the page's one form.
 */

/** The Spanish name of each step, in the order the stepper shows them (T3; S1, S7). */
const STEP_NAMES: Readonly<Record<ChooserStep, string>> = {
  1: INVITATION_COPY.stepOccasion,
  2: INVITATION_COPY.stepDesign,
  3: INVITATION_COPY.stepTheme,
  4: INVITATION_COPY.stepPlan,
};

/** The numbered circle of one step: filled when done, outlined when current, pale when still ahead. */
function stepNumberClass(step: ChooserStep, state: ChooserState): string {
  if (step < state.step) {
    return "bg-primary text-on-primary";
  }
  if (step === state.step) {
    return "bg-surface text-primary ring-2 ring-primary";
  }
  return "bg-rose-50 text-muted ring-[1.5px] ring-field-border";
}

function stepLabelClass(step: ChooserStep, state: ChooserState): string {
  if (step < state.step) {
    return "text-ink";
  }
  return step === state.step ? "font-semibold text-primary" : "text-muted";
}

function StepFace({ state, step }: { state: ChooserState; step: ChooserStep }): ReactElement {
  const done = step < state.step;

  return (
    <>
      <span
        aria-hidden="true"
        className={`grid size-5 shrink-0 place-items-center rounded-full text-[0.6875rem] font-semibold ${stepNumberClass(step, state)}`}
      >
        {done ? "✓" : step}
      </span>
      <span className={stepLabelClass(step, state)}>{STEP_NAMES[step]}</span>
      {done ? <span className="sr-only"> ({INVITATION_COPY.stepDone})</span> : null}
      {step === state.step ? (
        <span className="sr-only"> ({INVITATION_COPY.stepCurrent})</span>
      ) : null}
    </>
  );
}

/**
 * Where the flow is: one item per step, the done ones as links back to their own URL, the current one marked
 * `aria-current="step"`, and the ones ahead as plain text (S7). The bar it belongs to draws the card, so the steps sit in
 * its own surface: the page's flowers run behind this corner, and a row of pale text over them was unreadable (T6).
 */
export function ChooserStepper({ state }: { state: ChooserState }): ReactElement {
  return (
    <ol
      aria-label={INVITATION_COPY.stepsLabel}
      className="flex flex-wrap items-center gap-x-1.5 gap-y-2"
    >
      {CHOOSER_STEPS.map((step) => (
        <li
          aria-current={step === state.step ? "step" : undefined}
          className="flex items-center gap-1.5 text-xs font-medium"
          key={step}
        >
          {step === CHOOSER_STEPS[0] ? null : (
            <span aria-hidden="true" className="mx-1 h-0.5 w-3.5 rounded-full bg-rose-100" />
          )}
          {step < state.step ? (
            <a
              className="flex items-center gap-1.5 rounded-sm hover:underline hover:decoration-rose hover:decoration-2 hover:underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-primary"
              href={stepHref(state, step)}
            >
              <StepFace state={state} step={step} />
            </a>
          ) : (
            <StepFace state={state} step={step} />
          )}
        </li>
      ))}
    </ol>
  );
}

/**
 * The top bar of the phone flow (S7): the way back naming the step it returns to («Atrás: Diseño»), how far the
 * visitor is («Paso 2 de 4»), and the same four steps as the stepper. It is hidden from `lg` up, where the accordion
 * carries the same information.
 */
export function ChooserPhoneBar({ state }: { state: ChooserState }): ReactElement {
  const back = backHref(state);
  const previous = previousStepName(state.step);

  return (
    <div className="flex flex-col gap-2 rounded-field bg-surface px-3 py-2 ring-[1.5px] ring-rose-100 lg:hidden">
      <div className="flex items-center justify-between gap-3">
        {back === undefined || previous === undefined ? (
          <span aria-hidden="true" />
        ) : (
          <a
            className={`${textButton} inline-flex min-h-11 items-center gap-1.5 px-1 no-underline`}
            href={back}
          >
            <span aria-hidden="true">←</span>
            {INVITATION_COPY.backToStep(previous)}
          </a>
        )}
        <p className="text-xs font-semibold uppercase tracking-[0.1em] text-muted">
          {INVITATION_COPY.stepOf(state.step)}
        </p>
      </div>
      <ChooserStepper state={state} />
    </div>
  );
}

/**
 * The fixed action bar of the phone flow (S7): the way back, the step, and the primary action — «Continuar» on a step
 * with a next one, and the create form's own submit on the plan step. Both paths post the one form: a signed-in
 * customer's button submits it at once, and a visitor's save dialog submits it once the email code signs them in
 * (odd/tasks/start-without-account.md; S2, S4).
 *
 * It is hidden from `lg` up, where the summary column carries «Crear mi invitación».
 */
export function ChooserSummaryBar({
  canCreate,
  formId,
  signedOutAction,
  state,
}: {
  /** Whether the create form exists: a plan step without packages has nothing to submit. */
  canCreate: boolean;
  formId: string;
  /**
   * What the signed-out «Crear mi invitación» does instead of submitting the create form. When it is set, it is the
   * plan step's action, and it must own its click; when it is not, the bar renders the form's submit button.
   */
  signedOutAction?: ReactNode;
  state: ChooserState;
}): ReactElement {
  const back = backHref(state);
  const forward = continueHref(state);
  const previous = previousStepName(state.step);
  let action: ReactNode = null;

  if (state.step === 4) {
    action = !canCreate
      ? null
      : (signedOutAction ?? (
          <button
            className={`${pageActionButton} min-h-12 shrink-0 px-6`}
            form={formId}
            type="submit"
          >
            {INVITATION_COPY.createSubmit}
          </button>
        ));
  } else if (forward !== undefined) {
    action = (
      <a className={`${pageActionButton} min-h-12 shrink-0 px-6`} href={forward}>
        {INVITATION_COPY.continueStep}
      </a>
    );
  }

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-10 px-3 pb-3 lg:hidden">
      <div className="pointer-events-auto mx-auto flex max-w-6xl items-center gap-3 rounded-[1.375rem] bg-surface/95 p-2 pl-4 shadow-soft ring-[1.5px] ring-gold/70 backdrop-blur">
        {back === undefined || previous === undefined ? (
          <span className="min-w-0 flex-1 truncate text-sm font-semibold text-ink">
            {selectionSummary(state) ?? INVITATION_COPY.stepOf(state.step)}
          </span>
        ) : (
          /*
            The way back names the step it returns to, at every width of the phone flow (S7): the owner could not find
            the way back while it lived only in the step's own content. The label truncates first and the primary
            action never shrinks, so both fit on a small screen.
          */
          <a className={`${textButton} min-w-0 flex-1 truncate py-3 text-left`} href={back}>
            {INVITATION_COPY.backToStep(previous)}
          </a>
        )}
        {action}
      </div>
    </div>
  );
}

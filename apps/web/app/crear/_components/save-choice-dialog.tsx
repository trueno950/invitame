"use client";

import { type ReactElement, type ReactNode, useId, useRef, useState } from "react";
import { flushSync } from "react-dom";

import { SAVE_CHOICE_COPY, SIGN_IN_COPY } from "../../../lib/customer/copy.ts";
import { useInteractive } from "../../../lib/customer/interactive.ts";
import type { ChosenFact } from "../../../lib/customer/template-steps.ts";
import { fieldHint } from "../../_components/ui.ts";
import { SignInForm, type Step } from "../../ingresar/sign-in-form.tsx";

/**
 * «Crear mi invitación» for a visitor without a session (odd/tasks/start-without-account.md; S4, S5; artboard
 * `design/start-without-account/01-ventana-sobre-tu-eleccion.html`). The button opens a native modal dialog over the
 * chooser — a bottom sheet on a phone — with the sample of the chosen design, the choice, and the email-code sign-in.
 * A correct code submits the page's create form, so the draft is created by the same server action, with the same
 * validation and the same landing, as a signed-in customer's click.
 *
 * The modal is the browser's own: it makes the page behind it inert, closes on Escape, and the close button
 * («Cerrar y seguir eligiendo») closes it too; either way the focus returns to the button and the choice in the URL is
 * untouched. Codes need JavaScript, as on /ingresar, so the button stays disabled until the page is interactive and a
 * `noscript` line says why.
 */
export function SaveChoiceDialog({
  facts,
  formId,
  sample,
  triggerClass,
}: {
  facts: readonly ChosenFact[];
  /** The id of the page's create form, submitted once the visitor is signed in. */
  formId: string;
  /** The server-rendered sample of the chosen design, hidden on a phone where the sheet has no room for it; the
   * choice itself is listed in words at every width. */
  sample: ReactNode;
  triggerClass: string;
}): ReactElement {
  const interactive = useInteractive();
  const [step, setStep] = useState<Step>("email");
  // Each opening mounts a fresh form, so a closed and reopened dialog starts again at the email.
  const [opening, setOpening] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const ids = useId();
  const titleId = `${ids}-title`;
  const introId = `${ids}-intro`;

  function show() {
    // Render the fresh form before opening: the browser then moves the focus to its first control, the email field,
    // because the close button comes after it.
    flushSync(() => {
      setOpening((count) => count + 1);
      setStep("email");
    });
    dialog.current?.showModal();
  }

  function close() {
    dialog.current?.close();
  }

  function submitCreateForm() {
    const form = document.getElementById(formId);
    if (form instanceof HTMLFormElement) {
      form.requestSubmit();
    }
  }

  return (
    <>
      <button
        aria-haspopup="dialog"
        className={`${triggerClass} min-h-12 shrink-0 px-6`}
        disabled={!interactive}
        onClick={show}
        ref={trigger}
        type="button"
      >
        {SAVE_CHOICE_COPY.trigger}
      </button>
      <noscript>
        <span className={`${fieldHint} max-w-48`}>{SIGN_IN_COPY.noScript}</span>
      </noscript>

      <dialog
        aria-describedby={introId}
        aria-labelledby={titleId}
        className="m-auto w-[calc(100%-2rem)] max-w-3xl rounded-card bg-surface p-6 text-ink shadow-paper backdrop:bg-ink/45 max-sm:mb-0 max-sm:w-full max-sm:max-w-none max-sm:rounded-b-none max-sm:p-5"
        onClose={() => trigger.current?.focus()}
        ref={dialog}
      >
        <div className="grid gap-6 sm:grid-cols-[15rem_1fr]">
          <div className="hidden sm:block">{sample}</div>
          <div className="flex flex-col gap-4">
            <div>
              <p className="inline-flex rounded-full bg-surface px-3 py-1 text-[0.6875rem] font-medium uppercase tracking-[0.18em] text-primary ring-1 ring-gold/55">
                {SAVE_CHOICE_COPY.eyebrow}
              </p>
              <h2
                className="mt-2 pr-10 font-display text-[1.75rem] font-semibold leading-tight text-ink sm:text-[2rem]"
                id={titleId}
              >
                {step === "email" ? SAVE_CHOICE_COPY.title : SIGN_IN_COPY.codeHeading}
              </h2>
              <p className="mt-2 text-sm leading-6 text-pretty text-muted" id={introId}>
                {SAVE_CHOICE_COPY.intro}
              </p>
            </div>

            <dl className="grid gap-x-4 rounded-field bg-rose-50 px-4 py-2 text-sm">
              {facts.map((fact) => (
                <div className="flex justify-between gap-3 py-1" key={fact.label}>
                  <dt className="text-muted">{fact.label}</dt>
                  <dd className="text-right font-medium">{fact.value}</dd>
                </div>
              ))}
            </dl>

            <SignInForm
              codeHeading={false}
              key={opening}
              onSignedIn={submitCreateForm}
              onStepChange={setStep}
              signInLabel={SAVE_CHOICE_COPY.saveAndOpen}
              signedInStatus={SAVE_CHOICE_COPY.opening}
            />

            <ol
              aria-label={SAVE_CHOICE_COPY.progressLabel}
              className="flex flex-wrap gap-2 text-xs"
            >
              {SAVE_CHOICE_COPY.progress.map((label, index) => {
                const current =
                  (step === "email" && index === 0) || (step === "code" && index === 1);
                return (
                  <li
                    aria-current={current ? "step" : undefined}
                    className={`rounded-full px-3 py-0.5 ${current ? "bg-primary text-on-primary" : "text-muted ring-1 ring-rose-100"}`}
                    key={label}
                  >
                    {label}
                  </li>
                );
              })}
            </ol>
            <p className={fieldHint}>{SAVE_CHOICE_COPY.free}</p>
          </div>
        </div>

        <button
          aria-label={SAVE_CHOICE_COPY.close}
          className="absolute top-4 right-4 grid size-11 place-items-center rounded-full bg-rose-50 text-xl text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          onClick={close}
          type="button"
        >
          <span aria-hidden="true">×</span>
        </button>
      </dialog>
    </>
  );
}

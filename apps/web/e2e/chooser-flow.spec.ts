import type { Locator, Page } from "@playwright/test";

import { INVITATION_COPY, SAVE_CHOICE_COPY } from "../lib/customer/copy.ts";
import { expect, signIn, test } from "./support/customer.ts";
import {
  chooseFirstDesign,
  chooseFirstTheme,
  chooseOccasion,
  choosePlan,
  continueToPackageStep,
  planChoices,
} from "./support/invitation-fixture.ts";

/**
 * The chooser workspace of `/crear` (odd/tasks/chooser-flow.md; T5; S1-S9): four steps — Ocasión, Diseño, Tema, Plan —
 * one workspace on a desktop and one decision per screen on a phone, with the example invitation in the middle marked
 * with the plan that includes each of its sections.
 *
 * Every journey starts signed out, because that is the visitor the flow exists for; the last one signs in to prove that
 * creating still needs no dialog for a customer. Each of them reads the choice from the address, which is where the whole
 * flow keeps it (S8), so no assertion depends on client state.
 */

const DRAFT_URL = /\/cuenta\/invitaciones\/[0-9a-f-]{36}/;
const ACTION_TIMEOUT_MS = 30_000;

/** The occasion every journey opens with: the seeded one whose designs and themes the catalog publishes. */
const FIXTURE_OCCASION = "Cumpleaños";
/** A second seeded occasion, which publishes no design in common with the first one. */
const OTHER_OCCASION = "Boda";
/** The first plan of the price ladder, which includes the fewest features: the plan the example locks sections for. */
const CHEAPEST_PACKAGE = "Basic";

/**
 * The name of one plan of a plan switcher, read from the catalog the page fetched: the switcher's own link carries the
 * package id in its address, so the test never repeats a plan name the catalog owns.
 */
async function planNameOf(page: Page, packageId: string): Promise<string> {
  const link = page
    .getByRole("list", { name: INVITATION_COPY.packageLabel })
    .locator(`a[href*="paquete=${packageId}"]`);

  return ((await link.innerText()).split("\n")[0] ?? "").trim();
}

/** One choice of the flow, read from the address that holds it: the five values and nothing else (S8). */
function choice(url: string): Record<string, string | null> {
  const parameters = new URL(url).searchParams;

  return {
    paso: parameters.get("paso"),
    ocasion: parameters.get("ocasion"),
    diseno: parameters.get("diseno"),
    tema: parameters.get("tema"),
    paquete: parameters.get("paquete"),
  };
}

/** The state the address currently holds. */
function current(page: Page): Record<string, string | null> {
  return choice(page.url());
}

/**
 * The step the workspace shows: the accordion renders a panel for the open step only, and the phone renders the same
 * four sections with every closed one hidden, so exactly one section holds a panel at a time (S6, S7).
 */
async function expectOpenStep(page: Page, step: number): Promise<void> {
  const open = page.locator("section[data-step]").filter({ has: page.getByRole("list") });

  await expect(open).toHaveCount(1);
  await expect(open).toHaveAttribute("data-step", String(step));
}

/** The «Cambiar» of one closed step of the workspace accordion, which reopens that step with the choice kept (S1). */
function changeStep(page: Page, step: number): Locator {
  return page
    .locator(`section[data-step="${step}"]`)
    .getByRole("link", { name: new RegExp(`^${INVITATION_COPY.change}\\b`, "u") });
}

/** One occasion pill, by the name the catalog publishes (S6, S7). */
function occasionLink(page: Page, name: string): Locator {
  return page
    .getByRole("list", { name: INVITATION_COPY.occasionLabel })
    .getByRole("link")
    .filter({ hasText: name });
}

/**
 * A bordered button of at least 44 px: the control the owner could not find when it was a text link (S2). The label is
 * the copy's own, so a renamed action fails here instead of silently passing.
 */
async function expectTapTarget(control: Locator): Promise<void> {
  await expect(control).toBeVisible();
  const box = await control.boundingBox();

  expect(box, "the full-view action is laid out").not.toBeNull();
  expect(box?.height ?? 0, "the full-view action is a 44 px button").toBeGreaterThanOrEqual(44);
}

test.describe("chooser workspace on a desktop", () => {
  // The chooser's step links end in a step anchor (`#paso-tema`), and the site scrolls to it smoothly unless motion is
  // reduced: a click while the page is still scrolling lands where the element was, not where it is. Reduced motion
  // makes that scroll instant, so each click hits the control it names.
  test.use({ reducedMotion: "reduce", viewport: { width: 1440, height: 900 } });

  // Every journey below walks four steps to the plan, and each step is a server round trip through the catalog.
  test.slow();

  test("walks the four steps signed out, keeps the plan when a choice is reopened, and still opens the save dialog (S1, S2, S6, S8)", async ({
    page,
  }) => {
    await page.goto("/crear");

    // Step 1 is the occasion: it is part of the flow, not a link outside it (S1).
    await expectOpenStep(page, 1);
    await chooseOccasion(page);
    await expectOpenStep(page, 2);

    // S2: every design carries a visible 44 px button to its full example invitation.
    const designPreviews = page.getByRole("link", { name: INVITATION_COPY.previewFull });
    await expect(designPreviews).not.toHaveCount(0);
    for (const preview of await designPreviews.all()) {
      await expectTapTarget(preview);
    }

    await chooseFirstDesign(page);
    await expectOpenStep(page, 3);

    // The same button, smaller but never shorter, on every theme of the chosen design (S2).
    const themePreviews = page.getByRole("link", { name: INVITATION_COPY.viewFull });
    await expect(themePreviews).not.toHaveCount(0);
    for (const preview of await themePreviews.all()) {
      await expectTapTarget(preview);
    }

    await chooseFirstTheme(page);
    await expectOpenStep(page, 3);
    await continueToPackageStep(page);
    await expectOpenStep(page, 4);
    await choosePlan(page, CHEAPEST_PACKAGE);

    const selected = current(page);
    expect(selected.tema, "the theme the visitor chose is in the address").not.toBeNull();

    // S1: reopening the theme from the plan step keeps the plan, and every other choice, in the address.
    await changeStep(page, 3).click();
    await expect(page).toHaveURL(/[?&]paso=3/);
    expect(current(page)).toEqual({ ...selected, paso: "3" });

    // S1: the way back to the occasion keeps the plan, and going on keeps the design and the theme the occasion offers.
    await changeStep(page, 1).click();
    await expect(page).toHaveURL(/[?&]paso=1/);
    expect(current(page)).toEqual({ ...selected, paso: "1" });
    await occasionLink(page, FIXTURE_OCCASION).click();
    await expect(page).toHaveURL(/[?&]paso=2/);
    expect(current(page)).toEqual({ ...selected, paso: "2" });

    // S1: an occasion that does not offer them drops the design and the theme, and still keeps the plan.
    await changeStep(page, 1).click();
    await expect(page).toHaveURL(/[?&]paso=1/);
    await occasionLink(page, OTHER_OCCASION).click();
    await expect(page).toHaveURL(/[?&]paso=2/);
    const switchedOccasion = current(page);
    expect(switchedOccasion.ocasion).not.toBe(selected.ocasion);
    expect(switchedOccasion.diseno).toBeNull();
    expect(switchedOccasion.tema).toBeNull();
    expect(switchedOccasion.paquete).toBe(selected.paquete);

    // S8: signed out, the plan step's one action opens the save dialog, and closing it keeps the choice.
    await chooseFirstDesign(page);
    await chooseFirstTheme(page);
    await continueToPackageStep(page);
    expect(current(page).paquete).toBe(selected.paquete);
    const trigger = page.getByRole("button", { name: SAVE_CHOICE_COPY.trigger });
    await trigger.click();
    const dialog = page.getByRole("dialog", { name: SAVE_CHOICE_COPY.title });
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: SAVE_CHOICE_COPY.close }).click();
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
    expect(current(page).paquete).toBe(selected.paquete);
  });

  test("opens the full example with the whole choice, closes back where it came from, and switches the plan from a locked section (S2, S3, S4, S5)", async ({
    page,
  }) => {
    await page.goto("/crear");
    await chooseOccasion(page);
    await chooseFirstDesign(page);
    await chooseFirstTheme(page);
    await continueToPackageStep(page);
    await choosePlan(page, CHEAPEST_PACKAGE);

    // Back to the theme step with the plan kept: that is where a theme's own «Ver completa» lives (S1, S2).
    await changeStep(page, 3).click();
    await expect(page).toHaveURL(/[?&]paso=3/);
    const here = current(page);
    expect(here.tema).not.toBeNull();

    // S2, S3, S4: the button carries the whole choice, so the example knows the plan it shows and both ways out.
    const themePreview = page.getByRole("link", { name: INVITATION_COPY.viewFull }).first();
    const previewHref = (await themePreview.getAttribute("href")) ?? "";
    expect(previewHref).toContain(`/crear/vista/${here.tema}`);
    expect(choice(new URL(previewHref, page.url()).toString())).toEqual(here);

    await themePreview.click();
    await expect(page).toHaveURL(new RegExp(`/crear/vista/${here.tema}`));
    await expect(page.getByText(INVITATION_COPY.sampleNote).first()).toBeVisible();
    await expect(page.getByRole("link", { name: INVITATION_COPY.closeAndReturn })).toBeVisible();

    // S5: every section states its plan in words, and the chosen plan locks the sections it does not include.
    await expect(
      page.locator('[data-preview-mark="itinerary"] [data-preview-badge]'),
    ).toContainText(new RegExp(INVITATION_COPY.includedIn("").trim()));
    const lockedMusic = page.locator('[data-preview-locked][data-feature="music"]');
    await expect(lockedMusic).toBeVisible();
    // The card names the plan it needs, and its own action points at that same plan: the words and the link agree.
    const musicUnlock = lockedMusic.getByRole("link", {
      name: new RegExp(`^${INVITATION_COPY.addFeature}:`, "u"),
    });
    const lockedHref = (await musicUnlock.getAttribute("href")) ?? "";
    const granting = await planNameOf(
      page,
      new URL(lockedHref, page.url()).searchParams.get("paquete") ?? "",
    );
    expect(granting, "the locked card names a plan of the catalog").not.toBe("");
    await expect(lockedMusic).toContainText(INVITATION_COPY.availableIn(granting));

    // S3: closing returns to the same occasion, design, theme, plan, and step, for a visitor without a session.
    await page.getByRole("link", { name: INVITATION_COPY.closeAndReturn }).click();
    await expect(page).toHaveURL(/[?&]paso=3/);
    expect(current(page)).toEqual(here);
    expect(new URL(page.url()).hash).toBe("#paso-tema");
    await expectOpenStep(page, 3);

    // S4: the example's main action keeps the design and the theme it shows and advances to the plan step.
    await page.getByRole("link", { name: INVITATION_COPY.viewFull }).first().click();
    await expect(page).toHaveURL(new RegExp(`/crear/vista/${here.tema}`));
    await page.getByRole("link", { name: INVITATION_COPY.useTheme }).click();
    await expect(page).toHaveURL(/[?&]paso=4/);
    expect(current(page)).toEqual({ ...here, paso: "4" });
    expect(new URL(page.url()).hash).toBe("#paso-plan");
    await expectOpenStep(page, 4);

    // S5: the locked section's «Agregar» switches to the plan that includes it, in place and with the rest kept.
    const locked = page.locator("[data-preview-locked]").first();
    const feature = await locked.getAttribute("data-feature");
    const unlock = locked.getByRole("link", {
      name: new RegExp(`^${INVITATION_COPY.addFeature}:`, "u"),
    });
    const unlockHref = (await unlock.getAttribute("href")) ?? "";
    await unlock.click();
    await expect(page).toHaveURL(/[?&]paso=4/);
    const switched = current(page);
    expect(switched.paquete).toBe(new URL(unlockHref, page.url()).searchParams.get("paquete"));
    expect(switched.paquete).not.toBe(here.paquete);
    expect(switched).toMatchObject({ ocasion: here.ocasion, diseno: here.diseno, tema: here.tema });
    await expect(
      page.locator(`[data-preview-locked][data-feature="${String(feature)}"]`),
    ).toHaveCount(0);
    await expect(
      page.locator(`[data-preview-mark="${String(feature)}"] [data-preview-badge]`),
    ).toContainText(new RegExp(INVITATION_COPY.includedIn("").trim()));
  });

  test("creates directly with a session, without asking for an account again (S8)", async ({
    page,
    customerEmail,
  }) => {
    await signIn(page, customerEmail);
    await page.goto("/crear");
    await chooseOccasion(page);
    await chooseFirstDesign(page);
    await chooseFirstTheme(page);
    await continueToPackageStep(page);

    await page.getByRole("button", { name: INVITATION_COPY.createSubmit }).click();
    await expect(page).toHaveURL(DRAFT_URL, { timeout: ACTION_TIMEOUT_MS });
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });
});

test.describe("chooser flow on a phone", () => {
  test.use({ reducedMotion: "reduce", viewport: { width: 390, height: 844 } });

  test.slow();

  test("shows one decision per screen, counts «Paso N de 4», and names the step «Atrás» returns to (S1, S7)", async ({
    page,
  }) => {
    await page.goto("/crear");

    // One screen at a time: the closed sections are laid out nowhere, not just out of view (S7).
    await expect(page.locator("section[data-step]:visible")).toHaveCount(1);
    await expectOpenStep(page, 1);
    await expect(page.getByText(INVITATION_COPY.stepOf(1)).first()).toBeVisible();

    await chooseOccasion(page);
    await expect(page.locator("section[data-step]:visible")).toHaveCount(1);
    await expectOpenStep(page, 2);
    await expect(page.getByText(INVITATION_COPY.stepOf(2)).first()).toBeVisible();

    // S1: «Atrás» names the step it returns to and keeps the choice already made.
    const backToOccasion = page.getByRole("link", {
      name: INVITATION_COPY.backToStep(INVITATION_COPY.stepOccasion),
    });
    await expect(backToOccasion.first()).toBeVisible();
    await backToOccasion.first().click();
    await expect(page).toHaveURL(/[?&]paso=1/);
    await expect(occasionLink(page, FIXTURE_OCCASION)).toHaveAttribute("aria-current", "true");

    await chooseOccasion(page);
    await chooseFirstDesign(page);
    await expect(
      page
        .getByRole("link", {
          name: INVITATION_COPY.backToStep(INVITATION_COPY.stepDesign),
        })
        .first(),
    ).toBeVisible();
    await chooseFirstTheme(page);
    await continueToPackageStep(page);

    // The last screen states the whole choice, the plan with its duration and «El más elegido», and the way back (S7).
    await expect(page.locator("section[data-step]:visible")).toHaveCount(1);
    await expect(page.getByText(INVITATION_COPY.stepOf(4)).first()).toBeVisible();
    await expect(
      page.getByRole("heading", { name: INVITATION_COPY.yourInvitation, exact: true }),
    ).toBeVisible();
    await expect(planChoices(page)).not.toHaveCount(0);
    await expect(planChoices(page).filter({ hasText: INVITATION_COPY.mostChosen })).toHaveCount(1);
    await expect(page.getByRole("button", { name: INVITATION_COPY.createSubmit })).toBeVisible();

    const atPlanStep = current(page);
    await page
      .getByRole("link", { name: INVITATION_COPY.backToStep(INVITATION_COPY.stepTheme) })
      .first()
      .click();
    await expect(page).toHaveURL(/[?&]paso=3/);
    expect(current(page)).toEqual({ ...atPlanStep, paso: "3" });
  });
});

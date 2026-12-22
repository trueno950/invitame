import type { Browser, BrowserContext, Locator, Page } from "@playwright/test";

import { INVITATION_COPY } from "../../lib/customer/copy.ts";
import { expect, openEditorSection, waitForSaved } from "./customer.ts";
import { EDGE_CLIENT_IP_HEADER, WEB_ORIGIN } from "./environment.ts";

/**
 * The starting point of the guest-feature journeys (F15; L36). Each of them needs the same three things before it proves
 * anything: an invitation whose package grants the feature, a guest browser that shares no cookie with the owner, and a
 * draft whose content is complete enough for the API's readiness rule to publish it. Building them here keeps every spec
 * about the behavior it pins instead of about the chooser, and keeps each test's data its own. The chooser navigation
 * itself is exported too, because the older journeys (`e2e/invitations.spec.ts`, `e2e/public-invitation.spec.ts`) walk
 * the same four steps to reach their own draft.
 *
 * Nothing here reaches the API directly: the invitation is created and published through the production editor in the
 * browser, exactly like an owner would, so the seed's catalog and the package gating are part of what the tests prove.
 */

/**
 * How long a server action's answer has to land. The browser runs the production build, so every save, create, and
 * publish is a full round trip through the web and its API, and a suite of parallel browsers shares one server: the
 * wait is generous so it hides latency, never a missing navigation.
 */
const ACTION_TIMEOUT_MS = 30_000;

/** The editor address of the draft the chooser creates, which names the id every owner page is reached by. */
const DRAFT_URL = /\/cuenta\/invitaciones\/([0-9a-f-]{36})/;

/** The photo every fixture invitation stores: a fact a locked page must never carry (F13; L18.2). */
export const FIXTURE_PHOTO_URL = "https://example.com/invitacion-fixture.jpg";

/** The words every fixture invitation publishes, with the sentences a spec asserts on the guest page. */
export const FIXTURE_CONTENT = {
  celebrantName: "Lucía",
  age: "7",
  date: "2026-12-05",
  time: "16:30",
  location: "Jardín Los Pinos",
  address: "Calle Reforma 123",
  photo: FIXTURE_PHOTO_URL,
  message: "Ven a celebrar conmigo.",
} as const;

/** One published invitation as the journeys name it afterwards. */
export interface PublishedInvitation {
  readonly id: string;
  /** The slug the public read answered, which both guest cookies are scoped by. */
  readonly slug: string;
  /** The public path `/i/<slug>`: the guest page and the `path` of the two guest cookies. */
  readonly path: string;
  /** The absolute address the owner's share panel states, which the password message quotes (F13; L18.1). */
  readonly url: string;
}

/** The content the birthday schema requires to publish, as the schema names each property and the value it takes. */
const REQUIRED_CONTENT: ReadonlyArray<readonly [string, string]> = [
  ["celebrantName", FIXTURE_CONTENT.celebrantName],
  ["age", FIXTURE_CONTENT.age],
  ["date", FIXTURE_CONTENT.date],
  ["time", FIXTURE_CONTENT.time],
  ["location", FIXTURE_CONTENT.location],
  ["address", FIXTURE_CONTENT.address],
  ["mainPhoto", FIXTURE_CONTENT.photo],
  ["message", FIXTURE_CONTENT.message],
];

/**
 * One «Contenido» field, addressed by the schema property it stores instead of by its label. The tab is a stack of
 * cards (T2) and an omittable card carries a «Mostrar …» switch (T4), so a label such as «Edad», «Fecha», or «Mensaje»
 * also names its card and its switch and a label lookup matches three controls at once. The property is what the form
 * and the API both call the fact, so it is the one name that never collides.
 */
export function contentField(page: Page, property: string): Locator {
  return page.locator(`[name="${property}"]`);
}

/** Types one content field, leaves it (which flushes the save), and waits for the editor's own stored answer. */
export async function typeContentField(page: Page, property: string, value: string): Promise<void> {
  const field = contentField(page, property);
  await field.fill(value);
  await field.blur();
  await waitForSaved(page);
}

/**
 * Fills one required content field. Only the open card mounts its fields (T2), so when the field is not on the page the
 * cards are opened one at a time until it is: the card a field lives in is the template's own grouping, which this
 * fixture never restates.
 */
async function fillContentField(page: Page, property: string, value: string): Promise<void> {
  const field = contentField(page, property);

  for (let index = 0; (await field.count()) === 0; index += 1) {
    const headers = page.locator("button[aria-expanded]");

    if (index >= (await headers.count())) {
      throw new Error(`The editor mounts no field named ${property}.`);
    }
    await headers.nth(index).click();
  }

  await typeContentField(page, property, value);
}

/**
 * The occasion these journeys choose: «Cumpleaños», the seeded occasion whose pinned schema is the eight facts every
 * journey fills. It is fixture data of the reference catalog, never a branch of the product: the chooser offers whatever
 * the catalog publishes, and a journey that reads the editor's cards needs one occasion whose required fields it knows.
 */
const FIXTURE_OCCASION = "Cumpleaños";

/**
 * One design of the chooser, as a journey that needs a specific presentation path names it (feature-assurance S3). The
 * occasion and the design title are the two labels the chooser's first two steps publish, and the content is every
 * property the design's pinned schema requires, with the value the journey stores. Naming the design by its labels keeps
 * the fixture data-driven: the chooser offers whatever the catalog publishes, and no key selects a branch here.
 */
export interface InvitationDesign {
  /** The Spanish name of the occasion, as the chooser's first step lists it («Cumpleaños», «Boda», «XV años»). */
  readonly occasion: string;
  /** The Spanish title of the design, as the chooser's second step lists it («Mapa», «Papelería en capas», …). */
  readonly title: string;
  /** Every content property the design's schema requires, as the schema names it and the value it takes. */
  readonly content: readonly (readonly [string, string])[];
}

/**
 * The design these journeys have always created: «Cumpleaños» and its first seeded design, «Mapa»
 * (`birthday-map-01`), filled with the eight facts the birthday schema requires. It is what a caller that names no
 * design gets, so every existing journey keeps the invitation it created before this parameter existed.
 */
export const BIRTHDAY_MAP_DESIGN: InvitationDesign = {
  occasion: FIXTURE_OCCASION,
  title: "Mapa",
  content: REQUIRED_CONTENT,
};

/**
 * What a journey says when the chooser offers no occasion at all. The reference catalog is the fixture, so a database
 * without it is a broken harness and never a reason to pass: the journey fails with this line instead of skipping
 * silently (F15; L37, L38).
 */
const NO_CATALOG =
  "the e2e database has no published template; seed the catalog with `pnpm db:seed`";

/**
 * The chooser's first step, which is where `/crear` opens: with no occasion in the query the page offers the occasion
 * picker and no design exists yet (T10b; S10; S1). Choosing the occasion is the first thing every journey that needs a
 * draft does, so it lives here instead of in each spec. The choice is step 1 of the four-step flow and it advances to
 * step 2, where the occasion's designs are (S1, S6).
 */
export async function chooseOccasion(
  page: Page,
  occasion: string = FIXTURE_OCCASION,
): Promise<void> {
  const occasions = page
    .getByRole("list", { name: INVITATION_COPY.occasionLabel })
    .getByRole("link");

  await expect(occasions, NO_CATALOG).not.toHaveCount(0);
  await occasions.filter({ hasText: occasion }).click();
  await expect(page).toHaveURL(/[?&]paso=2/);
}

/**
 * The chooser's step 2 to 3 by the design's own title (feature-assurance S3). Each card of the step carries two links —
 * the card itself, which chooses the design, and «Ver invitación completa» — so the title picks the first one, exactly
 * as the occasion picks its own link.
 */
export async function chooseDesign(page: Page, title: string): Promise<void> {
  await page
    .getByRole("list", { name: INVITATION_COPY.templateLabel })
    .getByRole("link")
    .filter({ hasText: title })
    .first()
    .click();
  await expect(page).toHaveURL(/[?&]paso=3/);
}

/** The chooser's step 2 to 3: the first design the chosen occasion publishes (S6). */
export async function chooseFirstDesign(page: Page): Promise<void> {
  await page
    .getByRole("list", { name: INVITATION_COPY.templateLabel })
    .getByRole("link")
    .first()
    .click();
  await expect(page).toHaveURL(/[?&]paso=3/);
}

/**
 * The first theme of the chosen design. A theme tile reloads its own step with that theme selected in the query, so a
 * journey stays on step 3; the step's «Continuar» (`continueToPackageStep`) is the one way to the plan step.
 */
export async function chooseFirstTheme(page: Page): Promise<void> {
  await page
    .getByRole("list", { name: INVITATION_COPY.themeLabel })
    .getByRole("link")
    .first()
    .click();
  await expect(page).toHaveURL(/[?&]paso=3/);
  await expect(page).toHaveURL(/[?&]tema=/);
}

/**
 * The chooser's step 3 to 4: the way on to the plans, the summary, and the create form. The phone flow keeps a
 * «Continuar» in its fixed bottom bar; the desktop workspace ends its summary column in the create action as soon as a
 * plan is in force (the catalog's default one counts), so there the plan step's own «Cambiar» is the visible way on.
 * Both are server URLs that keep the whole selection, so a journey takes whichever one its width shows.
 *
 * Each step is a new document that carries the controls of both widths, and its stylesheet is what hides the other
 * one's. A slow machine shows both until it arrives, so the page is loaded before and after a control is chosen.
 */
export async function continueToPackageStep(page: Page): Promise<void> {
  await page.waitForLoadState();
  const forward = page.getByRole("link", { name: INVITATION_COPY.continueStep });
  const planStep = page
    .locator('section[data-step="4"]')
    .getByRole("link", { name: new RegExp(`^${INVITATION_COPY.change}\\b`, "u") });

  if (await forward.isVisible()) {
    await forward.click();
  } else {
    await planStep.click();
  }
  await expect(page).toHaveURL(/[?&]paso=4/);
  await page.waitForLoadState();
}

/**
 * The plans of the plan step, in the catalog's ladder: each one is a link to the plan step with that plan in the query
 * (S6, S7). The desktop workspace also shows the same plans in the switcher above the example invitation, so a plan is
 * always read from the step the create form follows, never from every «Plan» list of the page at once.
 */
export function planChoices(page: Page): Locator {
  return page
    .locator('section[data-step="4"]')
    .getByRole("list", { name: INVITATION_COPY.packageLabel })
    .getByRole("link");
}

/**
 * Chooses one plan on the plan step by the name the seed gives it («Basic», «Premium», «Deluxe»), and waits for the step
 * to reload with that plan marked as the chosen one (S6, S8). The plan travels in the address, so the reload is the
 * proof: the create form below posts the id the page resolved from the catalog.
 */
export async function choosePlan(page: Page, packageName: string): Promise<void> {
  const chosen = planChoices(page).filter({ hasText: packageName });

  await chosen.click();
  await expect(chosen).toHaveAttribute("aria-current", "true");
  await page.waitForLoadState();
}

/** The invitation a journey asks for: the plan by the name the seed gives it, and the design it fills. */
interface InvitationInput {
  readonly packageName: string;
  readonly design?: InvitationDesign;
}

/**
 * Creates one empty draft of the named package («Basic», «Premium», or «Deluxe», the names the seed gives them) from the
 * named design and its first theme, and answers its id with its editor open. The seed's catalog is the fixture, so a
 * database without it fails the test naming the seed instead of passing it. A caller that names no design gets
 * `BIRTHDAY_MAP_DESIGN`, which is the invitation these journeys created before the parameter existed.
 */
export async function createDraft(page: Page, input: InvitationInput): Promise<string> {
  const design = input.design ?? BIRTHDAY_MAP_DESIGN;

  await page.goto("/crear");

  // The chooser's four steps: the occasion, its designs, the theme, then the plan and the create form (T10b; S10; S1).
  // The first visit offers the occasions only, so one is chosen before the design row exists.
  await chooseOccasion(page, design.occasion);
  await chooseDesign(page, design.title);
  await chooseFirstTheme(page);
  await continueToPackageStep(page);

  // The package decides which guest features exist at all (L3.2, L18.5, L19.4), and choosing one is a server URL: the
  // step reloads with the choice selected and the create form posts the id the page resolved from the catalog.
  await choosePlan(page, input.packageName);
  await page.getByRole("button", { name: INVITATION_COPY.createSubmit }).click();
  await expect(page).toHaveURL(DRAFT_URL, { timeout: ACTION_TIMEOUT_MS });

  const id = DRAFT_URL.exec(new URL(page.url()).pathname)?.[1];

  if (id === undefined) {
    throw new Error("The editor did not address the draft it created.");
  }

  return id;
}

/**
 * Fills every property the pinned schema of the open draft requires, so the API's completeness rule lets it publish
 * (A1). The fields are named by the schema's own property, which is what both the form and the API call them, so a card
 * title, a switch, and a label that share a word on screen can never pick two controls here.
 */
export async function completeDraft(
  page: Page,
  design: InvitationDesign = BIRTHDAY_MAP_DESIGN,
): Promise<void> {
  for (const [property, value] of design.content) {
    await fillContentField(page, property, value);
  }
}

/** Publishes the complete draft whose editor is open, and answers where its guests find it. */
export async function publishDraft(page: Page, id: string): Promise<PublishedInvitation> {
  // Publishing navigates, and it navigates only after the last edit is stored (S2). The success panel is what the
  // published state shows for good: the confirmation line itself is transient and drops its query once interactive.
  await openEditorSection(page, "Publicar");
  await page.getByRole("button", { name: INVITATION_COPY.publish, exact: true }).click();
  await expect(page.getByRole("region", { name: INVITATION_COPY.shareHeading })).toBeVisible({
    timeout: ACTION_TIMEOUT_MS,
  });

  // The success panel states the absolute address the invitation is served at, which is the one a guest follows.
  const url = await page.getByLabel(INVITATION_COPY.publicLinkLabel).inputValue();
  const path = new URL(url).pathname;

  return { id, path, slug: path.replace(/^\/i\//u, ""), url };
}

/** Creates one complete draft and publishes it, which is where every guest journey starts. */
export async function createPublishedInvitation(
  page: Page,
  input: InvitationInput,
): Promise<PublishedInvitation> {
  const id = await createDraft(page, input);
  await completeDraft(page, input.design);

  return publishDraft(page, id);
}

/**
 * One isolated guest browser: its own cookies and its own client address, so a sign-in, a language choice, an access
 * token, or a spent rate-limit budget never couples two tests (or the owner's own session with the guest's).
 *
 * `reducedMotion` is «reduce» unless a journey asks otherwise, because the opening animation is F10's own behavior,
 * already proven in its own right: a guest who asked for less motion reads the invitation directly, so these journeys
 * never race a three-second overlay for the first click. The journey that proves the envelope itself asks for
 * `no-preference`. A script-free context (`javaScriptEnabled: false`) renders the same server HTML with no overlay at
 * all, which is what the script-off cases prove.
 */
export async function newGuestContext(
  browser: Browser,
  clientIp: string,
  options: {
    readonly javaScriptEnabled?: boolean;
    readonly reducedMotion?: "reduce" | "no-preference";
  } = {},
): Promise<BrowserContext> {
  return browser.newContext({
    baseURL: WEB_ORIGIN,
    locale: "es-MX",
    reducedMotion: options.reducedMotion ?? "reduce",
    extraHTTPHeaders: { [EDGE_CLIENT_IP_HEADER]: clientIp },
    ...(options.javaScriptEnabled === false ? { javaScriptEnabled: false } : {}),
  });
}

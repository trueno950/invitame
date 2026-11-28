import { ACCOUNT_COPY, INVITATION_COPY, PUBLIC_INVITATION_COPY } from "../lib/customer/copy.ts";
import { expect, openContentCard, openEditorSection, signIn, test } from "./support/customer.ts";
import {
  chooseFirstDesign,
  chooseFirstTheme,
  chooseOccasion,
  contentField,
  continueToPackageStep,
  typeContentField,
} from "./support/invitation-fixture.ts";

/**
 * The guest's page of a published invitation (M5 T5; S1, S5, S7, S9) and the editor that publishes it (T2c: S2, S4).
 * The browser drives the production build of `apps/web`, whose public page reads the API anonymously and renders the
 * invitation through the web renderer registry.
 *
 * The first case needs no fixture at all: an unknown slug answers a 404 whatever the database holds, so it runs in CI
 * without the seed. The full journey needs a published template and a package that fits it, both of which the
 * reference seed creates (`pnpm db:seed`); the harness itself only applies migrations, so a database without the seed
 * fails that case naming the seed instead of passing it (L37, L38).
 */

const DRAFT_URL = /\/cuenta\/invitaciones\/[0-9a-f-]{36}/;
/** The public page of an invitation, shared as the absolute address the editor resolves from its own request (T1). */
const PUBLIC_URL = /^https?:\/\/[^/]+\/i\/[a-z0-9]+(-[a-z0-9]+)*$/;

test.describe("public invitation", () => {
  test("answers a friendly 404 for a slug that names no invitation (A3, S9)", async ({ page }) => {
    const response = await page.goto("/i/invitacion-que-no-existe");

    expect(response?.status()).toBe(404);
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: PUBLIC_INVITATION_COPY.notFoundTitle,
        exact: true,
      }),
    ).toBeVisible();
    await expect(page.getByText(PUBLIC_INVITATION_COPY.notFoundBody)).toBeVisible();
    // The guest page carries no customer navigation, only the discreet way back home.
    await expect(page.getByRole("link", { name: PUBLIC_INVITATION_COPY.home })).toHaveAttribute(
      "href",
      "/",
    );
    await expect(page.getByRole("link", { name: ACCOUNT_COPY.invitationsLink })).toHaveCount(0);

    // The page stays out of search results, and every robots tag it answers says so (A5).
    const robots = await page.locator('meta[name="robots"]').all();
    expect(robots.length).toBeGreaterThan(0);
    for (const tag of robots) {
      expect(await tag.getAttribute("content")).toMatch(/noindex/);
    }
  });

  test("publishes a completed draft without losing what was typed, shows it to a guest, and withholds it once unpublished (S1, S2, S5, S7)", async ({
    page,
    customerEmail,
  }) => {
    await signIn(page, customerEmail);

    // The chooser's three steps: the occasion and its designs, the theme, then the package and the create form (T10b;
    // S10). The picker opens on the occasion, so the catalog's own designs exist only once one is chosen.
    await page.goto("/crear");
    await chooseOccasion(page);
    await chooseFirstDesign(page);
    await chooseFirstTheme(page);
    await continueToPackageStep(page);
    await page.getByRole("button", { name: INVITATION_COPY.createSubmit }).click();
    await expect(page).toHaveURL(DRAFT_URL);

    // Every property of the pinned schema, so the API's completeness rule lets the draft publish (A1). The three that
    // are filled last are not waited for: the publish below has to flush them itself (S2). Each group of fields lives in
    // its own card, so the card is opened before typing into it (T2), and each field is addressed by the property it
    // stores, because its label also names the card and the switch that carries it (T4).
    await typeContentField(page, "celebrantName", "Lucía");
    await openContentCard(page, "Edad");
    await typeContentField(page, "age", "7");
    await openContentCard(page, "Fecha y hora");
    await typeContentField(page, "date", "2026-12-05");
    await typeContentField(page, "time", "16:30");
    await openContentCard(page, "Lugar y dirección");
    await typeContentField(page, "location", "Jardín Los Pinos");
    await contentField(page, "address").fill("Calle Reforma 123");
    await openContentCard(page, "Foto principal");
    await contentField(page, "mainPhoto").fill("https://example.com/lucia.jpg");
    await openContentCard(page, "Mensaje");
    await contentField(page, "message").fill("Ven a celebrar conmigo.");

    // Publishing navigates, and it navigates only after the save the owner just typed on the way is stored (S2).
    await openEditorSection(page, "Publicar");
    await page.getByRole("button", { name: INVITATION_COPY.publish, exact: true }).click();
    // The one-time notice leaves the address at once and the screen after five seconds, so a loaded machine can miss
    // it; the lasting state below is what proves the action.
    await expect(page).toHaveURL(/[?&]seccion=publicar(&|$)/);
    await expect(page.getByText("Publicada", { exact: true })).toBeVisible();
    await expect(page.getByText(INVITATION_COPY.publishedNote)).toBeVisible();

    // The success panel offers the three large actions of a published invitation (T1; S2.2), all of them with the
    // absolute address the page resolved from its own request: the copy, the WhatsApp share with its message, and the
    // invitation itself.
    const sharePanel = page.getByRole("region", { name: INVITATION_COPY.shareHeading });
    await expect(sharePanel).toBeVisible();
    await expect(sharePanel.getByRole("button", { name: INVITATION_COPY.copyLink })).toBeVisible();

    const publicPath = await page.getByLabel(INVITATION_COPY.publicLinkLabel).inputValue();
    expect(publicPath).toMatch(PUBLIC_URL);

    const whatsapp = sharePanel.getByRole("link", { name: INVITATION_COPY.shareWhatsApp });
    const whatsappHref = (await whatsapp.getAttribute("href")) ?? "";
    expect(whatsappHref.startsWith("https://wa.me/?text=")).toBe(true);
    expect(decodeURIComponent(whatsappHref)).toContain(publicPath);

    await expect(sharePanel.getByRole("link", { name: INVITATION_COPY.openMine })).toHaveAttribute(
      "href",
      publicPath,
    );

    // Copying works or, when the browser refuses the clipboard, selects the address and says so: the confirmation is
    // never a claim of a copy that did not happen (T1; S2.2).
    await sharePanel.getByRole("button", { name: INVITATION_COPY.copyLink }).click();
    await expect(
      sharePanel
        .getByText(INVITATION_COPY.copied)
        .or(sharePanel.getByText(INVITATION_COPY.copySelected)),
    ).toBeVisible();

    // The three fields typed last are on the guest's page: the submit flushed them instead of discarding them. The
    // address is stated twice by the shipped page — the layout's own facts list and the shared «Cómo llegar» card — so
    // the first of them is the one this journey reads.
    const publicPage = await page.goto(publicPath);
    expect(publicPage?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1, name: "Lucía" })).toBeVisible();
    await expect(page.getByText("Ven a celebrar conmigo.")).toBeVisible();
    await expect(page.getByText("Calle Reforma 123", { exact: true }).first()).toBeVisible();
    await expect(page.getByText(PUBLIC_INVITATION_COPY.madeWith)).toBeVisible();

    // Unpublishing returns the invitation to draft, on the tab it was asked from, and the public URL stops answering.
    await page.goto("/cuenta/invitaciones");
    await page.getByRole("link", { name: INVITATION_COPY.editLink }).first().click();
    await expect(page).toHaveURL(DRAFT_URL);
    await openEditorSection(page, "Publicar");
    await page.getByRole("button", { name: INVITATION_COPY.unpublish, exact: true }).click();
    // The one-time notice leaves the address at once and the screen after five seconds, so a loaded machine can miss
    // it; the lasting state below is what proves the action.
    await expect(page).toHaveURL(/[?&]seccion=publicar(&|$)/);
    await expect(page.getByText("Borrador", { exact: true })).toBeVisible();

    const gone = await page.goto(publicPath);
    expect(gone?.status()).toBe(404);
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: PUBLIC_INVITATION_COPY.notFoundTitle,
        exact: true,
      }),
    ).toBeVisible();
  });
});

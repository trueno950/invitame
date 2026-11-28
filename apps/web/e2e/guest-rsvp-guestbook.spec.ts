import { RSVP_COPY } from "../lib/customer/copy.ts";
import { guestText } from "../lib/i18n/guest-texts.ts";
import { expect, signIn, test } from "./support/customer.ts";
import { createPublishedInvitation, newGuestContext } from "./support/invitation-fixture.ts";

/**
 * The two guest writes of the shared features block, proven through the browser (F3 S2.3/L6; F7 S2.7/L10; L36, F15).
 *
 * One guest answers the open RSVP form of a «Premium» invitation — two companions, one of them a child, and the dietary
 * note — and the owner's responses page then shows the names, the children count, and the note. The same guest signs the
 * guestbook, whose entries publish immediately, and the message is on the page.
 */

/** The answer this journey submits, with the sentences its own assertions read. */
const ANSWER = {
  name: "Ana Invitada",
  partySize: 3,
  companions: ["Jorge", "Sofía"],
  /** Zero-based: the second companion is the child. */
  child: 1,
  dietary: "Sofía no come gluten.",
} as const;

/** The signature this journey leaves on the wall. */
const SIGNATURE = { name: "Ana Invitada", message: "¡Felicidades, Emilia!" } as const;

// Each case creates and publishes its own invitation before it can prove anything, and one editor save is a
// full round trip through the web and its API: the budget is the journey, never a latency claim.
test.describe.configure({ timeout: 120_000 });

test.describe("guest features of the invitation", () => {
  test("answers with two companions, one child and a dietary note, and shows them to the owner (F3; L6.1, L6.4)", async ({
    page,
    browser,
    clientIp,
    customerEmail,
  }) => {
    await signIn(page, customerEmail);
    // `RSVP` (and `GUESTBOOK`) come with the «Premium» package; no «GUEST_LIST» here, so the owner's page is the
    // responses page the open form writes to.
    const invitation = await createPublishedInvitation(page, { packageName: "Premium" });

    const guest = await newGuestContext(browser, clientIp);
    const guestPage = await guest.newPage();
    await guestPage.goto(invitation.path);

    const rsvp = guestPage.locator('[data-feature="rsvp"]');
    await rsvp.getByLabel(guestText("es", "rsvp.nameLabel")).fill(ANSWER.name);
    await rsvp.getByRole("radio", { name: guestText("es", "rsvp.attendingYes") }).check();
    await rsvp
      .getByLabel(guestText("es", "rsvp.partyLabel"))
      .selectOption(String(ANSWER.partySize));

    // One row per extra person, each one labelled, and the second row is a child (L6.1, L6.3).
    await rsvp.getByLabel("Acompañante 1").fill(ANSWER.companions[0] ?? "");
    await rsvp.getByLabel("Acompañante 2").fill(ANSWER.companions[1] ?? "");
    await rsvp
      .getByRole("checkbox", { name: guestText("es", "rsvp.companionChild") })
      .nth(ANSWER.child)
      .check();
    await rsvp.getByLabel(guestText("es", "rsvp.dietaryLabel")).fill(ANSWER.dietary);
    await rsvp.getByRole("button", { name: guestText("es", "rsvp.submit") }).click();

    // The answer is stored, and the page says so in the guest's own language.
    await expect(guestPage.getByText(guestText("es", "notice.rsvp.received"))).toBeVisible();

    // The owner's responses page carries the companions, the child, and the dietary note (L6.4).
    await page.goto(`/cuenta/invitaciones/${invitation.id}/asistencia`);
    const row = page.getByRole("row", { name: new RegExp(ANSWER.name) });
    await expect(row).toContainText(ANSWER.companions[0] ?? "");
    await expect(row).toContainText(ANSWER.companions[1] ?? "");
    await expect(row).toContainText(ANSWER.dietary);

    // The totals count the party apart: the guest and the other adult, and the one child between them.
    const adults = page
      .getByText(RSVP_COPY.totalAttendingAdults)
      .locator("xpath=following-sibling::p");
    await expect(adults).toHaveText("2");
    const children = page
      .getByText(RSVP_COPY.totalAttendingChildren)
      .locator("xpath=following-sibling::p");
    await expect(children).toHaveText("1");

    await guest.close();
  });

  test("signs the guestbook and the message appears on the page (F7; L10.3, L10.6)", async ({
    page,
    browser,
    clientIp,
    customerEmail,
  }) => {
    await signIn(page, customerEmail);
    const invitation = await createPublishedInvitation(page, { packageName: "Premium" });

    const guest = await newGuestContext(browser, clientIp);
    const guestPage = await guest.newPage();
    await guestPage.goto(invitation.path);

    const wall = guestPage.locator('[data-feature="guestbook"]');
    await expect(wall.getByText(guestText("es", "guestbook.title"))).toBeVisible();
    await wall.getByLabel(guestText("es", "guestbook.nameLabel")).fill(SIGNATURE.name);
    await wall.getByLabel(guestText("es", "guestbook.messageLabel")).fill(SIGNATURE.message);
    await wall.getByRole("button", { name: guestText("es", "guestbook.submit") }).click();

    // The wall says the message was received, and the entry itself is published at once (L10.6).
    await expect(guestPage.getByText(guestText("es", "notice.guestbook.signed"))).toBeVisible();
    const signed = guestPage.locator('[data-feature="guestbook"]');
    await expect(signed.getByText(SIGNATURE.message, { exact: true })).toBeVisible();
    await expect(signed.getByText(SIGNATURE.name, { exact: true })).toBeVisible();

    // A fresh guest reads the same wall, so the message is stored and not only echoed back to its author.
    const reader = await newGuestContext(browser, clientIp);
    const readerPage = await reader.newPage();
    await readerPage.goto(invitation.path);
    await expect(
      readerPage
        .locator('[data-feature="guestbook"]')
        .getByText(SIGNATURE.message, { exact: true }),
    ).toBeVisible();

    await reader.close();
    await guest.close();
  });
});

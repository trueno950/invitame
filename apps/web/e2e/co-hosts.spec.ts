import type { Page } from "@playwright/test";

import {
  COLLABORATOR_COPY,
  COLLABORATOR_PERMISSION_LABELS,
  INVITATION_COPY,
} from "../lib/customer/copy.ts";
import { COLLABORATOR_PATHS } from "../lib/customer/collaboration.ts";
import { AFTER_SIGN_IN_COOKIE } from "../lib/server/single-use-flash.ts";
import {
  expect,
  newCustomerEmail,
  requestCode,
  signIn,
  submitCode,
  test,
} from "./support/customer.ts";
import {
  createPublishedInvitation,
  newGuestContext,
  type PublishedInvitation,
} from "./support/invitation-fixture.ts";
import { receiveCollaboratorInvitationLink, receiveLatestSignInCode } from "./support/mailpit.ts";

/**
 * The co-host invitation and its acceptance, proven through the browser (F12; S2.12, L17, L31, L36, F15).
 *
 * The owner invites a second address from the co-hosts screen with one permission, the API emails a single-use link, and
 * that link is what the person follows: while signed out it remembers the acceptance and sends them to the sign-in page,
 * and a link that cannot be one answers the one neutral refusal. The second case proves that the acceptance comes back
 * after the sign-in instead of being lost on the way.
 */

/** How long a server action's answer has to land on an owner page. */
const ACTION_TIMEOUT_MS = 30_000;

/** The one permission the owner grants: editing content, and nothing of the owner's own (L17.2). */
const GRANTED = COLLABORATOR_PERMISSION_LABELS.EDIT_CONTENT;

/** The path an acceptance token lives at, as the API's own message builds it (L17.3). */
const ACCEPTANCE_LINK = /\/colaboraciones\/aceptar\?token=[A-Za-z0-9_-]{22}$/;

interface InvitedCoHost {
  readonly invitation: PublishedInvitation;
  readonly inviteeEmail: string;
  /** The acceptance link the API delivered, read from the message itself. */
  readonly link: string;
}

/**
 * One invitation of the «Premium» package — the cheapest one that grants `CO_HOSTS` — whose owner has just invited a
 * second address with one permission, and the acceptance link that invitation's email carried (L17.1, L17.3).
 */
async function inviteCoHost(page: Page, customerEmail: string): Promise<InvitedCoHost> {
  await signIn(page, customerEmail);
  const invitation = await createPublishedInvitation(page, { packageName: "Premium" });
  // A second person of this test's own: its emails, user, and per-email quota belong to no other test.
  const inviteeEmail = newCustomerEmail();

  await page.goto(COLLABORATOR_PATHS.page(invitation.id));
  await page.getByLabel(COLLABORATOR_COPY.emailLabel).fill(inviteeEmail);
  // The chip is a real checkbox behind a label whose visible text is what a person presses (L17.2).
  await page.getByText(GRANTED, { exact: true }).click();
  await expect(page.getByRole("checkbox", { name: new RegExp(`^${GRANTED}$`) })).toBeChecked();
  await page.getByRole("button", { name: COLLABORATOR_COPY.inviteSubmit }).click();

  // The row of the person just invited is the stored state (the confirmation line itself is transient).
  await expect(page.getByText(inviteeEmail)).toBeVisible({ timeout: ACTION_TIMEOUT_MS });

  return {
    invitation,
    inviteeEmail,
    link: await receiveCollaboratorInvitationLink(inviteeEmail),
  };
}

// Each case creates and publishes its own invitation before it can prove anything, and one editor save is a
// full round trip through the web and its API: the budget is the journey, never a latency claim.
test.describe.configure({ timeout: 120_000 });

test.describe("co-host invitation", () => {
  test("emails the single-use acceptance link and remembers it across the sign-in, and a link that cannot be one answers the neutral refusal (F12; L17.1, L17.3)", async ({
    page,
    browser,
    clientIp,
    customerEmail,
  }) => {
    const { link } = await inviteCoHost(page, customerEmail);

    // The message carries exactly the route the acceptance lives at, with one token of the shape the API mints.
    expect(link).toMatch(ACCEPTANCE_LINK);

    // The recipient is signed out, so the link remembers the acceptance and sends them to the sign-in page.
    const invitee = await newGuestContext(browser, clientIp);
    const inviteePage = await invitee.newPage();
    await inviteePage.goto(link);
    await expect(inviteePage).toHaveURL(/\/ingresar$/);

    // The handle it kept is opaque, httpOnly, and scoped to the page that reads it after the sign-in (L17.3).
    const handle = (await invitee.cookies()).find((cookie) => cookie.name === AFTER_SIGN_IN_COOKIE);
    expect(handle, "the acceptance was remembered for after the sign-in").toBeDefined();
    expect(handle?.httpOnly).toBe(true);
    expect(handle?.path).toBe("/cuenta");

    // A link that cannot be an acceptance at all answers the same neutral sentence, without even offering the
    // button: it never says which of the reasons it was (L17.3).
    await inviteePage.goto("/colaboraciones/aceptar?token=no-es-un-token");
    await expect(inviteePage.getByText(COLLABORATOR_COPY.acceptRefused)).toBeVisible();
    await expect(
      inviteePage.getByRole("button", { name: COLLABORATOR_COPY.acceptSubmit }),
    ).toHaveCount(0);

    await invitee.close();
  });

  test("accepts the emailed link once signed in, and the granted permission decides what the shared invitation offers (F12; L17.3, L17.5)", async ({
    page,
    browser,
    clientIp,
    customerEmail,
  }) => {
    const { invitation, inviteeEmail, link } = await inviteCoHost(page, customerEmail);

    const invitee = await newGuestContext(browser, clientIp);
    const inviteePage = await invitee.newPage();
    // The recipient signs in with the product's own email code, then follows the emailed link, which is the only
    // route that carries the single-use token (L17.3).
    await requestCode(inviteePage, inviteeEmail);
    await submitCode(inviteePage, await receiveLatestSignInCode(inviteeEmail));
    await expect(inviteePage).toHaveURL("/cuenta");

    await inviteePage.goto(link);
    await inviteePage.getByRole("button", { name: COLLABORATOR_COPY.acceptSubmit }).click();

    // The acceptance lands on the shared invitation's editor, whose tabs are the stored effect of the grant (L17.5).
    await expect(inviteePage).toHaveURL(new RegExp(`/cuenta/invitaciones/${invitation.id}`), {
      timeout: ACTION_TIMEOUT_MS,
    });
    await expect(inviteePage.getByRole("tab", { name: /^Contenido/ })).toBeVisible();
    await expect(inviteePage.getByRole("tab", { name: /^Funciones/ })).toBeVisible();
    await expect(inviteePage.getByRole("tab", { name: /^Publicar/ })).toHaveCount(0);
    await expect(inviteePage.getByRole("tab", { name: /^Asistencia/ })).toHaveCount(0);

    // The list marks the row as another owner's invitation and opens it (L17.5).
    await inviteePage.goto("/cuenta/invitaciones");
    await expect(inviteePage.getByText(INVITATION_COPY.sharedBadge)).toBeVisible();
    await expect(
      inviteePage.getByRole("link", { name: INVITATION_COPY.sharedOpenLink, exact: true }),
    ).toHaveAttribute("href", `/cuenta/invitaciones/${invitation.id}`);

    // The owner's own screen reads that the person accepted (L17.3).
    await page.goto(COLLABORATOR_PATHS.page(invitation.id));
    await expect(page.getByText(/^Aceptó/u)).toBeVisible();

    // The link is single-use: pressing it again answers the one neutral refusal (L17.3).
    await inviteePage.goto(link);
    await inviteePage.getByRole("button", { name: COLLABORATOR_COPY.acceptSubmit }).click();
    await expect(inviteePage.getByText(COLLABORATOR_COPY.acceptRefused)).toBeVisible();

    await invitee.close();
  });

  test.describe("the return across the sign-in", () => {
    test("takes an invitee who opened the emailed link signed out back to the acceptance after signing in (F12; L17.3, L31)", async ({
      page,
      browser,
      clientIp,
      customerEmail,
    }) => {
      const { inviteeEmail, link } = await inviteCoHost(page, customerEmail);

      const invitee = await newGuestContext(browser, clientIp);
      const inviteePage = await invitee.newPage();
      await inviteePage.goto(link);
      await expect(inviteePage).toHaveURL(/\/ingresar$/);

      await requestCode(inviteePage, inviteeEmail);
      await submitCode(inviteePage, await receiveLatestSignInCode(inviteeEmail));
      await expect(inviteePage).toHaveURL(/\/colaboraciones\/aceptar\?token=/);

      await invitee.close();
    });
  });
});

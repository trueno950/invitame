import { redirect } from "next/navigation";

import { chooserAddress } from "../../../../lib/customer/template-steps.ts";

/**
 * The old account address of the chooser (odd/tasks/start-without-account.md; S2): deciding, the chooser moved to the
 * public `/crear`, so this page answers a redirect to the same choice and keeps the whole query string. An old link, a
 * bookmark, and the account's own buttons all keep working, and a create the API refused still lands on step 3 with its
 * selection and its error code. No catalog is read here: the target page resolves every parameter itself.
 */
export default async function LegacyNewInvitationPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  redirect(chooserAddress(await searchParams));
}

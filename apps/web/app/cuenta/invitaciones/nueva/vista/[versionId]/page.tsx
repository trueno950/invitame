import { redirect } from "next/navigation";

import { previewAddress } from "../../../../../../lib/customer/template-steps.ts";

/**
 * The old account address of the full sample (odd/tasks/start-without-account.md; S2): «Ver completa» now opens the
 * public `/crear/vista/<versionId>`, so this page redirects there and keeps the whole query string. The target page
 * decides whether the version is still published and answers its own friendly notice when it is not.
 */
export default async function LegacyTemplatePreviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ versionId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ versionId }, query] = await Promise.all([params, searchParams]);

  redirect(previewAddress(versionId, query));
}

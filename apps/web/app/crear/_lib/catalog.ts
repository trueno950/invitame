import "server-only";

import { ApiClientError } from "../../../lib/server/api-client.ts";
import { getWebServerConfig } from "../../../lib/server/config.ts";
import {
  createPublicChooserCatalogClient,
  type PublicChooserCatalog,
} from "../../../lib/server/public-chooser-api.ts";
import { errorClass } from "../../../lib/server/server-log.ts";

/**
 * The catalog of the public chooser (odd/tasks/start-without-account.md; S2, S3). Both pages of `/crear` read it
 * through the anonymous client, so a signed-in customer and a visitor without a session see exactly the same
 * templates and packages, and the page never turns an ended session into a redirect to sign in.
 *
 * A chooser must never break because the catalog is down: both reads failing, or either one, answers `undefined` and
 * the page shows its own unavailable notice with a retry. The failure leaves one structured line — the error class,
 * the client's failure kind, and the class of the cause, never a message or a body, because either could carry
 * personal data. It is an operational log, not an audit trail.
 */
export const CHOOSER_CATALOG_READ_FAILED = "chooser_catalog_read_failed";

export async function chooserCatalog(): Promise<PublicChooserCatalog | undefined> {
  try {
    const client = createPublicChooserCatalogClient({ config: getWebServerConfig() });
    const [templates, packages] = await Promise.all([
      client.listTemplates(),
      client.listPackages(),
    ]);

    return { templates, packages };
  } catch (error) {
    console.error(
      JSON.stringify({
        event: CHOOSER_CATALOG_READ_FAILED,
        error: errorClass(error),
        ...(error instanceof ApiClientError ? { kind: error.kind } : {}),
        ...(error instanceof Error && error.cause !== undefined
          ? { cause: errorClass(error.cause) }
          : {}),
      }),
    );
    return undefined;
  }
}

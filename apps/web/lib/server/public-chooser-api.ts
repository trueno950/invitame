import { ApiClientError, type ApiClientOptions, sendApiRequest } from "./api-client.ts";
import {
  type CreatorPackage,
  type CreatorTemplate,
  parseCreatorPackages,
  parseCreatorTemplates,
} from "./invitations-api.ts";

/**
 * The web server's client of the public chooser's catalog (odd/tasks/start-without-account.md; S2, S3). A visitor
 * without a session picks the occasion, the design, the palette, and the package, so the chooser reads the catalog
 * anonymously: this client sends no cookie at all — not even one the browser happened to send with the page request —
 * and keeps only the web-to-API proxy secret, reusing the request primitive of the signed-in clients.
 *
 * The API answers the creator reads' shape minus the published version `schema`, which a chooser never reads, so both
 * answers are parsed with `parseCreatorTemplates` and `parseCreatorPackages`: the signed-in and the anonymous address
 * share one contract, and a body that breaks it is refused whole. `configuration` still travels, because the sample of
 * each design renders from it.
 *
 * This module deliberately has no `server-only` marker, so `node --test` can prove the mapping; the wiring that
 * imports it is the `/crear` pages, which are server components.
 */

const TEMPLATES_PATH = "/public/catalog/chooser/templates";
const PACKAGES_PATH = "/public/catalog/chooser/packages";

const isSuccess = (status: number): boolean => status >= 200 && status < 300;

/** The two lists one chooser render needs, read from the same anonymous contract. */
export interface PublicChooserCatalog {
  readonly templates: readonly CreatorTemplate[];
  readonly packages: readonly CreatorPackage[];
}

export interface PublicChooserCatalogClient {
  /** `GET /public/catalog/chooser/templates`: published templates with their published version (S3). */
  listTemplates(): Promise<CreatorTemplate[]>;
  /** `GET /public/catalog/chooser/packages`: active packages with the id the create form submits (S3). */
  listPackages(): Promise<CreatorPackage[]>;
}

/** A stateless client of the public chooser's catalog: no cookie, no cache, and nothing stored. */
export function createPublicChooserCatalogClient(
  options: ApiClientOptions,
): PublicChooserCatalogClient {
  async function read<T>(
    path: string,
    parse: (value: unknown) => T[] | undefined,
  ): Promise<T[]> {
    const { status, text } = await sendApiRequest(
      options,
      { method: "GET", path },
      isSuccess,
    );

    if (!isSuccess(status)) {
      throw new ApiClientError(status >= 500 ? "unavailable" : "rejected", status);
    }

    let payload: unknown;
    try {
      payload = JSON.parse(text ?? "");
    } catch {
      payload = undefined;
    }

    const parsed = parse(payload);

    if (parsed === undefined) {
      throw new ApiClientError("invalid-response", status);
    }
    return parsed;
  }

  return {
    listTemplates: () => read(TEMPLATES_PATH, parseCreatorTemplates),
    listPackages: () => read(PACKAGES_PATH, parseCreatorPackages),
  };
}

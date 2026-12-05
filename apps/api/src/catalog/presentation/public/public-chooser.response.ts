import type {
  CreatorPackageSummary,
  CreatorTemplateSummary,
} from "../../application/public/catalog-public-reader";

// The stable REST shapes of the public chooser's catalog read (S3). A visitor without a session chooses the
// occasion, the design, the palette, and the package, so these shapes carry exactly what the chooser renders and
// what the create form submits, and nothing an owner, a lifecycle status, an audit trail, or a timestamp owns:
//   - the templates answer the published version id (the create form's `templateVersionId`), the renderer
//     identity, and the stored `configuration` snapshot the web draws its sample from, plus the display names;
//   - the packages answer the id (the create form's `packageId`), the display data, the included feature keys, the
//     price in force, and how many days a published invitation of the package stays live.
// They deliberately keep the creator reads' shape (`GET /catalog/templates` and `GET /catalog/packages`), so the
// web parses both with one parser and the chooser can move between the signed-in and the anonymous address
// without a second contract. The one creator field left out is the version's `schema`: the chooser's sample
// renders from `configuration` and never reads a version schema, and `parseCreatorTemplate` does not require it
// (the schema a draft is validated against comes from the invitation's own read, pinned to its version). The
// package's `durationDays` is the one field the chooser adds: the plan step and the comparison table state each
// plan's duration, which a creator-facing read does not need.

/** The stable REST shape of one template the public chooser offers (S3). */
export interface PublicChooserTemplateResponse {
  id: string;
  key: string;
  name: string;
  description: string | null;
  category: { key: string; name: string };
  publishedVersion: {
    /** The value the create form submits: a PUBLISHED version whose template is PUBLISHED too (S3). */
    id: string;
    version: number;
    componentKey: string;
    /** The stored configuration snapshot, so the chooser previews the template as published (S3). */
    configuration: unknown;
  };
}

/** The stable REST shape of one package the public chooser offers (S3). */
export interface PublicChooserPackageResponse {
  /** The value the create form submits: an ACTIVE package (S3). */
  id: string;
  key: string;
  name: string;
  description: string | null;
  currentPrice: { amountMinor: number; currency: string } | null;
  includedFeatureKeys: string[];
  /**
   * How many days a published invitation of this package stays live (S6), so the chooser can state each plan's
   * duration (30, 90, or 180 days in the current catalog) without a second read.
   */
  durationDays: number;
}

/** One published template, projected to the chooser's own fields. */
export function toPublicChooserTemplateResponse(
  stored: CreatorTemplateSummary,
): PublicChooserTemplateResponse {
  return {
    id: stored.id,
    key: stored.key,
    name: stored.name,
    description: stored.description,
    // Fresh objects: the application contract owns its nested values, a REST body owns its own.
    category: { key: stored.category.key, name: stored.category.name },
    publishedVersion: {
      id: stored.publishedVersion.id,
      version: stored.publishedVersion.version,
      componentKey: stored.publishedVersion.componentKey,
      configuration: stored.publishedVersion.configuration,
    },
  };
}

/** One active package, projected to the chooser's own fields. */
export function toPublicChooserPackageResponse(
  stored: CreatorPackageSummary,
): PublicChooserPackageResponse {
  return {
    id: stored.id,
    key: stored.key,
    name: stored.name,
    description: stored.description,
    currentPrice: stored.currentPrice
      ? { amountMinor: stored.currentPrice.amountMinor, currency: stored.currentPrice.currency }
      : null,
    // A copy: the contract's list is `readonly`, the REST body is an ordinary array.
    includedFeatureKeys: [...stored.includedFeatureKeys],
    durationDays: stored.durationDays,
  };
}

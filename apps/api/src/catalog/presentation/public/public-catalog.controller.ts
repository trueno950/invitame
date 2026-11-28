import { Controller, Get, Inject } from "@nestjs/common";

import { Public } from "../../../auth/access-control/access-control";
import {
  CATALOG_PUBLIC_READER,
  type CatalogPublicReader,
} from "../../application/public/catalog-public-reader";
import {
  type PublicChooserPackageResponse,
  type PublicChooserTemplateResponse,
  toPublicChooserPackageResponse,
  toPublicChooserTemplateResponse,
} from "./public-chooser.response";
import {
  type PublicCatalogPackageResponse,
  toPublicCatalogPackageResponse,
} from "./public-catalog.response";

/**
 * The landing's price list (T4; S4): the packages an administrator may sell, with their current MXN prices. It is
 * `@Public()` on purpose: the landing is the anonymous front page, so a visitor has no session and the guard must
 * not read one. The path sits under `public/`, outside `/catalog/*` (a signed-in customer's reads) and outside
 * `/admin/catalog/*` (the administration), so it can collide with neither.
 *
 * The read goes through the catalog's own public application contract (module-template.md), which already answers
 * ACTIVE packages ordered by key, each with the feature keys it includes and its price in force. What this
 * presentation layer adds is the anonymous projection: no id, status, duration, or timestamp.
 *
 * The same controller also serves the public chooser's catalog (`chooser/templates` and `chooser/packages`, S3):
 * a visitor without a session picks the occasion, the design, the palette, and the package there, and the account
 * is asked for only at «Crear mi invitación». Those two reads reuse the creator reads' application methods, so
 * the selection rule (a PUBLISHED template with a renderable PUBLISHED version, an ACTIVE package) has one
 * implementation, and they answer the creator shape minus the version `schema`, which a chooser never reads.
 */
@Controller("public/catalog")
@Public()
export class PublicCatalogController {
  constructor(@Inject(CATALOG_PUBLIC_READER) private readonly catalog: CatalogPublicReader) {}

  /** Only ACTIVE packages, ordered by key, each with its MXN price in force or null (S4). */
  @Get("packages")
  async listPackages(): Promise<PublicCatalogPackageResponse[]> {
    return (await this.catalog.listActivePackages()).map(toPublicCatalogPackageResponse);
  }

  /**
   * The templates the public chooser offers (S3): only a PUBLISHED template with a PUBLISHED version the API can
   * still render, ordered by key, each with the published version id the create form submits. `chooser/` keeps the
   * path apart from the landing's `packages` read above, which deliberately answers no id.
   */
  @Get("chooser/templates")
  async listChooserTemplates(): Promise<PublicChooserTemplateResponse[]> {
    return (await this.catalog.listPublishedTemplates()).map(toPublicChooserTemplateResponse);
  }

  /**
   * The packages the public chooser offers (S3): only an ACTIVE package, ordered by key, each with the id the
   * create form submits, its included feature keys, and its price in force.
   */
  @Get("chooser/packages")
  async listChooserPackages(): Promise<PublicChooserPackageResponse[]> {
    return (await this.catalog.listActivePackages()).map(toPublicChooserPackageResponse);
  }
}

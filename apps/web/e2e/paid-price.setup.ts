import {
  CATALOG_NOTICE_COPY,
  CATALOG_TABLE_COPY,
  PACKAGE_COPY,
} from "../lib/admin/catalog/copy.ts";
import { enrollOn, expect, test as setup } from "./support/administrator.ts";
import { PAID_PACKAGE } from "./support/payment-provider.ts";

/**
 * What the deployment that charges needs before anyone can pay in it (launch-readiness S11): a price, which only an
 * administrator sets and only in the panel. Setting the same price again changes nothing, so the paid journeys can run
 * any number of times against one database.
 */

setup.setTimeout(90_000);

setup("an administrator prices the plan the paid journeys buy", async ({ page, administrator }) => {
  await enrollOn(page, administrator);

  await page.goto("/admin/catalogo/paquetes");
  await page
    .getByRole("link", { name: `${CATALOG_TABLE_COPY.edit} ${PAID_PACKAGE.name}`, exact: true })
    .click();
  await page.getByLabel(PACKAGE_COPY.priceLabel).fill(String(PAID_PACKAGE.pesos));
  await page.getByRole("button", { name: PACKAGE_COPY.priceSave }).click();

  await expect(page.getByText(CATALOG_NOTICE_COPY["price-saved"])).toBeVisible();
});

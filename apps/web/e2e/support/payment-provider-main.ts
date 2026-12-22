import { PAYMENT_PROVIDER_PORT } from "./environment.ts";
import { createPaymentProviderServer } from "./payment-provider-server.ts";

// The payment provider as the harness process that `playwright.config.ts` starts (see `payment-provider-server.ts`). The
// two credentials are random per run and shared only with the API that charges.
const { MERCADOPAGO_ACCESS_TOKEN: accessToken, MERCADOPAGO_WEBHOOK_SECRET: webhookSecret } =
  process.env;

if (!accessToken || !webhookSecret) {
  throw new Error("The harness provider requires the credentials the API under test was given.");
}

createPaymentProviderServer({ accessToken, webhookSecret }).listen(
  PAYMENT_PROVIDER_PORT,
  "127.0.0.1",
);

import { Logger, Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

import {
  CATALOG_PUBLIC_READER,
  type CatalogPublicContract,
} from "../catalog/application/public/catalog-public-reader";
import { CatalogModule } from "../catalog/catalog.module";
import { CollaboratorsModule } from "../collaborators/collaborators.module";
import {
  PAYMENTS_MODE,
  type PaymentsEnvironment,
  type RuntimeEnvironment,
} from "../config/environment";
import { PrismaService } from "../database/prisma.service";
import { INVITATION_FUNNEL_PAYMENT_READER } from "../invitations/application/admin-analytics";
import { INVITATION_PAYMENT_READER } from "../invitations/application/invitation-payment-summary";
import { INVITATION_PAYMENT_GATE } from "../invitations/application/invitation-payment-gate";
import { GetAdminPaymentDetailUseCase } from "./application/admin-payment-detail.use-cases";
import {
  ADMIN_PAYMENT_DETAIL_READER,
  PAYMENT_REFUND_REPOSITORY,
  PAYMENT_REPOSITORY,
} from "./application/payment.repository";
import {
  EmitSimulatedPaymentUseCase,
  GetInvitationPaymentUseCase,
  StartCheckoutUseCase,
} from "./application/payment.use-cases";
import { PAYMENT_CATALOG } from "./application/payment-catalog";
import {
  ConfirmInvitationPaymentUseCase,
  LookUpPaymentUseCase,
  type PaymentReport,
} from "./application/payment-lookup.use-cases";
import { PAYMENT_PROVIDER, type PaymentProvider } from "./application/payment-provider.port";
import { HandlePaymentWebhookUseCase } from "./application/payment-webhook.use-case";
import { PAYMENTS_MODE_TOKEN, type PaymentsModeSetting } from "./application/payments-mode";
import { ListAdminPaymentsUseCase, RefundPaymentUseCase } from "./application/refund.use-cases";
import { CatalogPaymentPrices } from "./infrastructure/catalog-payment-prices";
import { DisabledPaymentProvider } from "./infrastructure/disabled-payment-provider";
import { MercadoPagoPaymentProvider } from "./infrastructure/mercadopago-payment-provider";
import { PaymentGate } from "./infrastructure/payment-gate";
import { PrismaInvitationFunnelReader } from "./infrastructure/prisma-invitation-funnel-reader";
import { PrismaInvitationPaymentReader } from "./infrastructure/prisma-invitation-payment-reader";
import { PrismaPaymentRepository } from "./infrastructure/prisma-payment.repository";
import { SimulatedPaymentProvider } from "./infrastructure/simulated-payment-provider";
import { AdminPaymentsController } from "./presentation/admin-payments.controller";
import { InvitationPaymentsController } from "./presentation/invitation-payments.controller";
import { PaymentsController } from "./presentation/payments.controller";

/**
 * The provider adapter of the validated mode (M7 S4; Mercado Pago T1). `free` binds an adapter that refuses to charge,
 * `simulated` binds the development provider with its validated secret and return origin, and `mercadopago` binds the
 * real provider with its validated credentials and origins. Nothing else in the application branches on the mode.
 */
function createPaymentProvider(payments: PaymentsEnvironment): PaymentProvider {
  switch (payments.mode) {
    case PAYMENTS_MODE.FREE:
      return new DisabledPaymentProvider();
    case PAYMENTS_MODE.SIMULATED:
      return new SimulatedPaymentProvider({
        secret: payments.secret,
        returnBaseUrl: payments.returnBaseUrl,
      });
    case PAYMENTS_MODE.MERCADOPAGO:
      return new MercadoPagoPaymentProvider({
        accessToken: payments.accessToken,
        webhookSecret: payments.webhookSecret,
        // Checkout Pro returns the browser to the web's own return page, under the invitation it pays for.
        returnBaseUrl: payments.returnBaseUrl,
        webhookBaseUrl: payments.webhookBaseUrl,
        apiBaseUrl: payments.apiBaseUrl,
      });
  }
}

const logger = new Logger("Payments");

/** An approval that pays nothing waits for a person, so it is an error; what a lookup found is only worth counting. */
function logPaymentReport(report: PaymentReport): void {
  if (report.event === "payment-approval-not-applied") {
    logger.error(report);
    return;
  }

  logger.log(report);
}

/**
 * Checkout and payments (M7 S1, S3, S4): the `Payment`/`PaymentEvent` persistence port and its Prisma adapter, the
 * provider port and the adapters the mode selects, the catalog price read through the catalog's public contract, the
 * publication gate the invitations module asks (it exports `INVITATION_PAYMENT_GATE`), the owner routes at
 * `/invitations/:id/checkout`, `/payment`, and `/payment/confirm`, the public webhook plus the development emit under
 * `/payments`, and the administrator refund routes under `/admin/payments` (T2, S3). The module owns no invitation
 * table logic of its own beyond the owner-scoped reads its adapter runs, which is the same rule the media module
 * follows: the owner travels in the query (A4, S9).
 *
 * The gate lives here because the payments module owns the entitlement rule, and the invitations module imports this
 * module instead of binding an adapter of its own — the one seam Milestone 5 left for exactly this (S3).
 */
@Module({
  // `CollaboratorsModule` provides the guard the owner's payment routes declare and the one resolver it consults (F12;
  // L17.4). Paying is owner-only and never grantable, so each of those routes declares `@InvitationOwnerOnly()`.
  imports: [CatalogModule, CollaboratorsModule],
  controllers: [InvitationPaymentsController, PaymentsController, AdminPaymentsController],
  providers: [
    {
      provide: PAYMENTS_MODE_TOKEN,
      inject: [ConfigService],
      useFactory: (config: ConfigService<RuntimeEnvironment, true>): PaymentsModeSetting =>
        config.get("PAYMENTS", { infer: true }).mode,
    },
    {
      provide: PAYMENT_PROVIDER,
      inject: [ConfigService],
      useFactory: (config: ConfigService<RuntimeEnvironment, true>): PaymentProvider =>
        createPaymentProvider(config.get("PAYMENTS", { infer: true })),
    },
    {
      provide: PAYMENT_REPOSITORY,
      inject: [PrismaService],
      useFactory: (prisma: PrismaService) => new PrismaPaymentRepository(prisma),
    },
    {
      // The administrator refund port (T2, S3): the same adapter, bound separately so no owner-scoped use case can
      // reach the global paid read or the first-publication history by accident. The adapter is stateless.
      provide: PAYMENT_REFUND_REPOSITORY,
      inject: [PrismaService],
      useFactory: (prisma: PrismaService) => new PrismaPaymentRepository(prisma),
    },
    {
      // The administrator's payment detail read (M9 T7; S4): a global read by payment id, bound apart from every
      // owner-scoped port so no owner use case can reach a payment it does not own. The adapter is stateless.
      provide: ADMIN_PAYMENT_DETAIL_READER,
      inject: [PrismaService],
      useFactory: (prisma: PrismaService) => new PrismaPaymentRepository(prisma),
    },
    {
      // The payment facet of the administrator's invitation status view (M9 T2; S1): the invitations module declares
      // the port and this module implements it, so the status view reads no payment table. Separate from every other
      // payment port, because it answers summaries and never a provider datum.
      provide: INVITATION_PAYMENT_READER,
      inject: [PrismaService],
      useFactory: (prisma: PrismaService) => new PrismaInvitationPaymentReader(prisma),
    },
    {
      // The payment steps of the administrator's purchase funnel (M9 T11; S2): the invitations module declares the port
      // and this module implements it in one batched read of the window, so the funnel reads no payment table.
      provide: INVITATION_FUNNEL_PAYMENT_READER,
      inject: [PrismaService],
      useFactory: (prisma: PrismaService) => new PrismaInvitationFunnelReader(prisma),
    },
    {
      provide: PAYMENT_CATALOG,
      inject: [CATALOG_PUBLIC_READER],
      useFactory: (catalog: CatalogPublicContract) => new CatalogPaymentPrices(catalog),
    },
    {
      provide: HandlePaymentWebhookUseCase,
      inject: [PAYMENT_REPOSITORY, PAYMENT_PROVIDER],
      useFactory: (payments: PrismaPaymentRepository, provider: PaymentProvider) =>
        new HandlePaymentWebhookUseCase(payments, provider, logPaymentReport),
    },
    {
      provide: LookUpPaymentUseCase,
      inject: [PAYMENT_REPOSITORY, PAYMENT_PROVIDER],
      useFactory: (payments: PrismaPaymentRepository, provider: PaymentProvider) =>
        new LookUpPaymentUseCase(payments, provider, logPaymentReport),
    },
    {
      provide: ConfirmInvitationPaymentUseCase,
      inject: [PAYMENT_REPOSITORY, LookUpPaymentUseCase, GetInvitationPaymentUseCase],
      useFactory: (
        payments: PrismaPaymentRepository,
        lookUp: LookUpPaymentUseCase,
        read: GetInvitationPaymentUseCase,
      ) => new ConfirmInvitationPaymentUseCase(payments, lookUp, read),
    },
    {
      provide: StartCheckoutUseCase,
      inject: [
        PAYMENT_REPOSITORY,
        PAYMENT_CATALOG,
        PAYMENT_PROVIDER,
        PAYMENTS_MODE_TOKEN,
        LookUpPaymentUseCase,
      ],
      useFactory: (
        payments: PrismaPaymentRepository,
        catalog: CatalogPaymentPrices,
        provider: PaymentProvider,
        mode: PaymentsModeSetting,
        lookUp: LookUpPaymentUseCase,
      ) => new StartCheckoutUseCase(payments, catalog, provider, mode, lookUp),
    },
    {
      provide: GetInvitationPaymentUseCase,
      inject: [PAYMENT_REPOSITORY, PAYMENT_CATALOG, PAYMENTS_MODE_TOKEN],
      useFactory: (
        payments: PrismaPaymentRepository,
        catalog: CatalogPaymentPrices,
        mode: PaymentsModeSetting,
      ) => new GetInvitationPaymentUseCase(payments, catalog, mode),
    },
    {
      provide: EmitSimulatedPaymentUseCase,
      inject: [
        PAYMENT_REPOSITORY,
        PAYMENT_PROVIDER,
        PAYMENTS_MODE_TOKEN,
        HandlePaymentWebhookUseCase,
      ],
      useFactory: (
        payments: PrismaPaymentRepository,
        provider: PaymentProvider,
        mode: PaymentsModeSetting,
        webhook: HandlePaymentWebhookUseCase,
      ) => new EmitSimulatedPaymentUseCase(payments, provider, mode, webhook),
    },
    {
      provide: RefundPaymentUseCase,
      inject: [PAYMENT_REFUND_REPOSITORY, PAYMENT_PROVIDER],
      useFactory: (payments: PrismaPaymentRepository, provider: PaymentProvider) =>
        new RefundPaymentUseCase(payments, provider),
    },
    {
      provide: ListAdminPaymentsUseCase,
      inject: [PAYMENT_REFUND_REPOSITORY],
      useFactory: (payments: PrismaPaymentRepository) => new ListAdminPaymentsUseCase(payments),
    },
    {
      provide: GetAdminPaymentDetailUseCase,
      inject: [ADMIN_PAYMENT_DETAIL_READER],
      useFactory: (payments: PrismaPaymentRepository) => new GetAdminPaymentDetailUseCase(payments),
    },
    {
      provide: INVITATION_PAYMENT_GATE,
      inject: [PAYMENTS_MODE_TOKEN, PAYMENT_CATALOG, PAYMENT_REPOSITORY],
      useFactory: (
        mode: PaymentsModeSetting,
        catalog: CatalogPaymentPrices,
        payments: PrismaPaymentRepository,
      ) => new PaymentGate(mode, catalog, payments),
    },
  ],
  exports: [INVITATION_PAYMENT_GATE, INVITATION_PAYMENT_READER, INVITATION_FUNNEL_PAYMENT_READER],
})
export class PaymentsModule {}

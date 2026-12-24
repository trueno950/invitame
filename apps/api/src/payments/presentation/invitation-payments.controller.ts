import {
  Controller,
  Get,
  HttpCode,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from "@nestjs/common";

import {
  InvitationAccessGuard,
  InvitationOwnerOnly,
  InvitationRouteIdIsUuid,
} from "../../collaborators/presentation/invitation-access.guard";
import { InvitationOwnerId } from "../../collaborators/presentation/invitation-scope";
import {
  GetInvitationPaymentUseCase,
  StartCheckoutUseCase,
} from "../application/payment.use-cases";
import { ConfirmInvitationPaymentUseCase } from "../application/payment-lookup.use-cases";
import {
  type CheckoutResponse,
  type InvitationPaymentResponse,
  mapPaymentError,
  paymentInvitationNotFound,
  toCheckoutResponse,
  toInvitationPaymentResponse,
} from "./payment.response";

const INVITATION_ID = new ParseUUIDPipe();

/**
 * The owner's payment routes (M7 S4). No `@Public()`: the global guard requires an active session, and the owner is
 * only ever `@SessionUserId()` — never the path, the query, or the body (S9). Another customer's invitation answers
 * the same 404 as an unknown one (A4). `POST /invitations/:id/checkout` answers 200 and not 201, because a repeated
 * checkout resumes the same pending payment instead of creating a second resource (S4).
 *
 * - `POST /invitations/:id/checkout`: 200 `{ paymentId, redirectUrl, amountMinor, currency }`; 409
 *   `PAYMENTS_DISABLED` in free mode, `PAYMENT_NOT_REQUIRED` for a zero price, `PAYMENT_PRICE_UNAVAILABLE` when the
 *   catalog cannot price the package, `PAYMENT_ALREADY_PAID`, `PAYMENT_IN_REVIEW` while the provider reviews an earlier
 *   payment, `PAYMENT_REFUND_PENDING` while one is being returned, `INVITATION_PACKAGE_LOCKED_BY_PAYMENT`, or
 *   `INVITATION_NOT_EDITABLE` for an archived invitation; 503 `PAYMENT_PROVIDER_UNAVAILABLE`.
 * - `GET /invitations/:id/payment`: 200 `{ paymentRequired, status, amountMinor, currency, paidAt, refundRequestedAt }`.
 * - `POST /invitations/:id/payment/confirm`: the same answer after asking the provider about a payment that is not
 *   confirmed yet (launch-readiness S12); a refused one reads `pending` while another attempt is in review (S15). A
 *   provider that does not answer changes nothing, so this never fails for it.
 */
@Controller("invitations")
@UseGuards(InvitationAccessGuard)
@InvitationRouteIdIsUuid()
export class InvitationPaymentsController {
  constructor(
    @Inject(StartCheckoutUseCase) private readonly checkout: StartCheckoutUseCase,
    @Inject(GetInvitationPaymentUseCase)
    private readonly readPayment: GetInvitationPaymentUseCase,
    @Inject(ConfirmInvitationPaymentUseCase)
    private readonly confirmPayment: ConfirmInvitationPaymentUseCase,
  ) {}

  @Post(":id/checkout")
  @HttpCode(200)
  @InvitationOwnerOnly()
  async startCheckout(
    @InvitationOwnerId() ownerId: string,
    @Param("id", INVITATION_ID) id: string,
  ): Promise<CheckoutResponse> {
    try {
      const result = await this.checkout.execute({ ownerId: ownerId, invitationId: id });

      return toCheckoutResponse(result ?? paymentInvitationNotFound());
    } catch (error) {
      return mapPaymentError(error);
    }
  }

  @Get(":id/payment")
  @InvitationOwnerOnly()
  async read(
    @InvitationOwnerId() ownerId: string,
    @Param("id", INVITATION_ID) id: string,
  ): Promise<InvitationPaymentResponse> {
    const status = await this.readPayment.execute({ ownerId: ownerId, invitationId: id });

    return toInvitationPaymentResponse(status ?? paymentInvitationNotFound());
  }

  @Post(":id/payment/confirm")
  @HttpCode(200)
  @InvitationOwnerOnly()
  async confirm(
    @InvitationOwnerId() ownerId: string,
    @Param("id", INVITATION_ID) id: string,
  ): Promise<InvitationPaymentResponse> {
    const status = await this.confirmPayment.execute({ ownerId, invitationId: id });

    return toInvitationPaymentResponse(status ?? paymentInvitationNotFound());
  }
}

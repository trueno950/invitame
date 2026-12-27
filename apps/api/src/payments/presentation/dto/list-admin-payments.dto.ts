import { Type } from "class-transformer";
import { IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from "class-validator";

import { PAYMENT_STATUS, type PaymentStatus } from "../../domain/payment";

// The query of the administrator's list of payments (T2, S3; launch-readiness S18). Every parameter is optional and
// bounded, so the read stays bounded even when the query omits them, and the global ValidationPipe answers 400 for
// anything else. The bounds are those of the administrator's invitation search, which pages the same way.

export const ADMIN_PAYMENT_DEFAULT_LIMIT = 20;
export const ADMIN_PAYMENT_MAX_LIMIT = 50;

/** The widest slug prefix: an invitation slug is at most 60 characters, so a longer prefix matches nothing. */
export const ADMIN_PAYMENT_SLUG_MAX_LENGTH = 60;

/** The longest cursor this API writes; a longer value cannot be one of its own. */
export const ADMIN_PAYMENT_CURSOR_MAX_LENGTH = 200;

export class ListAdminPaymentsDto {
  @IsOptional()
  @IsString()
  @MaxLength(ADMIN_PAYMENT_SLUG_MAX_LENGTH)
  slug?: string;

  @IsOptional()
  @IsIn(Object.values(PAYMENT_STATUS))
  status?: PaymentStatus;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(ADMIN_PAYMENT_MAX_LIMIT)
  limit: number = ADMIN_PAYMENT_DEFAULT_LIMIT;

  @IsOptional()
  @IsString()
  @MaxLength(ADMIN_PAYMENT_CURSOR_MAX_LENGTH)
  cursor?: string;
}

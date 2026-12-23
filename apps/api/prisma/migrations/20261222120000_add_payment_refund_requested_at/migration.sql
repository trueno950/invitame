-- The refund claim belongs to one payment and not to its whole invitation (launch-readiness S14): one nullable column,
-- the claims stored so far copied into it, and the check that only a payment that was paid carries one. Nothing is
-- deleted and no existing column is rewritten.

-- AlterTable
ALTER TABLE "Payment" ADD COLUMN "refundRequestedAt" TIMESTAMPTZ(6);

-- Until now a claim closed the whole invitation: none of its payments could publish it. The copy keeps that true for
-- each one that is still `paid`; without it, such a payment would read as one that stands while publishing still refuses
-- the invitation. That includes a payment made after a confirmed refund, which nobody asked to return: the list of the
-- administrator offers to send its refund, and once that is confirmed the customer can pay again and publish.
UPDATE "Payment" AS p
SET "refundRequestedAt" = i."refundRequestedAt"
FROM "Invitation" AS i
WHERE i."id" = p."invitationId"
  AND i."refundRequestedAt" IS NOT NULL
  AND p."status" = 'paid';

-- A refund is asked only for a payment that was paid, and its claim stays once the money went back. Compared through
-- the text form, like "Payment_paidAt_matches_status".
ALTER TABLE "Payment"
ADD CONSTRAINT "Payment_refundRequestedAt_when_paid"
CHECK ("refundRequestedAt" IS NULL OR "status"::text IN ('paid', 'refunded'));

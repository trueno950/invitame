import type { Metadata } from "next";

import { LEGAL_COPY } from "../../lib/legal/copy.ts";
import { LegalDocument } from "../../lib/legal/document.tsx";

export const metadata: Metadata = {
  title: LEGAL_COPY.refund.metadata.title,
  description: LEGAL_COPY.refund.metadata.description,
};

/**
 * `/reembolsos`: the draft refund policy (odd/tasks/launch-readiness.md; S3). Its main rule repeats the
 * landing FAQ answer word for word. It is indexable and renders as a static server component: no
 * session, no API call, no client JavaScript.
 */
export default function RefundPage() {
  return <LegalDocument current="refund" page={LEGAL_COPY.refund} />;
}

import type { Metadata } from "next";

import { LEGAL_COPY } from "../../lib/legal/copy.ts";
import { LegalDocument } from "../../lib/legal/document.tsx";

export const metadata: Metadata = {
  title: LEGAL_COPY.terms.metadata.title,
  description: LEGAL_COPY.terms.metadata.description,
};

/**
 * `/terminos`: the draft terms and conditions (odd/tasks/launch-readiness.md; S3). It is indexable and
 * renders as a static server component: no session, no API call, no client JavaScript.
 */
export default function TermsPage() {
  return <LegalDocument current="terms" page={LEGAL_COPY.terms} />;
}

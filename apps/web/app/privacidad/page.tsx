import type { Metadata } from "next";

import { LEGAL_COPY } from "../../lib/legal/copy.ts";
import { LegalDocument } from "../../lib/legal/document.tsx";

export const metadata: Metadata = {
  title: LEGAL_COPY.privacy.metadata.title,
  description: LEGAL_COPY.privacy.metadata.description,
};

/**
 * `/privacidad`: the draft privacy notice (odd/tasks/launch-readiness.md; S3). It is indexable, so a
 * customer or a payment provider can find it, and it renders as a static server component: no session,
 * no API call, no client JavaScript.
 */
export default function PrivacyPage() {
  return <LegalDocument current="privacy" page={LEGAL_COPY.privacy} />;
}

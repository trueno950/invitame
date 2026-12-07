import { registerInvitationSkinProof } from "./support/invitation-skin-proof.ts";
import { XV_EDITORIAL_SKIN } from "./support/invitation-skins.ts";

/**
 * The browser proof of «Editorial de lujo» (feature-assurance S3, S5): the XV años magazine spread, the third content
 * schema and the second skin of the features block. The proof itself lives in `support/invitation-skin-proof.ts`, so the
 * four paths share one set of assertions.
 */
registerInvitationSkinProof(XV_EDITORIAL_SKIN);

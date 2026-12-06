import { registerInvitationSkinProof } from "./support/invitation-skin-proof.ts";
import { WEDDING_STATIONERY_SKIN } from "./support/invitation-skins.ts";

/**
 * The browser proof of «Papelería en capas» (feature-assurance S3, S5): the wedding suite's paper inserts, which render
 * the shared features block with their own skin, the reverse of the default line's markup. The proof itself lives in
 * `support/invitation-skin-proof.ts`, so the four paths share one set of assertions.
 */
registerInvitationSkinProof(WEDDING_STATIONERY_SKIN);

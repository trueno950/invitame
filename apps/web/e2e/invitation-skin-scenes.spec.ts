import { registerInvitationSkinProof } from "./support/invitation-skin-proof.ts";
import { WEDDING_SCENES_SKIN } from "./support/invitation-skins.ts";

/**
 * The browser proof of «Escenas inmersivas» (feature-assurance S3, S5): the wedding line's full-screen scenes, the third
 * skin of the features block. The proof itself lives in `support/invitation-skin-proof.ts`, so the four paths share one
 * set of assertions.
 */
registerInvitationSkinProof(WEDDING_SCENES_SKIN);

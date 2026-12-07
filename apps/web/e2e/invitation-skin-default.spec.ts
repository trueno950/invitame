import { registerInvitationSkinProof } from "./support/invitation-skin-proof.ts";
import { BIRTHDAY_MAP_SKIN } from "./support/invitation-skins.ts";

/**
 * The browser proof of the default presentation path (feature-assurance S3, S5): «Cumpleaños» and its first seeded
 * design, which is the only skin the older journeys ever rendered (L2). The proof itself lives in
 * `support/invitation-skin-proof.ts`, so the four paths share one set of assertions.
 */
registerInvitationSkinProof(BIRTHDAY_MAP_SKIN);

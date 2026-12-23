import type { JsonObject } from "../domain/invitation-content";
import type { InvitationGiftRegistry } from "../domain/invitation-gift-registry";
import type { InvitationItinerary } from "../domain/invitation-itinerary";
import type { InvitationLanguage } from "../domain/invitation-language";
import type { InvitationLodging } from "../domain/invitation-lodging";
import type { InvitationLivestream } from "../domain/invitation-livestream";
import type { InvitationStatus } from "../domain/invitation-lifecycle";
import type { InvitationReminders } from "../domain/invitation-reminders";
import type { PlacePoint } from "../domain/invitation-place";
import type { InvitationPermission } from "../../collaborators/domain/invitation-collaborator";

/** One stored invitation; `content` is always a JSON object (the `Invitation_content_object` check). */
export interface InvitationRecord {
  id: string;
  ownerId: string;
  /** The pinned snapshot: it never changes for the life of the invitation (A2, S3). */
  templateVersionId: string;
  packageId: string;
  slug: string;
  status: InvitationStatus;
  content: JsonObject;
  /**
   * The IANA zone the guest's countdown and calendar use (F1; S4). The column is NOT NULL with a default, so
   * every stored invitation has one; the allow-list is the domain's, not the column's.
   */
  timeZone: string;
  /**
   * The stored WhatsApp phone in E.164, or null when the invitation has none (F1; S4). It travels flattened from
   * the one-to-one `InvitationFeatureSettings` row, so a caller never needs a second read.
   */
  whatsappPhone: string | null;
  /**
   * The stored playlist link, normalized to an `https` URL on an allow-listed music host, or null when the
   * invitation has none (F6; S7). It travels flattened with the phone, from the same settings row.
   */
  playlistUrl: string | null;
  /**
   * The RSVP deadline, or null for one that never closes (M6 G1; S4). The column is nullable, so every row that
   * existed before the migration reads null and keeps accepting responses.
   */
  rsvpDeadline: Date | null;
  /**
   * The party limit the owner set, 1 to 10, defaulting to 4 (M6 G1; S4). The column is NOT NULL with a default,
   * so every stored invitation has one; the domain validates the limit a creator saves.
   */
  rsvpPartyLimit: number;
  archivedAt: Date | null;
  /**
   * When the invitation was published; the database `Invitation_publishedAt_matches_status` check keeps it
   * set exactly while the status is PUBLISHED, so unpublishing and archiving clear it (S7, A2).
   */
  publishedAt: Date | null;
  /**
   * The first instant the invitation was ever published, or null while it never was (T2, S3). Unlike
   * `publishedAt`, nothing clears it: an unpublish or an archive keeps the fact that the invitation was once
   * public, which is what the refund rule «Sin reembolso tras publicar» reads.
   */
  firstPublishedAt: Date | null;
  /**
   * When this invitation stops accepting answers (S1, S2): its publication instant plus its pinned package's duration.
   * It is null exactly while the invitation is not published, because unpublishing and archiving clear it, and a row
   * stored before the rule existed reads null and never expires. The public read still answers the row after it passed,
   * flagged read-only (S2); nothing extends it (S3).
   */
  expiresAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * The feature data one write stores (F1, F6; S4, S7; S2): an allow-listed zone, an E.164 phone or null, a
 * normalized playlist link or null, the playlist metadata the provider answered or null, and the validated plan of
 * the day or null. The application validates all of them before the port is asked; the port only persists them, the
 * metadata included, so a write always states every column it owns and no stale value survives a change.
 */
export interface InvitationFeatureSettingsWrite {
  timeZone: string;
  whatsappPhone: string | null;
  playlistUrl: string | null;
  /** The title the provider answered, trimmed and bounded, or null when there is none (S2). */
  playlistTitle: string | null;
  /** The cover URL the provider answered, `https` on an allow-listed image host, or null (S2). */
  playlistCoverUrl: string | null;
  /** The validated itinerary payload, or null when the invitation has none (F1; L3.1). */
  itinerary: InvitationItinerary | null;
  /** The validated gift registry payload, or null when the invitation has none (F2; L4.1). */
  giftRegistry: InvitationGiftRegistry | null;
  /** The validated lodging payload, or null when the invitation has none (F4; L7.1). */
  lodging: InvitationLodging | null;
  /** The validated livestream payload, or null when the invitation has none (F9; L12.1). */
  livestream: InvitationLivestream | null;
  /**
   * The owner's opening animation switch (F10; L14.3). A write that names it stores it; an absent value keeps the stored
   * switch, and a first write that never names it stores the column's own default (true), which is what an invitation
   * that never saved feature data reads.
   */
  openingAnimation?: boolean;
  /** The validated reminder switches, or null while the owner switched nothing on (F6; L9.1). */
  reminders: InvitationReminders | null;
  /**
   * The language of the invitation (F14; L19.1). A write that names it stores it; an absent value keeps the stored one,
   * which is what lets a client built before F14 save the other fields without clearing a language it never knew about,
   * and a first write that never names it stores the column's own default (`es`).
   */
  language?: InvitationLanguage;
}

/** A new DRAFT: the owner from the session, the pinned snapshot, the chosen package, and a generated slug. */
export interface NewInvitation {
  ownerId: string;
  templateVersionId: string;
  packageId: string;
  slug: string;
  content: JsonObject;
  /**
   * The party limit the draft starts with (M9 T13; S5, S8): the settings row's `rsvpDefaultPartyLimit`, read when the
   * draft is created. Written explicitly rather than left to the column's default, so the panel's value is the one
   * stored instead of the value the column was created with.
   */
  rsvpPartyLimit: number;
}

/**
 * One stored invitation as every read of this port answers it: the row itself plus the playlist metadata the
 * oEmbed lookup saved (S2). The port's reads carry it, so a caller that renders the music card never needs a second
 * query; `InvitationRecord` stays the shape a consumer that only reads the lifecycle fields (the publication
 * payment gate, a media or guest write) already accepts.
 */
export interface InvitationRecordWithMusic extends InvitationRecord {
  /**
   * The points the owner stored for this invitation's address fields, keyed by the content field each one belongs
   * to (S2). It travels flattened with the row, so an owned or public read stays one query; an invitation without
   * any reads an empty object. The public projection decides which of them a guest may see. It lives on the read
   * shape and not on `InvitationRecord`, because a consumer that only reads the lifecycle fields needs no point.
   */
  places: Record<string, PlacePoint>;
  /**
   * The playlist title the provider answered when the link was saved, or null when it answered none (S2). It
   * travels flattened with the link, from the same settings row, so a read that answers the link also answers the
   * metadata a layout renders with it.
   */
  playlistTitle: string | null;
  /**
   * The cover URL the provider answered, `https` on an allow-listed image host, or null (S2). A row written before
   * the lookup existed, or one whose lookup failed, reads null and renders the link-only card.
   */
  playlistCoverUrl: string | null;
  /**
   * The validated plan of the day, in the owner's order, or null when the invitation has none (F1; L3.1). A row
   * written around the API reads null instead of a value no rule validated, so a guest never draws one.
   */
  itinerary: InvitationItinerary | null;
  /**
   * The validated gift registry, in the owner's order, or null when the invitation has none (F2; L4.1). A row written
   * around the API reads null instead of a value no rule validated, so the legacy content field it would withhold stays
   * exactly as it was.
   */
  giftRegistry: InvitationGiftRegistry | null;
  /**
   * The validated lodging, in the owner's order, or null when the invitation has none (F4; L7.1). A row written around
   * the API reads null instead of a value no rule validated, so a guest never draws one.
   */
  lodging: InvitationLodging | null;
  /**
   * The validated livestream, or null when the invitation has none (F9; L12.1). A row written around the API reads null
   * instead of a value no rule validated, so a guest never draws one.
   */
  livestream: InvitationLivestream | null;
  /**
   * The owner's opening animation switch (F10; L14.3), true while the invitation plays the animation. An invitation with
   * no feature-settings row reads the column's default, true, because that is what the first write would store.
   */
  openingAnimation: boolean;
  /**
   * The validated reminder switches, or null while the owner switched nothing on (F6; L9.1). It decides whether the
   * command sends a reminder and never what a guest sees, so it takes no part in the public read. A row written around
   * the API reads null instead of a value no rule validated.
   */
  reminders: InvitationReminders | null;
  /**
   * Whether this invitation stores a shared access code (F13; S2.13, L18.1). It is the only thing any read answers about
   * the code: the hash itself never leaves the adapter, so no projection, log, or response can carry it.
   */
  passwordProtected: boolean;
  /**
   * The language the owner stored (F14; L19.1), read as one of the three values so no reader has to interpret a column.
   * It is absent only when a caller answers no value at all — a fixture of a server built before this column — and that
   * reads as `es`, which is the column's default and the answer an older body carries (L19.5).
   */
  language?: InvitationLanguage;
}

/**
 * What the owner's two access-code writes answer (F13; L18.1): whether a code is set now, and the version the write
 * stored. The version rises on every set, replace, and remove, so a token minted for an older one stops opening the
 * invitation (L18.2).
 */
export interface InvitationPasswordState {
  readonly passwordProtected: boolean;
  readonly passwordVersion: number;
}

/**
 * One invitation shared with an account, and what that account's own row grants (F12; L17.5). It is the same record the
 * owner's reads answer, plus the permission set of the accepted collaborator row the query matched — never the owner's
 * authority, which is not a permission set at all.
 */
export interface SharedInvitationRecord extends InvitationRecordWithMusic {
  readonly permissions: readonly InvitationPermission[];
}

/**
 * One stored place to write (S2): the content field it belongs to, the label the geocoder answered, and the
 * coordinates. The application validates all of them before the port is asked; the port only persists them.
 */
export interface InvitationPlaceWrite {
  /** The content field name the address text lives in, such as `address` or `ceremonyAddress`. */
  field: string;
  label: string;
  lat: number;
  lng: number;
}

/**
 * Persistence port of invitations (M4 T3 and M5 T3; S1, S2, S3, S7, S9, A1, A2, A3, A4). Ownership is never
 * checked outside the query that reads or writes the row: every operation that names one invitation carries
 * the owner id in its own `WHERE`, so another customer's id answers exactly like an id that names nothing and
 * no write can reach a row the caller does not own (S9, A4). Nothing is deleted: archiving is the only
 * terminal lifecycle write (A2).
 */
export interface InvitationRepository {
  /**
   * Stores a DRAFT with `content` as given (S7) and the given slug. Throws
   * `InvitationSlugTakenError` — and PostgreSQL has stored nothing — when the unique slug index already
   * holds this slug; every other failure propagates unchanged, so a caller can tell a slug collision from a
   * real error and retry only the former.
   */
  create(input: NewInvitation): Promise<InvitationRecordWithMusic>;

  /** The invitation while this owner has it; null when no row has this id or another owner has it (A4). */
  findOwned(ownerId: string, id: string): Promise<InvitationRecordWithMusic | null>;

  /** Every invitation of this owner, newest first; an owner with none gets an empty list. */
  listOwned(ownerId: string): Promise<InvitationRecordWithMusic[]>;

  /**
   * The invitations another owner shared with this account, newest first, each with the permissions its own accepted and
   * non-revoked row grants (F12; L17.5). Access is inside the query — the account, the acceptance, and the absence of a
   * revoke are all in the `WHERE` — so an account can never list an invitation it has no accepted row for, and a revoked
   * one disappears from the list on the next request.
   */
  listSharedWith(userId: string): Promise<SharedInvitationRecord[]>;

  /**
   * Replaces the content of a DRAFT or a PUBLISHED invitation, in one statement whose `WHERE` names the owner
   * and both editable statuses, so a published invitation changes live (S7) and an archived one is never
   * rewritten even by a concurrent archive (A2). Throws `InvitationNotEditableError` when the row is owned but
   * no longer editable; null, changing nothing, when no row has this id or another owner has it (A4). A write
   * that names `expectedUpdatedAt` carries it into the `WHERE` too, so a content merged from an older read never
   * overwrites a newer write: it then throws `InvitationContentConflictError` (S2).
   */
  updateContent(
    ownerId: string,
    id: string,
    content: JsonObject,
    expectedUpdatedAt?: Date,
  ): Promise<InvitationRecordWithMusic | null>;

  /**
   * Stores the feature data of a DRAFT or a PUBLISHED invitation — the zone on the invitation and the phone, the
   * playlist link, the itinerary, the gift registry, the lodging, the livestream, the opening animation switch, and the
   * reminder switches in its one-to-one settings row — in one transaction whose
   * `WHERE` names the owner and both
   * editable statuses, so a published invitation changes live (S7), an archived one is refused with
   * `InvitationNotEditableError` even by a concurrent archive (A2), and another owner's id answers null,
   * changing nothing (A4).
   */
  updateFeatures(
    ownerId: string,
    id: string,
    features: InvitationFeatureSettingsWrite,
  ): Promise<InvitationRecordWithMusic | null>;

  /**
   * Stores the coordinates of one address field of a DRAFT or a PUBLISHED invitation, in one statement whose `WHERE`
   * names the owner, so another owner's id matches nothing (A4). One row per invitation and field: a second save of
   * the same field replaces its label and coordinates instead of adding another row (S2). An archived invitation is
   * refused with `InvitationNotEditableError` before anything is written (A2, S7).
   */
  updatePlace(
    ownerId: string,
    id: string,
    place: InvitationPlaceWrite,
  ): Promise<InvitationRecordWithMusic | null>;

  /**
   * Clears one stored place of a DRAFT or a PUBLISHED invitation, with the same owner scope and the same archived
   * refusal as `updatePlace` (S2, A2, A4). Clearing a field that has no stored point changes nothing and is still a
   * successful clear.
   */
  clearPlace(ownerId: string, id: string, field: string): Promise<InvitationRecordWithMusic | null>;

  /**
   * Sets `status` to ARCHIVED and `archivedAt` to the same instant in one statement, scoped by owner and by the
   * DRAFT or PUBLISHED status it reads first, and clears `publishedAt` because the status is no longer
   * PUBLISHED (A2, S7). Throws `InvitationAlreadyArchivedError` when the row is owned and already archived, so
   * a repeated archive never looks like a change; null, changing nothing, for an id that is missing or belongs
   * to another owner (A4). The row is kept: an archived invitation is read-only, never deleted.
   */
  archive(ownerId: string, id: string): Promise<InvitationRecordWithMusic | null>;

  /**
   * Publishes a DRAFT in one statement whose `WHERE` names the owner and the DRAFT status, marking
   * `publishedAt` with the given instant, `expiresAt` with the given expiry, and, only for the first publication,
   * `firstPublishedAt` with the publication instant (S1, S7, T2). The expiry is the publication plus the pinned
   * package's duration; the caller states it because the duration belongs to the catalog, and a caller that predates
   * the rule states none, leaving the invitation without an expiry instead of inventing one. Throws
   * `InvitationAlreadyPublishedError` when the row is owned and already published and
   * `InvitationAlreadyArchivedError` when it is archived, so each wrong status has its own signal and a repeated
   * publish never looks like a change, and `InvitationPaymentRequiredError` when a claimed refund kept a DRAFT from
   * being published (T2, S3); null, changing nothing, for an id that is missing or belongs to another owner (A4).
   */
  publish(
    ownerId: string,
    id: string,
    at: Date,
    expiresAt?: Date | null,
  ): Promise<InvitationRecordWithMusic | null>;

  /**
   * Returns a PUBLISHED invitation to DRAFT in one statement whose `WHERE` names the owner and the PUBLISHED
   * status, clearing `publishedAt` and `expiresAt` because the invitation no longer lives publicly (S1, S7, A2).
   * Throws `InvitationNotPublishedError` when the row is owned and not published and `InvitationAlreadyArchivedError`
   * when it is archived; null, changing nothing, for an id that is missing or belongs to another owner (A4).
   */
  unpublish(ownerId: string, id: string): Promise<InvitationRecordWithMusic | null>;

  /**
   * Stores the encoded access-code hash of a DRAFT or a PUBLISHED invitation and raises its password version by one, in
   * one statement whose `WHERE` names the owner (F13; L18.1, L18.2). The raise happens in the statement itself, so two
   * concurrent writes still leave a version that is higher than both reads and every token minted before either write
   * stops opening the invitation. Throws `InvitationNotEditableError` for an archived invitation (A2); null, changing
   * nothing, when no row has this id or another owner has it (A4). The plain code is never part of this call: the caller
   * hashes it, and this port stores only the encoded value.
   */
  setPassword(
    ownerId: string,
    id: string,
    passwordHash: string,
  ): Promise<InvitationPasswordState | null>;

  /**
   * Clears the stored access-code hash of a DRAFT or a PUBLISHED invitation and raises its password version by one, with
   * the same owner scope, the same archived refusal, and the same concurrency rule as `setPassword` (F13; L18.1, L18.2).
   * Clearing an invitation that has no code is a successful clear: it still raises the version, so a token minted while a
   * code was set can never open the invitation again even if the same code is set once more.
   */
  clearPassword(ownerId: string, id: string): Promise<InvitationPasswordState | null>;

  /**
   * The public read (S2, A3): the one row with this slug, in one query, while it is PUBLISHED. An expired invitation
   * is answered too, because it stays visible read-only and the projection flags it; a draft, an archived, and an
   * unknown slug answer null, so the guest sees one 404 for every case that must not render. Like every public read it
   * carries no owner: the slug is the only input, and it is the repository that decides what a guest may reach.
   */
  findPublishedBySlug(slug: string): Promise<InvitationRecordWithMusic | null>;

  /**
   * The published invitation a previous address belongs to (F11; S2.11, L15.3), or null when the slug is nobody's
   * alias or its invitation is not published. It reads the alias table and then the same published row the slug read
   * answers, so an old link redirects to the current address and a draft that once had it stays invisible (A3).
   */
  findPublishedByAlias(slug: string): Promise<InvitationRecordWithMusic | null>;

  /**
   * How many previous addresses this invitation keeps (F11; L15.2), which is what the owner's editor shows as the
   * remaining renames. An unknown id answers zero, so a caller never reads a number it did not store.
   */
  countSlugAliases(invitationId: string): Promise<number>;

  /**
   * Whether the address is already taken (F11; L15.3): another invitation's current slug, or any invitation's previous
   * address. `exceptInvitationId` is the owner's own invitation, whose current slug is therefore not a conflict; a slug
   * that only the same invitation left behind is still taken, because a previous address is final. The answer names no
   * owner and no invitation, which is what lets the availability check answer `taken` without telling who holds it.
   */
  isSlugInUse(slug: string, exceptInvitationId: string): Promise<boolean>;

  /**
   * Renames the public address of a DRAFT or a PUBLISHED invitation in one transaction (F11; L15.2, L15.3): the
   * previous address becomes a row of `InvitationSlugAlias`, so an already shared link keeps redirecting, and the
   * transaction-local setting the pinned-field trigger requires is set for that one statement pair only, so no write
   * outside this method can change a slug. Throws `InvitationNotEditableError` for an archived invitation (A2, S7),
   * `InvitationSlugTakenError` for an address PostgreSQL already holds, `InvitationSlugRenameLimitError` once the
   * invitation keeps its five previous addresses — including when a concurrent rename took the fifth place, which the
   * alias trigger refuses — and `InvitationSlugRenameConflictError` when a concurrent rename of this same invitation
   * stored the address that was current here first, so the caller retries; null, changing nothing, when no row has this
   * id or another owner has it (A4). The rename is one statement pair, so an interrupted request stores neither the new
   * address nor an alias.
   */
  renameSlug(ownerId: string, id: string, slug: string): Promise<InvitationRecordWithMusic | null>;
}

export const INVITATION_REPOSITORY = Symbol("InvitationRepository");

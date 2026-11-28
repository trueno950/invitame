import type {
  GuestbookEntryRecord,
  GuestbookEntryValues,
  PublicGuestbookEntry,
} from "../domain/invitation-guestbook";
import type { OwnerListPage } from "./invitation-cursor";

// The paged owner lists share one page shape and one cursor codec (T1; S2): `OwnerListPage` is declared beside the
// cursor itself, so the guestbook port and the album port of another module read the same definition.
export type { OwnerListPage } from "./invitation-cursor";

/**
 * What one guestbook write answered (T1; S1): the entry was stored, the invitation no longer takes signatures (S2), or
 * the wall already holds its counted entries. A refusal stores nothing, so the caller only has to translate it.
 */
export type GuestbookWriteResult = "stored" | "closed" | "full";

/**
 * What one moderation write answered (T1; S1): the stored entry, an entry that names nothing of this invitation (A4), or
 * a show-again the wall's cap refuses. Hiding an entry never fills the wall, so only showing one again can answer
 * `full`.
 */
export type GuestbookModerationResult =
  | { readonly status: "ok"; readonly entry: GuestbookEntryRecord }
  | { readonly status: "entry-not-found" }
  | { readonly status: "full" };

/** What one owner page of the moderation read answers: the entries of the page and the counts of the whole wall. */
export interface GuestbookOwnerPage {
  readonly entries: GuestbookEntryRecord[];
  readonly visibleCount: number;
  readonly hiddenCount: number;
}

// Persistence port of the guestbook (F7; S2.7, L10.1, L10.4, L10.6). It is separate from the invitation port for the
// same reason the RSVP rows are: the invitation port is about authored content and publication, while these rows are
// what guests signed and the owner only moderates. The public write does NOT read the invitation through this port; it
// reuses `InvitationRepository.findPublishedBySlug`, so the gating has a single definition.
//
// Ownership is never checked outside the query that names it: the owner's read and write carry the owner id in their own
// `WHERE`, so another customer's invitation answers exactly like an id that names nothing (A4). The public write carries
// the invitation id and repeats the publication and expiry rules inside the statement, so an entry that races an
// unpublish or an expiry that just passed is refused by the database, not by an earlier read.

/** Persistence port of the guestbook (F7; S2.7, L10.1, L10.4, L10.6). */
export interface GuestbookRepository {
  /**
   * The visible entries of one invitation, newest first and at most `GUESTBOOK_VISIBLE_ENTRIES_MAX`. A hidden entry is
   * never here, so the guest's wall cannot show one even if a caller forgets the projection.
   */
  findVisible(invitationId: string): Promise<GuestbookEntryRecord[]>;

  /**
   * One owner page of the moderation read (`T1; S2`): the entries of this invitation, visible and hidden together,
   * newest first by `(createdAt, id)` after the page's cursor, with the counts of the whole wall; null when no row has
   * this id or another owner has it (A4). The owner is the only reader of the hidden ones. The page is one row longer
   * than it answers, so the caller can tell whether another page follows without a second query.
   */
  findOwnedEntries(
    ownerId: string,
    invitationId: string,
    page: OwnerListPage,
  ): Promise<GuestbookOwnerPage | null>;

  /**
   * Inserts one entry in one transaction that locks the invitation row and re-states, in the same transaction, that the
   * invitation is still PUBLISHED and has not expired — both judged by the database's own clock, never by an instant the
   * caller captured before reading and validating the signature, which a slow request could make stale (S2) — and that
   * the wall still holds fewer than `GUESTBOOK_MAX_COUNTED_ENTRIES` visible entries (T1; S1). A refusal stores nothing.
   * The caller must already have validated the entry.
   */
  insert(invitationId: string, entry: GuestbookEntryValues): Promise<GuestbookWriteResult>;

  /**
   * Sets `hidden` on one entry of one owned invitation. Answers the stored entry, `entry-not-found` when the entry does
   * not belong to that invitation — an entry of another invitation or another owner is indistinguishable from a missing
   * one (A4) — or `full` when showing a hidden entry again would push the wall past its counted cap (T1; S1). The write
   * is idempotent: hiding a hidden entry, or showing a visible one, keeps the same state.
   */
  setHidden(
    ownerId: string,
    invitationId: string,
    entryId: string,
    hidden: boolean,
  ): Promise<GuestbookModerationResult>;
}

export const GUESTBOOK_REPOSITORY = Symbol("GuestbookRepository");

/**
 * The guestbook source of the public invitation read (F7; L10.4). The invitations module owns what a guest may see and
 * therefore declares this port, exactly like the gallery port; the projection never queries the guestbook table itself,
 * and a test that composes the public read alone still projects a published invitation.
 */
export interface InvitationGuestbookReader {
  readVisibleEntries(invitationId: string): Promise<PublicGuestbookEntry[]>;
}

export const INVITATION_GUESTBOOK_READER = Symbol("InvitationGuestbookReader");

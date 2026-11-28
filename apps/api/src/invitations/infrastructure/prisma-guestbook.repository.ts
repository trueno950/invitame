import type { PrismaClient } from "@prisma/client";

import type {
  GuestbookModerationResult,
  GuestbookOwnerPage,
  GuestbookRepository,
  GuestbookWriteResult,
  InvitationGuestbookReader,
  OwnerListPage,
} from "../application/guestbook.repository";
import {
  GUESTBOOK_MAX_COUNTED_ENTRIES,
  GUESTBOOK_VISIBLE_ENTRIES_MAX,
  type GuestbookEntryRecord,
  type GuestbookEntryValues,
  publicGuestbookEntries,
  type PublicGuestbookEntry,
} from "../domain/invitation-guestbook";

/** The columns every guestbook read answers; `invitationId` stays internal to the API. */
const ENTRY_SELECT = {
  id: true,
  authorName: true,
  message: true,
  hidden: true,
  createdAt: true,
} as const;

/**
 * The guestbook port on PostgreSQL (F7; S2.7, L10.1, L10.4, L10.6; T1; S1, S2). The guest's wall reads only visible
 * entries, newest first and bounded, so the projection never has to filter; the owner's read and write carry the owner id
 * in their own `WHERE`, so another customer's invitation is indistinguishable from a missing one (A4), and the owner's
 * read is a key-set page of the newest entries. The public insert is one transaction: it locks the invitation row, then
 * re-states in that same transaction that the invitation is still PUBLISHED and has not expired at the database's own
 * `now()` and that the wall still holds fewer than `GUESTBOOK_MAX_COUNTED_ENTRIES` visible entries, so an entry that
 * races an unpublish, an expiry, or the cap is refused by the database rather than by an earlier read (S1, S2). The lock
 * is the album's own rule (L26): two simultaneous signatures cannot both take the last place.
 *
 * One adapter implements both the write/read port and the public read the invitation projection consumes, so the
 * guestbook table has exactly one reader in this module.
 */
export class PrismaGuestbookRepository implements GuestbookRepository, InvitationGuestbookReader {
  /**
   * The cap this adapter enforces. It is a constructor value only so a database test can prove the boundary with a
   * handful of rows; every composition in `InvitationsModule` leaves it at the product's own number.
   */
  constructor(
    private readonly prisma: PrismaClient,
    private readonly maxCountedEntries: number = GUESTBOOK_MAX_COUNTED_ENTRIES,
  ) {}

  async findVisible(invitationId: string): Promise<GuestbookEntryRecord[]> {
    return this.prisma.guestbookEntry.findMany({
      where: { invitationId, hidden: false },
      select: ENTRY_SELECT,
      // Newest first; the id breaks a tie between two entries signed in the same instant.
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: GUESTBOOK_VISIBLE_ENTRIES_MAX,
    });
  }

  async readVisibleEntries(invitationId: string): Promise<PublicGuestbookEntry[]> {
    return publicGuestbookEntries(await this.findVisible(invitationId));
  }

  async findOwnedEntries(
    ownerId: string,
    invitationId: string,
    page: OwnerListPage,
  ): Promise<GuestbookOwnerPage | null> {
    const invitation = await this.prisma.invitation.findFirst({
      where: { id: invitationId, ownerId },
      select: { id: true },
    });
    if (invitation === null) {
      return null;
    }

    // The key-set predicate: a strictly older instant, or the same instant with a smaller id. It is the lexicographic
    // order of `ORDER BY "createdAt" DESC, "id" DESC`, so no row is skipped or repeated while the owner pages.
    const after = page.after;
    const [rows, visibleCount, hiddenCount] = await Promise.all([
      this.prisma.guestbookEntry.findMany({
        where: {
          invitationId,
          ...(after === null
            ? {}
            : {
                OR: [
                  { createdAt: { lt: after.createdAt } },
                  { createdAt: after.createdAt, id: { lt: after.id } },
                ],
              }),
        },
        select: ENTRY_SELECT,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        // One row more than the page: the caller learns whether another page follows without a second query.
        take: page.limit + 1,
      }),
      // The counts describe the whole wall, not the page, so the screen's two tabs keep their numbers while the owner
      // pages (S2).
      this.prisma.guestbookEntry.count({ where: { invitationId, hidden: false } }),
      this.prisma.guestbookEntry.count({ where: { invitationId, hidden: true } }),
    ]);

    return { entries: rows, visibleCount, hiddenCount };
  }

  async insert(invitationId: string, entry: GuestbookEntryValues): Promise<GuestbookWriteResult> {
    return this.prisma.$transaction(async (transaction) => {
      // The lock the album's upload takes on the same table (L26): the invitation is serialized, so a concurrent
      // unpublish, an expiry, or another signature cannot slip past this transaction's own checks.
      const locked = await transaction.$queryRaw<Array<{ status: string; expired: boolean }>>`
        SELECT "status",
               ("expiresAt" IS NOT NULL AND "expiresAt" < now()) AS "expired"
        FROM "Invitation"
        WHERE "id" = ${invitationId}::uuid
        FOR UPDATE
      `;
      const current = locked[0];
      if (current === undefined || current.status !== "PUBLISHED" || current.expired) {
        return "closed";
      }

      // Only the visible entries count toward the wall's cap (S1): a hidden one frees its place without deleting
      // anything, so hiding the owner's moderation is the way to make room for the next signature.
      const counted = await transaction.guestbookEntry.count({
        where: { invitationId, hidden: false },
      });
      if (counted >= this.maxCountedEntries) {
        return "full";
      }

      await transaction.guestbookEntry.create({
        data: { invitationId, authorName: entry.authorName, message: entry.message },
        select: { id: true },
      });

      return "stored";
    });
  }

  async setHidden(
    ownerId: string,
    invitationId: string,
    entryId: string,
    hidden: boolean,
  ): Promise<GuestbookModerationResult> {
    return this.prisma.$transaction(async (transaction) => {
      // The same lock the write above takes: showing a hidden entry again makes it count, so the cap is re-checked in
      // the moderation write's own transaction and two concurrent show-agains cannot both take the last place (S1).
      // Ownership is part of the lock, so a foreign invitation answers the same 404 as a missing one (A4).
      const locked = await transaction.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "Invitation"
        WHERE "id" = ${invitationId}::uuid AND "ownerId" = ${ownerId}::uuid
        FOR UPDATE
      `;
      const stored = await transaction.guestbookEntry.findFirst({
        where: { id: entryId, invitationId },
        select: { hidden: true },
      });
      if (locked[0] === undefined || stored === null) {
        return { status: "entry-not-found" } as const;
      }

      // Hiding a visible entry leaves the cap with room; showing a hidden one adds it back, so a wall already at its cap
      // refuses that write instead of growing past it.
      if (!hidden && stored.hidden) {
        const counted = await transaction.guestbookEntry.count({
          where: { invitationId, hidden: false },
        });
        if (counted >= this.maxCountedEntries) {
          return { status: "full" } as const;
        }
      }

      // Ownership is stated in the write itself, so a concurrent owner change cannot slip a moderation through.
      const changed = await transaction.guestbookEntry.updateMany({
        where: { id: entryId, invitationId, invitation: { ownerId } },
        data: { hidden },
      });
      if (changed.count !== 1) {
        return { status: "entry-not-found" } as const;
      }

      const entry = await transaction.guestbookEntry.findUniqueOrThrow({
        where: { id: entryId },
        select: ENTRY_SELECT,
      });

      return { status: "ok", entry } as const;
    });
  }
}

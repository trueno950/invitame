import type { PrismaClient } from "@prisma/client";

import type { OwnerListPage } from "../../invitations/application/invitation-cursor";
import type { InvitationStatus } from "../../invitations/domain/invitation-lifecycle";
import {
  GUEST_PHOTO_COUNTED_STATUSES,
  GUEST_PHOTO_MAX_PENDING,
  GUEST_PHOTO_MAX_STORED,
  GUEST_PHOTO_PUBLIC_MAX,
  type GuestPhotoRecord,
  type GuestPhotoReviewState,
  type GuestPhotoStatus,
} from "../domain/guest-photo";
import type {
  GuestAlbumInvitation,
  GuestAlbumRepository,
  GuestPhotoOwnerPage,
  InsertGuestPhotoResult,
  NewGuestPhoto,
  RetiredGuestPhoto,
  ReviewedGuestPhoto,
  ServingGuestPhoto,
} from "../application/guest-album.repository";

// The album port on PostgreSQL (F8; S2.8, L11.1, L11.3, L11.4, L11.6, L26). Owner-scoped reads and writes carry the owner
// in their own statement, so another customer's id is indistinguishable from a missing one (A4). The per-invitation cap
// and the cap of the pending queue are enforced inside the transaction that writes the row, serialized on the invitation
// row (`SELECT ... FOR UPDATE`), so two simultaneous uploads cannot both take the last slot; the same transaction
// re-states that the invitation is still PUBLISHED and unexpired at the database's own `now()`, so a photo that races an
// unpublish or an expiry is refused by the database rather than by an earlier read. Only PENDING and PUBLISHED photos
// count toward the album's cap, so hiding a photo frees its place without deleting anything.
//
// The public read answers PUBLISHED photos only, newest first and bounded; a PENDING or HIDDEN photo is never in its
// projection, so the guest page cannot show one even by accident. No adapter ever answers a storage key to a caller.

/** The columns every photo read answers; `storageKey` stays internal to the API and the cleanup. */
const PHOTO_SELECT = {
  id: true,
  invitationId: true,
  storageKey: true,
  status: true,
  uploaderName: true,
  createdAt: true,
  reviewedAt: true,
} as const;

/** One row as Prisma answers it, with the stored labels instead of the enum names it generates. */
type PhotoRow = {
  id: string;
  invitationId: string;
  storageKey: string;
  status: string;
  uploaderName: string | null;
  createdAt: Date;
  reviewedAt: Date | null;
};

function toRecord(row: PhotoRow): GuestPhotoRecord {
  return {
    id: row.id,
    invitationId: row.invitationId,
    storageKey: row.storageKey,
    status: row.status as GuestPhotoStatus,
    uploaderName: row.uploaderName,
    createdAt: row.createdAt,
    reviewedAt: row.reviewedAt,
  };
}

export class PrismaGuestAlbumRepository implements GuestAlbumRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findPublishedBySlug(slug: string): Promise<GuestAlbumInvitation | null> {
    // Expiry is deliberately not filtered here (L26): the upload's own check answers the guest-facing closed album for
    // an expired invitation, and a filter here would turn it into the invisible 404. A draft and an archived row are not
    // a published page, so they answer null like an unknown slug.
    const invitation = await this.prisma.invitation.findFirst({
      where: { slug, status: "PUBLISHED" },
      select: { id: true, status: true, packageId: true, expiresAt: true },
    });

    return invitation === null
      ? null
      : {
          id: invitation.id,
          status: invitation.status as InvitationStatus,
          packageId: invitation.packageId,
          expiresAt: invitation.expiresAt,
        };
  }

  async findOwnedInvitation(
    ownerId: string,
    invitationId: string,
  ): Promise<GuestAlbumInvitation | null> {
    const invitation = await this.prisma.invitation.findFirst({
      where: { id: invitationId, ownerId },
      select: { id: true, status: true, packageId: true, expiresAt: true },
    });

    return invitation === null
      ? null
      : {
          id: invitation.id,
          status: invitation.status as InvitationStatus,
          packageId: invitation.packageId,
          expiresAt: invitation.expiresAt,
        };
  }

  async insert(
    invitationId: string,
    photo: NewGuestPhoto,
    at: Date,
  ): Promise<InsertGuestPhotoResult> {
    // The object was written before this call, so a refused row leaves it to the caller's best-effort delete (or to the
    // cleanup scan). One photo id per upload means a replay writes one row: the unique storage key refuses a second one.
    return this.prisma.$transaction(async (transaction) => {
      const invitation = await transaction.$queryRaw<
        Array<{ status: InvitationStatus; expired: boolean }>
      >`
        SELECT "status",
               ("expiresAt" IS NOT NULL AND "expiresAt" < now()) AS "expired"
        FROM "Invitation"
        WHERE "id" = ${invitationId}::uuid
        FOR UPDATE
      `;
      const current = invitation[0];
      if (current === undefined) {
        return "invitation-not-found";
      }
      // Archiving, unpublishing, and expiry all close the album: the page is already read-only for them (S2).
      if (current.status !== "PUBLISHED" || current.expired) {
        return "closed";
      }

      // Both caps are counted here, inside the same locked transaction: the photos that count toward the album's cap
      // (PENDING and PUBLISHED, so a hidden one frees its place) and the pending queue on its own (L26).
      const counts = await transaction.$queryRaw<Array<{ stored: bigint; pending: bigint }>>`
        SELECT count(*) FILTER (WHERE "status"::text = ANY(${[
          ...GUEST_PHOTO_COUNTED_STATUSES,
        ]}::text[])) AS "stored",
               count(*) FILTER (WHERE "status"::text = 'PENDING') AS "pending"
        FROM "GuestPhoto"
        WHERE "invitationId" = ${invitationId}::uuid
      `;
      if (Number(counts[0]?.stored ?? 0) >= GUEST_PHOTO_MAX_STORED) {
        return "full";
      }
      if (Number(counts[0]?.pending ?? 0) >= GUEST_PHOTO_MAX_PENDING) {
        return "pending-full";
      }

      await transaction.$executeRaw`
        INSERT INTO "GuestPhoto"
          ("id", "invitationId", "storageKey", "status", "uploaderName", "createdAt", "reviewedAt")
        VALUES (
          ${photo.id}::uuid, ${invitationId}::uuid, ${photo.storageKey}, 'PENDING',
          ${photo.uploaderName}, ${at}, NULL
        )
      `;

      return "stored";
    });
  }

  async readPublished(
    invitationId: string,
  ): Promise<{ photos: GuestPhotoRecord[]; count: number }> {
    const [photos, count] = await Promise.all([
      this.prisma.guestPhoto.findMany({
        where: { invitationId, status: "PUBLISHED" },
        select: PHOTO_SELECT,
        // Newest first; the id breaks a tie between two photos uploaded in the same instant.
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: GUEST_PHOTO_PUBLIC_MAX,
      }),
      this.prisma.guestPhoto.count({ where: { invitationId, status: "PUBLISHED" } }),
    ]);

    return { photos: photos.map(toRecord), count };
  }

  async findOwnedPhotos(
    ownerId: string,
    invitationId: string,
    page: OwnerListPage,
  ): Promise<GuestPhotoOwnerPage | null> {
    const invitation = await this.prisma.invitation.findFirst({
      where: { id: invitationId, ownerId },
      select: { id: true },
    });
    if (invitation === null) {
      return null;
    }

    // The same key-set predicate the guestbook's moderation read states: a strictly older instant, or the same instant
    // with a smaller id, which is the lexicographic order of `ORDER BY "createdAt" DESC, "id" DESC`, so no photo is
    // skipped or repeated while the owner pages (T1; S2).
    const after = page.after;
    const [photos, pendingCount, publishedCount, hiddenCount] = await Promise.all([
      this.prisma.guestPhoto.findMany({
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
        select: PHOTO_SELECT,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        // One row more than the page: the caller learns whether another page follows without a second query.
        take: page.limit + 1,
      }),
      // The counts describe the whole album, not the page, so the screen's three tabs keep their numbers while the
      // owner pages (T1; S2).
      this.prisma.guestPhoto.count({ where: { invitationId, status: "PENDING" } }),
      this.prisma.guestPhoto.count({ where: { invitationId, status: "PUBLISHED" } }),
      this.prisma.guestPhoto.count({ where: { invitationId, status: "HIDDEN" } }),
    ]);

    return {
      photos: photos.map(toRecord),
      pendingCount,
      publishedCount,
      hiddenCount,
    };
  }

  async review(
    ownerId: string,
    invitationId: string,
    photoId: string,
    status: GuestPhotoReviewState,
    at: Date,
  ): Promise<ReviewedGuestPhoto> {
    return this.prisma.$transaction(async (transaction) => {
      // The lock `insert` takes, on the same row (L26): showing a hidden photo again makes it count, so the cap is
      // re-checked in the write's own transaction and two concurrent show-agains cannot both take the last place.
      // Ownership is part of the lock, so a foreign invitation answers the same 404 as a missing one (A4).
      const locked = await transaction.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "Invitation"
        WHERE "id" = ${invitationId}::uuid AND "ownerId" = ${ownerId}::uuid
        FOR UPDATE
      `;
      const current = await transaction.guestPhoto.findFirst({
        where: { id: photoId, invitationId },
        select: { status: true },
      });
      if (locked[0] === undefined || current === null) {
        return { status: "not-found" } as const;
      }

      // Hiding one, and publishing a PENDING one, leave the counted total where it was; showing a HIDDEN one again adds
      // it, so an album already at its cap refuses the write (L26).
      if (status === "PUBLISHED" && current.status === "HIDDEN") {
        const counts = await transaction.$queryRaw<Array<{ stored: bigint }>>`
          SELECT count(*) FILTER (WHERE "status"::text = ANY(${[
            ...GUEST_PHOTO_COUNTED_STATUSES,
          ]}::text[])) AS "stored"
          FROM "GuestPhoto"
          WHERE "invitationId" = ${invitationId}::uuid
        `;
        if (Number(counts[0]?.stored ?? 0) >= GUEST_PHOTO_MAX_STORED) {
          return { status: "full" } as const;
        }
      }

      // Ownership is stated in the write itself, so a concurrent owner change cannot slip a moderation through.
      const changed = await transaction.guestPhoto.updateMany({
        where: { id: photoId, invitationId, invitation: { ownerId } },
        data: { status, reviewedAt: at },
      });
      if (changed.count !== 1) {
        return { status: "not-found" } as const;
      }

      const stored = await transaction.guestPhoto.findUniqueOrThrow({
        where: { id: photoId },
        select: PHOTO_SELECT,
      });

      return { status: "reviewed", photo: toRecord(stored) } as const;
    });
  }

  async findForServing(photoId: string): Promise<ServingGuestPhoto | null> {
    const stored = await this.prisma.guestPhoto.findUnique({
      where: { id: photoId },
      select: {
        ...PHOTO_SELECT,
        invitation: { select: { ownerId: true, status: true } },
      },
    });
    if (stored === null) {
      return null;
    }

    return {
      photo: toRecord(stored),
      invitation: {
        ownerId: stored.invitation.ownerId,
        status: stored.invitation.status as InvitationStatus,
      },
    };
  }

  async listStorageKeys(): Promise<string[]> {
    const rows = await this.prisma.guestPhoto.findMany({ select: { storageKey: true } });

    return rows.map((row) => row.storageKey);
  }

  async listRetired(before: Date): Promise<RetiredGuestPhoto[]> {
    const rows = await this.prisma.guestPhoto.findMany({
      where: {
        OR: [
          // Never published: the clock starts when the guest uploaded it.
          { status: "PENDING", createdAt: { lt: before } },
          // Taken down: the clock starts when the owner hid it.
          { status: "HIDDEN", reviewedAt: { lt: before } },
        ],
      },
      select: { id: true, storageKey: true },
      orderBy: { createdAt: "asc" },
    });

    return rows;
  }

  async retire(ids: readonly string[], before: Date): Promise<RetiredGuestPhoto[]> {
    if (ids.length === 0) {
      return [];
    }

    // The delete re-checks the state and the state instant in its own statement (L26): a photo the owner published or
    // hid again between the listing and this call is past neither condition any more, so it keeps its row — and its
    // object is never deleted for a row that survived.
    const removed = await this.prisma.$queryRaw<Array<{ id: string; storageKey: string }>>`
      DELETE FROM "GuestPhoto"
      WHERE "id" = ANY(${[...ids]}::uuid[])
        AND (
          ("status" = 'PENDING' AND "createdAt" < ${before})
          OR ("status" = 'HIDDEN' AND "reviewedAt" < ${before})
        )
      RETURNING "id", "storageKey"
    `;

    return removed.map((row) => ({ id: row.id, storageKey: row.storageKey }));
  }
}

import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { AddressInfo } from "node:net";
import { after, before, describe, it } from "node:test";

import { Injectable, type MiddlewareConsumer, Module, type NestMiddleware } from "@nestjs/common";

import { createApp } from "../../app.setup";
import { INVITATION_ACCESS_RESOLVER } from "../../collaborators/application/invitation-access";
import { createConfigModule } from "../../config/config.module";
import type { InvitationPageCursor } from "../../invitations/application/invitation-cursor";
import type { GuestAlbumInvitation } from "../application/guest-album.repository";
import {
  GetGuestAlbumUseCase,
  ReviewGuestPhotoUseCase,
} from "../application/guest-album.use-cases";
import { GUEST_PHOTO_OWNER_MAX, type GuestPhotoRecord } from "../domain/guest-photo";
import { InvitationsGuestAlbumController } from "./invitations-guest-album.controller";

// The owner's album read over HTTP (T1; S2): what a real request to `GET /invitations/:id/guest-photos` observes — the
// query it accepts, the page it answers, the cursor that carries the owner to the next one, and the 400 of a cursor this
// API did not write. It runs through the shared `createApp` boundary on the real controller, use case, and response
// mapper, so the whole HTTP contract is exercised; the table and the guard's decision are replaced by in-memory doubles,
// exactly like the guestbook's own HTTP coverage, so the suite needs no database and no session.
//
// The route's real guard runs (`InvitationAccessGuard` is declared on the controller and Nest instantiates it): what this
// suite replaces is the two things it reads from the outside — the session user, attached by a middleware the way the
// global guard attaches it, and the authorization resolver, whose real implementation reads the collaborator table. Every
// other layer is the production one, so the paged answer and its 404 are the answers a real request receives.

const OWNER = "11111111-1111-4111-8111-111111111111";
const INVITATION = "22222222-2222-4222-8222-222222222222";
const PACKAGE = "33333333-3333-4333-8333-333333333333";
const TRUSTED_ORIGIN = "http://localhost:3000";

/** The session the global guard would have attached for a signed-in customer. */
@Injectable()
class SessionStub implements NestMiddleware {
  use(request: { user?: unknown }, _response: unknown, next: () => void): void {
    request.user = { id: OWNER };
    next();
  }
}

/** The owned invitation this route answers for, or null for the 404 of another owner's id (A4). */
const OWNED: GuestAlbumInvitation = {
  id: INVITATION,
  status: "PUBLISHED",
  packageId: PACKAGE,
  expiresAt: null,
};

/** The album port in memory: the key-set window, the order `(createdAt, id)` descending, and the whole-album counts. */
class MemoryAlbum {
  readonly photos: GuestPhotoRecord[] = [];
  owned: GuestAlbumInvitation | null = OWNED;

  async findOwnedInvitation(): Promise<GuestAlbumInvitation | null> {
    return this.owned;
  }

  async findOwnedPhotos(
    _ownerId: string,
    invitationId: string,
    page: { readonly after: InvitationPageCursor | null; readonly limit: number },
  ) {
    if (this.owned === null) {
      return null;
    }
    const all = this.photos
      .filter((photo) => photo.invitationId === invitationId)
      .sort(
        (left, right) =>
          right.createdAt.getTime() - left.createdAt.getTime() ||
          (left.id < right.id ? 1 : left.id > right.id ? -1 : 0),
      );
    const after = page?.after ?? null;
    const limit = page?.limit ?? GUEST_PHOTO_OWNER_MAX;
    const rest =
      after === null
        ? all
        : all.filter(
            (photo) =>
              photo.createdAt.getTime() < after.createdAt.getTime() ||
              (photo.createdAt.getTime() === after.createdAt.getTime() && photo.id < after.id),
          );

    return {
      // One row more than the page, exactly as the adapter reads it.
      photos: rest.slice(0, limit + 1),
      pendingCount: all.filter((photo) => photo.status === "PENDING").length,
      publishedCount: all.filter((photo) => photo.status === "PUBLISHED").length,
      hiddenCount: all.filter((photo) => photo.status === "HIDDEN").length,
    };
  }

  /** The sibling moderation write, so the route's own PATCH keeps answering the same 404. */
  async review(): Promise<{ status: "not-found" }> {
    return { status: "not-found" };
  }

  /** A stored photo, written as the upload's insert writes it. */
  seedPhoto(
    overrides: { status?: GuestPhotoRecord["status"]; createdAt?: Date } = {},
  ): GuestPhotoRecord {
    const id = randomUUID();
    const status = overrides.status ?? "PENDING";
    const stored: GuestPhotoRecord = {
      id,
      invitationId: INVITATION,
      storageKey: `invitations/${INVITATION}/${id}.webp`,
      status,
      uploaderName: null,
      createdAt: overrides.createdAt ?? new Date("2026-12-10T10:00:00.000Z"),
      reviewedAt: status === "PENDING" ? null : new Date("2026-12-10T11:00:00.000Z"),
    };
    this.photos.push(stored);

    return stored;
  }
}

describe("the owner's album list over HTTP (T1; S2)", () => {
  const album = new MemoryAlbum();
  let app: Awaited<ReturnType<typeof createApp>> | undefined;
  let baseUrl: string;

  before(async () => {
    const assetUrl = (id: string) => `https://api.example.test/media/${id}`;
    const repository = album as unknown as ConstructorParameters<typeof GetGuestAlbumUseCase>[0];

    @Module({
      imports: [
        createConfigModule({
          NODE_ENV: "test",
          CORS_ORIGIN: TRUSTED_ORIGIN,
          DATABASE_URL: "postgresql://unused:unused@127.0.0.1:1/unused",
          BETTER_AUTH_SECRET: "a".repeat(32),
          AUTH_BASE_URL: TRUSTED_ORIGIN,
        }),
      ],
      controllers: [InvitationsGuestAlbumController],
      providers: [
        {
          provide: GetGuestAlbumUseCase,
          useValue: new GetGuestAlbumUseCase(repository, { assetUrl }),
        },
        {
          provide: ReviewGuestPhotoUseCase,
          useValue: new ReviewGuestPhotoUseCase(repository, {
            assetUrl,
            now: () => new Date("2026-12-10T12:00:00.000Z"),
          }),
        },
        {
          // The one authorization answer: the caller owns this invitation, and owns no other one.
          provide: INVITATION_ACCESS_RESOLVER,
          useValue: {
            resolve: async (userId: string, invitationId: string) =>
              userId === OWNER && invitationId === INVITATION
                ? {
                    invitationId: INVITATION,
                    ownerId: OWNER,
                    role: "OWNER" as const,
                    permissions: [] as const,
                  }
                : null,
          },
        },
      ],
    })
    class OwnerAlbumTestModule {
      configure(consumer: MiddlewareConsumer): void {
        consumer.apply(SessionStub).forRoutes("*path");
      }
    }

    app = await createApp(OwnerAlbumTestModule, { logger: false, abortOnError: false });
    // `createApp` disables Nest's body parser for Better Auth; this suite composes no auth module, so it registers the
    // JSON parser the moderation route reads its body from.
    (app as unknown as { useBodyParser(type: string): void }).useBodyParser("json");
    await app.listen(0, "127.0.0.1");
    baseUrl = `http://127.0.0.1:${(app.getHttpServer().address() as AddressInfo).port}`;
  });

  after(async () => {
    await app?.close();
  });

  const read = (query = ""): Promise<Response> =>
    fetch(`${baseUrl}/invitations/${INVITATION}/guest-photos${query}`);

  /** Seven photos, all uploaded in the same instant, so only the id tie-break orders them. */
  function seedEqualInstantAlbum(): GuestPhotoRecord[] {
    album.photos.length = 0;
    const instant = new Date("2026-12-10T10:00:00.000Z");
    const statuses = ["PENDING", "PUBLISHED", "HIDDEN"] as const;

    return Array.from({ length: 7 }, (_unused, index) =>
      album.seedPhoto({ status: statuses[index % 3] ?? "PENDING", createdAt: instant }),
    );
  }

  it("answers the newest page of the whole album, and only adds fields (L20; T1; S2)", async () => {
    album.photos.length = 0;
    const newest = album.seedPhoto({
      status: "PENDING",
      createdAt: new Date("2026-12-10T10:00:02.000Z"),
    });
    const middle = album.seedPhoto({
      status: "PUBLISHED",
      createdAt: new Date("2026-12-10T10:00:01.000Z"),
    });
    const oldest = album.seedPhoto({
      status: "HIDDEN",
      createdAt: new Date("2026-12-10T10:00:00.000Z"),
    });

    const response = await read();

    assert.equal(response.status, 200);
    const body = (await response.json()) as {
      photos: Array<{ id: string; status: string; url: string }>;
      pendingCount: number;
      publishedCount: number;
      hiddenCount: number;
      nextCursor: string | null;
    };
    // A request that names neither parameter answers exactly what this route answered before pagination existed.
    assert.deepEqual(
      body.photos.map((photo) => photo.id),
      [newest.id, middle.id, oldest.id],
    );
    assert.equal(body.photos[0]?.url, `https://api.example.test/media/${newest.id}`);
    assert.deepEqual(
      { pending: body.pendingCount, published: body.publishedCount, hidden: body.hiddenCount },
      { pending: 1, published: 1, hidden: 1 },
    );
    // Three photos are the whole album, so there is no next page.
    assert.equal(body.nextCursor, null);
  });

  it("pages with the cursor up to the last page, where nextCursor is null, and never repeats or skips a photo (T1; S2)", async () => {
    const seeded = seedEqualInstantAlbum();
    const expected = [...seeded]
      .sort((left, right) => (left.id < right.id ? 1 : left.id > right.id ? -1 : 0))
      .map((photo) => photo.id);
    const seen: string[] = [];
    let cursor: string | null = null;
    let pages = 0;

    do {
      const query: string = cursor === null ? "?limit=2" : `?limit=2&cursor=${cursor}`;
      const response = await read(query);

      assert.equal(response.status, 200);
      const body = (await response.json()) as {
        photos: Array<{ id: string }>;
        pendingCount: number;
        publishedCount: number;
        hiddenCount: number;
        nextCursor: string | null;
      };
      seen.push(...body.photos.map((photo) => photo.id));
      // The three counts are the whole album's on every page, so the tabs never move while the owner pages.
      assert.deepEqual(
        { pending: body.pendingCount, published: body.publishedCount, hidden: body.hiddenCount },
        { pending: 3, published: 2, hidden: 2 },
      );
      if (body.nextCursor !== null) {
        assert.equal(body.photos.length, 2, "every page but the last is full");
      }
      cursor = body.nextCursor;
      pages += 1;
    } while (cursor !== null && pages < 10);

    assert.equal(pages, 4);
    assert.deepEqual(seen, expected);
  });

  it("refuses a cursor this API did not write with 400 INVALID_CURSOR, and bounds the page size (T1; S2)", async () => {
    seedEqualInstantAlbum();

    for (const cursor of [
      "not-a-cursor",
      Buffer.from("{}", "utf8").toString("base64url"),
      Buffer.from(JSON.stringify({ createdAt: "2026-12-01", id: INVITATION }), "utf8").toString(
        "base64url",
      ),
    ]) {
      const response = await read(`?cursor=${encodeURIComponent(cursor)}`);

      assert.equal(response.status, 400, cursor);
      assert.deepEqual(await response.json(), { code: "INVALID_CURSOR" }, cursor);
    }

    // An empty cursor is the first page, never a refusal: a link that renders `?cursor=` keeps working.
    assert.equal((await read("?cursor=")).status, 200);

    for (const limit of ["0", "101", "1.5", "many"]) {
      assert.equal((await read(`?limit=${limit}`)).status, 400, limit);
    }
    // The read's own default page (its documented bound) is above what a request may ask for, and the largest
    // requestable page is accepted.
    assert.ok(GUEST_PHOTO_OWNER_MAX > 100);
    assert.equal((await read(`?limit=${GUEST_PHOTO_OWNER_MAX}`)).status, 400);
    assert.equal((await read("?limit=100")).status, 200);
    assert.equal((await read("?limit=1")).status, 200);
  });

  it("answers 404 INVITATION_NOT_FOUND for an invitation the caller does not own (A4)", async () => {
    seedEqualInstantAlbum();
    album.owned = null;

    try {
      const response = await read();

      assert.equal(response.status, 404);
      assert.deepEqual(await response.json(), { code: "INVITATION_NOT_FOUND" });
    } finally {
      album.owned = OWNED;
    }
  });

  it("keeps the moderation write's answer unchanged (T1; S2)", async () => {
    const response = await fetch(
      `${baseUrl}/invitations/${INVITATION}/guest-photos/${randomUUID()}`,
      {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status: "PUBLISHED" }),
      },
    );

    assert.equal(response.status, 404);
    assert.deepEqual(await response.json(), { code: "GUEST_PHOTO_NOT_FOUND" });
  });
});

import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, describe, it } from "node:test";

import { PrismaClient } from "@prisma/client";

import { requireLocalDatabaseUrl } from "../../../test/database";
import { PrismaCatalogPublicReader } from "../../catalog/infrastructure/prisma-catalog-public-reader";
import { GetPublicInvitationUseCase } from "../application/invitation.use-cases";
import {
  GetGuestbookEntriesUseCase,
  SetGuestbookEntryHiddenUseCase,
  SubmitPublicGuestbookEntryUseCase,
} from "../application/invitation-guestbook.use-cases";
import {
  GuestbookFullError,
  InvalidGuestbookEntryError,
} from "../application/invitation-guestbook.errors";
import {
  GUESTBOOK_MAX_COUNTED_ENTRIES,
  GUESTBOOK_OWNER_ENTRIES_MAX,
} from "../domain/invitation-guestbook";
import { CatalogInvitationReader } from "./catalog-invitation-reader";
import { PrismaGuestbookRepository } from "./prisma-guestbook.repository";
import { PrismaGuestbookRateLimiter } from "./prisma-guestbook-rate-limiter";
import { PrismaInvitationRepository } from "./prisma-invitation.repository";

// The guestbook on real PostgreSQL (F7; S2.7, L10.1, L10.3, L10.4, L10.6): the additive table's columns, default, and
// CHECK constraints; the RESTRICT reference the convention states (L24); the visible-only wall and its bound; the
// owner's moderation scope; the insert that refuses an unpublished or expired invitation in the statement itself; the
// public read that carries the wall only while the package grants `GUESTBOOK`; and the rate limit on the shared
// `RateLimit` table. Runs only through `pnpm --filter @invitame/api test:db` with an explicit DATABASE_URL. The database
// is shared with parallel suites: every row here carries a key made from this run's id, and only those rows are removed.

const RENDERER = "birthday-poster-01";

describe("the guestbook on real PostgreSQL (F7; S2.7)", () => {
  const prisma = new PrismaClient({ datasources: { db: { url: requireLocalDatabaseUrl() } } });
  const invitations = new PrismaInvitationRepository(prisma);
  const guestbook = new PrismaGuestbookRepository(prisma);
  const rateLimiter = new PrismaGuestbookRateLimiter(prisma);
  const catalog = new CatalogInvitationReader(new PrismaCatalogPublicReader(prisma));
  const runId = randomUUID().replaceAll("-", "").slice(0, 12);
  const userIds: string[] = [];
  const categoryIds: string[] = [];
  const templateIds: string[] = [];
  const packageIds: string[] = [];
  const featureIds: string[] = [];
  const invitationIds: string[] = [];
  let sequence = 0;

  after(async () => {
    try {
      // Entries reference invitations with ON DELETE RESTRICT, so they go first.
      await prisma.guestbookEntry.deleteMany({
        where: { invitationId: { in: invitationIds } },
      });
      await prisma.invitationFeatureSettings.deleteMany({
        where: { invitationId: { in: invitationIds } },
      });
      await prisma.invitation.deleteMany({ where: { id: { in: invitationIds } } });
      await prisma.templateVersion.deleteMany({ where: { templateId: { in: templateIds } } });
      await prisma.template.deleteMany({ where: { id: { in: templateIds } } });
      await prisma.packageFeature.deleteMany({ where: { packageId: { in: packageIds } } });
      await prisma.package.deleteMany({ where: { id: { in: packageIds } } });
      await prisma.feature.deleteMany({ where: { id: { in: featureIds } } });
      // Every signature count this suite wrote is keyed by one of its own invitations.
      await prisma.rateLimit.deleteMany({
        where: {
          OR: invitationIds.map((id) => ({ key: { startsWith: `guestbook|${id}|` } })),
        },
      });
      await prisma.user.deleteMany({ where: { id: { in: userIds } } });
      await prisma.category.deleteMany({ where: { id: { in: categoryIds } } });
    } finally {
      await prisma.$disconnect();
    }
  });

  async function newOwner(): Promise<string> {
    sequence += 1;
    const created = await prisma.user.create({
      data: { email: `f7-guestbook-${sequence}-${runId}@example.test` },
    });
    userIds.push(created.id);
    return created.id;
  }

  /** A seeded feature key, reused when the catalog already has it and removed only when this suite created it. */
  async function feature(key: string): Promise<string> {
    const stored = await prisma.feature.findUnique({ where: { key } });
    if (stored !== null) {
      return stored.id;
    }
    const created = await prisma.feature.create({ data: { key, name: key } });
    featureIds.push(created.id);
    return created.id;
  }

  /** A PUBLISHED version of a PUBLISHED template and an ACTIVE package with the given feature keys. */
  async function newCatalog(featureKeys: readonly string[]) {
    sequence += 1;
    const category = await prisma.category.create({
      data: { key: `f7-category-${sequence}-${runId}`, name: "Categoría" },
    });
    categoryIds.push(category.id);
    const template = await prisma.template.create({
      data: {
        categoryId: category.id,
        key: `f7-template-${sequence}-${runId}`,
        name: "Plantilla",
        status: "PUBLISHED",
      },
    });
    templateIds.push(template.id);
    const version = await prisma.templateVersion.create({
      data: {
        templateId: template.id,
        version: 1,
        status: "PUBLISHED",
        componentKey: RENDERER,
        schema: { type: "object", required: [], properties: {} },
        configuration: { componentKey: RENDERER },
      },
    });
    const createdPackage = await prisma.package.create({
      data: {
        key: `f7-package-${sequence}-${runId}`,
        name: "Paquete",
        status: "ACTIVE",
        packageFeatures: {
          create: await Promise.all(
            featureKeys.map(async (key) => ({ featureId: await feature(key) })),
          ),
        },
      },
    });
    packageIds.push(createdPackage.id);
    return { versionId: version.id, packageId: createdPackage.id };
  }

  function newSlug(): string {
    sequence += 1;
    return `f7-${runId.slice(0, 8)}-${sequence}`;
  }

  /** A published invitation created through the repository, as the owner routes leave it. */
  async function newPublished(
    featureKeys: readonly string[] = ["GUESTBOOK"],
    options: { ownerId?: string; publish?: boolean; expiresAt?: Date | null } = {},
  ) {
    const ownerId = options.ownerId ?? (await newOwner());
    const catalogState = await newCatalog(featureKeys);
    const created = await invitations.create({
      ownerId,
      templateVersionId: catalogState.versionId,
      packageId: catalogState.packageId,
      slug: newSlug(),
      content: {},
      rsvpPartyLimit: 4,
    });
    invitationIds.push(created.id);
    if (options.publish !== false) {
      assert.ok(
        await invitations.publish(ownerId, created.id, new Date("2026-12-01T10:00:00.000Z")),
      );
    }
    if (options.expiresAt !== undefined) {
      // The publication sets the package's own expiry; a test that needs an elapsed one writes it directly, as the
      // clock would have done.
      await prisma.invitation.update({
        where: { id: created.id },
        data: { expiresAt: options.expiresAt },
      });
    }
    return { invitation: created, ownerId, ...catalogState };
  }

  /** The first page of the owner's read, exactly as a request that names neither cursor nor page size resolves it. */
  const OWNER_FIRST_PAGE = { cursor: null, limit: GUESTBOOK_OWNER_ENTRIES_MAX } as const;

  const ENTRY = {
    authorName: "Tía Rosa",
    message: "¡Que este día sea tan hermoso como tú! Te queremos mucho.",
  };

  describe("the additive migration", () => {
    it("stores the signature, the message, and the default state of an entry", async () => {
      const { invitation } = await newPublished();

      await prisma.guestbookEntry.create({
        data: { invitationId: invitation.id, ...ENTRY },
      });

      const stored = await prisma.guestbookEntry.findFirstOrThrow({
        where: { invitationId: invitation.id },
      });
      assert.equal(stored.authorName, ENTRY.authorName);
      assert.equal(stored.message, ENTRY.message);
      // A new entry is published at once (L10.6).
      assert.equal(stored.hidden, false);
      assert.ok(stored.createdAt instanceof Date);
    });

    it("refuses a blank, an empty, and an over-wide signature or message", async () => {
      const { invitation } = await newPublished();

      for (const data of [
        { ...ENTRY, authorName: "" },
        { ...ENTRY, authorName: "x".repeat(61) },
        { ...ENTRY, message: "" },
        { ...ENTRY, message: "x".repeat(501) },
      ]) {
        // A blank value is refused by the CHECK the migration adds; a value past the bound is refused by the column's
        // own width before the CHECK can run, and both are refusals of the same row.
        await assert.rejects(
          prisma.guestbookEntry.create({ data: { invitationId: invitation.id, ...data } }),
          /GuestbookEntry_(authorName|message)_length|too long for the column/,
        );
      }
      assert.equal(
        await prisma.guestbookEntry.count({ where: { invitationId: invitation.id } }),
        0,
      );

      // The bounds themselves are accepted, counted in characters.
      await prisma.guestbookEntry.create({
        data: {
          invitationId: invitation.id,
          authorName: "á".repeat(60),
          message: "é".repeat(500),
        },
      });
      assert.equal(
        await prisma.guestbookEntry.count({ where: { invitationId: invitation.id } }),
        1,
      );
    });

    it("keeps the invitation reference RESTRICT, so an invitation with entries is never deleted (L24)", async () => {
      const { invitation } = await newPublished();
      await prisma.guestbookEntry.create({
        data: { invitationId: invitation.id, ...ENTRY },
      });

      await assert.rejects(
        prisma.invitation.delete({ where: { id: invitation.id } }),
        /GuestbookEntry_invitationId_fkey/,
      );
    });
  });

  describe("the wall of messages", () => {
    it("answers the visible entries newest first, at most 50, and never one the owner hid", async () => {
      const { invitation } = await newPublished();
      for (let index = 0; index < 52; index += 1) {
        await prisma.guestbookEntry.create({
          data: {
            invitationId: invitation.id,
            authorName: `Invitado ${index}`,
            message: `Mensaje ${index}`,
            createdAt: new Date(Date.UTC(2026, 11, 1, 10, index)),
          },
        });
      }
      await prisma.guestbookEntry.create({
        data: {
          invitationId: invitation.id,
          authorName: "Oculto",
          message: "No debe verse",
          hidden: true,
          createdAt: new Date(Date.UTC(2026, 11, 1, 23, 0)),
        },
      });

      const visible = await guestbook.findVisible(invitation.id);

      assert.equal(visible.length, 50);
      assert.equal(visible[0]?.authorName, "Invitado 51");
      assert.equal(visible[49]?.authorName, "Invitado 2");
      assert.equal(
        visible.some((entry) => entry.authorName === "Oculto"),
        false,
      );
      assert.deepEqual(await guestbook.readVisibleEntries(invitation.id), [
        { authorName: "Invitado 51", message: "Mensaje 51" },
        { authorName: "Invitado 50", message: "Mensaje 50" },
        ...visible
          .slice(2)
          .map((entry) => ({ authorName: entry.authorName, message: entry.message })),
      ]);
    });

    it("never writes an entry of an unpublished or an expired invitation", async () => {
      const draft = await newPublished(["GUESTBOOK"], { publish: false });
      const expired = await newPublished(["GUESTBOOK"], {
        expiresAt: new Date("2020-01-01T00:00:00.000Z"),
      });

      for (const invitation of [draft.invitation, expired.invitation]) {
        assert.equal(await guestbook.insert(invitation.id, ENTRY), "closed");
        assert.equal(
          await prisma.guestbookEntry.count({ where: { invitationId: invitation.id } }),
          0,
        );
      }

      // The published one writes at the same instant.
      const published = await newPublished();
      assert.equal(await guestbook.insert(published.invitation.id, ENTRY), "stored");
      assert.equal(
        await prisma.guestbookEntry.count({ where: { invitationId: published.invitation.id } }),
        1,
      );
    });

    it("judges the expiry of an entry at the insert's own instant, never at a stale one", async () => {
      // The invitation expired a second ago, while the use case's injected clock is a minute old: the pre-check reads
      // the stale instant and lets the signature through, so only the write itself can refuse it (L10.3).
      const expired = await newPublished(["GUESTBOOK"], {
        expiresAt: new Date(Date.now() - 1_000),
      });
      const staleClock = () => new Date(Date.now() - 60_000);
      const submit = new SubmitPublicGuestbookEntryUseCase(
        invitations,
        catalog,
        guestbook,
        rateLimiter,
        staleClock,
      );

      await assert.rejects(
        submit.execute({
          slug: expired.invitation.slug,
          authorName: "Tía Rosa",
          message: "Llegué tarde",
          honeypot: "",
          clientAddress: "198.18.0.42",
        }),
        /not accepting guestbook entries/,
      );
      assert.equal(
        await prisma.guestbookEntry.count({ where: { invitationId: expired.invitation.id } }),
        0,
      );
    });

    it("refuses a signature or a message with a control character before the write, storing nothing", async () => {
      const { invitation } = await newPublished();
      const submit = new SubmitPublicGuestbookEntryUseCase(
        invitations,
        catalog,
        guestbook,
        rateLimiter,
      );

      // PostgreSQL refuses U+0000 in a text column, so this used to fail as a server fault after the rate limit.
      for (const entry of [
        { authorName: "Tía\u0000Rosa", message: "¡Felicidades!" },
        { authorName: "Tía Rosa", message: "¡Felicidades!\u0000" },
      ]) {
        await assert.rejects(
          submit.execute({
            slug: invitation.slug,
            ...entry,
            honeypot: "",
            clientAddress: "198.18.0.43",
          }),
          InvalidGuestbookEntryError,
          JSON.stringify(entry),
        );
      }
      assert.equal(
        await prisma.guestbookEntry.count({ where: { invitationId: invitation.id } }),
        0,
      );
    });

    it("answers a filled honeypot like a stored signature while storing nothing, and counts the attempt", async () => {
      const { invitation } = await newPublished();
      const submit = new SubmitPublicGuestbookEntryUseCase(
        invitations,
        catalog,
        guestbook,
        rateLimiter,
      );
      const counted = () =>
        prisma.rateLimit.count({
          where: { key: { startsWith: `guestbook|${invitation.id}|` } },
        });
      assert.equal(await counted(), 0);

      assert.equal(
        await submit.execute({
          slug: invitation.slug,
          authorName: "Bot",
          message: "https://spam.example",
          honeypot: "https://spam.example",
          clientAddress: "198.18.0.44",
        }),
        true,
      );

      assert.equal(
        await prisma.guestbookEntry.count({ where: { invitationId: invitation.id } }),
        0,
      );
      // The honeypot is answered after the rate limit, so a bot's dropped signature still spends the address's slot.
      assert.equal(await counted(), 1);
    });

    it("signs through the use case, and answers the public read with the wall only while the package grants it", async () => {
      const granted = await newPublished();
      const basic = await newPublished([]);
      const submit = new SubmitPublicGuestbookEntryUseCase(
        invitations,
        catalog,
        guestbook,
        rateLimiter,
      );
      const publicRead = new GetPublicInvitationUseCase(
        invitations,
        catalog,
        { readPublishedPhotos: async () => ({ photos: [], count: 0 }) },
        undefined,
        undefined,
        guestbook,
      );

      assert.equal(
        await submit.execute({
          slug: granted.invitation.slug,
          authorName: "  Tía   Rosa ",
          message: "  ¡Felicidades!  ",
          honeypot: "",
          clientAddress: "198.18.0.41",
        }),
        true,
      );
      const page = await publicRead.execute(granted.invitation.slug);
      assert.deepEqual(page?.features.guestbook, [
        { authorName: "Tía   Rosa", message: "¡Felicidades!" },
      ]);

      // A package without the key answers no wall at all, and its write is refused without touching the store.
      const basicPage = await publicRead.execute(basic.invitation.slug);
      assert.equal(basicPage?.features.guestbook, null);
      await assert.rejects(
        submit.execute({
          slug: basic.invitation.slug,
          authorName: "Rosa",
          message: "Hola",
          honeypot: "",
          clientAddress: "198.18.0.41",
        }),
        /not accepting guestbook entries/,
      );
      assert.equal(
        await prisma.guestbookEntry.count({ where: { invitationId: basic.invitation.id } }),
        0,
      );
    });

    it("answers the newest 500 entries as the first page, with a cursor for the rest and the counts of the whole wall (L10.6; T1; S2)", async () => {
      const { invitation, ownerId } = await newPublished();
      await prisma.guestbookEntry.createMany({
        data: Array.from({ length: GUESTBOOK_OWNER_ENTRIES_MAX + 2 }, (_unused, index) => ({
          invitationId: invitation.id,
          authorName: `Invitado ${index}`,
          message: `Mensaje ${index}`,
          hidden: index === 0,
          createdAt: new Date(Date.UTC(2026, 11, 1, 10, 0, 0) + index * 1_000),
        })),
      });

      const read = await new GetGuestbookEntriesUseCase(invitations, guestbook).execute(
        ownerId,
        invitation.id,
        OWNER_FIRST_PAGE,
      );

      assert.equal(read?.entries.length, GUESTBOOK_OWNER_ENTRIES_MAX);
      // Newest first, so the first page drops the oldest entries and never the newest ones.
      assert.equal(read?.entries[0]?.authorName, `Invitado ${GUESTBOOK_OWNER_ENTRIES_MAX + 1}`);
      assert.equal(read?.entries.at(-1)?.authorName, "Invitado 2");
      // Another page follows: the cursor names the last row of this one.
      assert.equal(typeof read?.nextCursor, "string");
      // The two counts describe the whole wall, not the page, so the tabs keep their numbers while the owner pages.
      assert.equal(read?.hiddenCount, 1);
      assert.equal(read?.visibleCount, GUESTBOOK_OWNER_ENTRIES_MAX + 1);
    });

    it("pages the owner's read newest first, with a stable order under equal timestamps and no row repeated or skipped (T1; S2)", async () => {
      const { invitation, ownerId } = await newPublished();
      // Every entry signed in the same instant: only the id tie-break orders them, and the cursor must agree with it.
      const instant = new Date(Date.UTC(2026, 11, 1, 10, 0, 0));
      await prisma.guestbookEntry.createMany({
        data: Array.from({ length: 7 }, (_unused, index) => ({
          invitationId: invitation.id,
          authorName: `Invitado ${index}`,
          message: "Mensaje",
          createdAt: instant,
        })),
      });
      const expected = (
        await prisma.guestbookEntry.findMany({
          where: { invitationId: invitation.id },
          select: { id: true },
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        })
      ).map((row) => row.id);
      const read = new GetGuestbookEntriesUseCase(invitations, guestbook);
      const seen: string[] = [];
      let cursor: string | null = null;

      for (let page = 0; page < 10; page += 1) {
        const result = await read.execute(ownerId, invitation.id, { cursor, limit: 2 });

        assert.ok(result);
        seen.push(...result.entries.map((entry) => entry.id));
        // The counts are the whole wall's on every page, so the tabs never move while the owner pages.
        assert.equal(result.visibleCount, 7);
        assert.equal(result.hiddenCount, 0);
        cursor = result.nextCursor;
        if (cursor === null) {
          break;
        }
        assert.equal(result.entries.length, 2, "every page but the last is full");
      }

      assert.equal(cursor, null, "the last page answers no cursor");
      assert.deepEqual(seen, expected);
    });

    it("answers an entry id that is not a uuid as the entry's own 404, keeping a bad invitation id apart", async () => {
      const { invitation, ownerId } = await newPublished();
      const setHidden = new SetGuestbookEntryHiddenUseCase(invitations, guestbook);

      // A malformed entry id names nothing of a valid invitation, so it is the entry's 404 rather than the
      // invitation's (A4, L10.6).
      assert.equal(
        (
          await setHidden.execute({
            ownerId,
            id: invitation.id,
            entryId: "not-an-entry",
            hidden: true,
          })
        ).status,
        "entry-not-found",
      );
      // A malformed invitation id is still the invitation's own 404.
      assert.equal(
        (
          await setHidden.execute({
            ownerId,
            id: "not-an-id",
            entryId: "not-an-entry",
            hidden: true,
          })
        ).status,
        "invitation-not-found",
      );
    });

    it("hides and shows an entry again through the owner's use cases, and answers null for a stranger", async () => {
      const { invitation, ownerId } = await newPublished();
      const stored = await prisma.guestbookEntry.create({
        data: { invitationId: invitation.id, ...ENTRY },
      });
      const read = new GetGuestbookEntriesUseCase(invitations, guestbook);
      const setHidden = new SetGuestbookEntryHiddenUseCase(invitations, guestbook);

      const before = await read.execute(ownerId, invitation.id, OWNER_FIRST_PAGE);
      assert.deepEqual(
        { visible: before?.visibleCount, hidden: before?.hiddenCount },
        { visible: 1, hidden: 0 },
      );

      const hidden = await setHidden.execute({
        ownerId,
        id: invitation.id,
        entryId: stored.id,
        hidden: true,
      });
      assert.equal(hidden.status, "ok");
      assert.equal(
        await prisma.guestbookEntry.count({
          where: { invitationId: invitation.id, hidden: true },
        }),
        1,
      );
      assert.equal(await prisma.guestbookEntry.count({ where: { id: stored.id } }), 1);

      const shown = await setHidden.execute({
        ownerId,
        id: invitation.id,
        entryId: stored.id,
        hidden: false,
      });
      assert.equal(shown.status, "ok");
      // Idempotent: showing a visible entry keeps it visible, and hiding it twice keeps it hidden.
      assert.equal(
        (
          await setHidden.execute({
            ownerId,
            id: invitation.id,
            entryId: stored.id,
            hidden: false,
          })
        ).status,
        "ok",
      );

      // A stranger reads nothing and changes nothing.
      const stranger = await newOwner();
      assert.equal(await read.execute(stranger, invitation.id, OWNER_FIRST_PAGE), null);
      assert.equal(
        (
          await setHidden.execute({
            ownerId: stranger,
            id: invitation.id,
            entryId: stored.id,
            hidden: true,
          })
        ).status,
        "invitation-not-found",
      );
      assert.equal(
        (
          await setHidden.execute({
            ownerId,
            id: invitation.id,
            entryId: randomUUID(),
            hidden: true,
          })
        ).status,
        "entry-not-found",
      );
      assert.equal(
        (await prisma.guestbookEntry.findUniqueOrThrow({ where: { id: stored.id } })).hidden,
        false,
      );
    });
  });

  describe("the total cap of the wall (T1; S1)", () => {
    /** Every entry of one invitation, visible and hidden together. */
    const countEntries = (invitationId: string) =>
      prisma.guestbookEntry.count({ where: { invitationId } });

    /** The guest's signature through a use case bound to the given repository (its cap included). */
    it("accepts the thousandth counted signature and refuses the next one, storing nothing (S1)", async () => {
      const { invitation } = await newPublished();
      // The cap is the product's number, not a test one: 999 stored entries leave exactly one free place.
      assert.equal(GUESTBOOK_MAX_COUNTED_ENTRIES, 1_000);
      await prisma.guestbookEntry.createMany({
        data: Array.from({ length: GUESTBOOK_MAX_COUNTED_ENTRIES - 1 }, (_unused, index) => ({
          invitationId: invitation.id,
          authorName: `Invitado ${index}`,
          message: `Mensaje ${index}`,
        })),
      });
      const submit = new SubmitPublicGuestbookEntryUseCase(
        invitations,
        catalog,
        guestbook,
        rateLimiter,
      );

      // The thousandth entry still fits...
      assert.equal(
        await submit.execute({
          slug: invitation.slug,
          ...ENTRY,
          honeypot: "",
          clientAddress: "198.18.0.71",
        }),
        true,
      );
      assert.equal(await countEntries(invitation.id), GUESTBOOK_MAX_COUNTED_ENTRIES);

      // ...and the next one is refused with the cap's own error, storing nothing.
      await assert.rejects(
        submit.execute({
          slug: invitation.slug,
          authorName: "Tardía",
          message: "Ya no cabe",
          honeypot: "",
          clientAddress: "198.18.0.72",
        }),
        GuestbookFullError,
      );
      assert.equal(await countEntries(invitation.id), GUESTBOOK_MAX_COUNTED_ENTRIES);
    });

    it("counts the visible entries only: hiding one frees a place, and showing it again past the cap is refused (S1)", async () => {
      const { invitation, ownerId } = await newPublished();
      // A smaller cap, injected so the boundary needs no thousand rows: the same statement proves the rule.
      const capped = new PrismaGuestbookRepository(prisma, 2);
      const submit = new SubmitPublicGuestbookEntryUseCase(
        invitations,
        catalog,
        capped,
        rateLimiter,
      );
      const sign = (authorName: string, clientAddress: string) =>
        submit.execute({
          slug: invitation.slug,
          authorName,
          message: "¡Felicidades!",
          honeypot: "",
          clientAddress,
        });

      assert.equal(await sign("Primera", "198.18.0.81"), true);
      assert.equal(await sign("Segunda", "198.18.0.82"), true);
      // The third counted entry is over the cap of two, and nothing is stored for it.
      await assert.rejects(sign("Tercera", "198.18.0.83"), GuestbookFullError);
      assert.equal(await countEntries(invitation.id), 2);

      // Hiding one frees its place without deleting anything, so the next signature fits...
      const entries = await prisma.guestbookEntry.findMany({
        where: { invitationId: invitation.id },
        orderBy: { createdAt: "asc" },
      });
      const first = entries[0];
      assert.ok(first);
      const hide = new SetGuestbookEntryHiddenUseCase(invitations, capped);
      assert.equal(
        (await hide.execute({ ownerId, id: invitation.id, entryId: first.id, hidden: true }))
          .status,
        "ok",
      );
      assert.equal(await sign("Cuarta", "198.18.0.84"), true);
      assert.equal(await countEntries(invitation.id), 3);

      // ...and showing the hidden one again would be the third counted entry, so the moderation write is refused.
      assert.deepEqual(
        await hide.execute({ ownerId, id: invitation.id, entryId: first.id, hidden: false }),
        { status: "full" },
      );
      assert.equal(
        (await prisma.guestbookEntry.findUniqueOrThrow({ where: { id: first.id } })).hidden,
        true,
      );
    });

    it("spends no slot and stores nothing for a signature the domain refuses or the honeypot drops (S1)", async () => {
      const { invitation } = await newPublished();
      const capped = new PrismaGuestbookRepository(prisma, 1);
      const submit = new SubmitPublicGuestbookEntryUseCase(
        invitations,
        catalog,
        capped,
        rateLimiter,
      );

      // A dropped signature and a refused one never reach the write, so the one place stays free.
      assert.equal(
        await submit.execute({
          slug: invitation.slug,
          authorName: "Bot",
          message: "https://spam.example",
          honeypot: "https://spam.example",
          clientAddress: "198.18.0.91",
        }),
        true,
      );
      await assert.rejects(
        submit.execute({
          slug: invitation.slug,
          authorName: " ",
          message: "Hola",
          honeypot: "",
          clientAddress: "198.18.0.92",
        }),
        InvalidGuestbookEntryError,
      );
      assert.equal(await countEntries(invitation.id), 0);

      assert.equal(
        await submit.execute({
          slug: invitation.slug,
          ...ENTRY,
          honeypot: "",
          clientAddress: "198.18.0.93",
        }),
        true,
      );
      assert.equal(await countEntries(invitation.id), 1);
    });
  });

  describe("the rate limit on the shared store", () => {
    it("admits ten signatures per address and invitation, and refuses the eleventh", async () => {
      const { invitation } = await newPublished();
      const address = "198.18.0.51";

      for (let attempt = 1; attempt <= 10; attempt += 1) {
        assert.equal(await rateLimiter.consume(invitation.id, address), true, String(attempt));
      }
      assert.equal(await rateLimiter.consume(invitation.id, address), false);
      // Another address and another invitation keep their own budget.
      assert.equal(await rateLimiter.consume(invitation.id, "198.18.0.52"), true);
      const other = await newPublished();
      assert.equal(await rateLimiter.consume(other.invitation.id, address), true);
    });

    it("stores a hashed key: the address never appears in the RateLimit row", async () => {
      const { invitation } = await newPublished();
      await rateLimiter.consume(invitation.id, "198.18.0.61");

      const rows = await prisma.rateLimit.findMany({
        where: { key: { startsWith: `guestbook|${invitation.id}|` } },
      });

      assert.equal(rows.length, 1);
      assert.equal(rows[0]?.key.includes("198.18.0.61"), false);
      assert.match(rows[0]?.key ?? "", /^guestbook\|[0-9a-f-]{36}\|[0-9a-f]{64}$/);
    });
  });
});

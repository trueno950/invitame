import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { InvitationsClient } from "../server/invitations-api.ts";
import { createInvitation } from "./invitations.ts";
import { requestSignInCode, signInWithCode } from "./sign-in.ts";
import { chooserAddress, previewAddress } from "./template-steps.ts";

// Security boundaries (odd/tasks/start-without-account.md; S2, S4): the old address redirect and the two values the
// create posts, derived from the request and not from the writer's own tests.

const BASE = "https://invitame.test";

function created(calls: unknown[]): InvitationsClient {
  return new Proxy(
    {
      create: async (input: unknown) => {
        calls.push(input);
        return { ok: true, value: { id: "0b6f3e0e-8c1e-4b8e-9a51-2f7d1c3a9e10" } };
      },
    },
    {
      get: (target, property) =>
        Reflect.get(target, property) ??
        (() => {
          throw new Error(`unexpected client call: ${String(property)}`);
        }),
    },
  ) as unknown as InvitationsClient;
}

describe("chooserAddress (S2)", () => {
  const hostile: Array<Record<string, string | string[] | undefined>> = [
    { paso: "3", redirect: "https://evil.example/" },
    { paso: "3", next: "//evil.example/" },
    { paso: "3", ocasion: "//evil.example" },
    { paso: "3", host: "evil.example" },
    { paso: "3", tema: "\\\\evil.example" },
    { paso: "3", paquete: "@evil.example" },
    { paso: "3", ocasion: ["birthday", "//evil.example"] },
    { "https://evil.example/": "1" },
  ];

  it("always answers a same-origin /crear path, whatever the query holds", () => {
    for (const query of hostile) {
      const target = chooserAddress(query);
      const url = new URL(target, BASE);

      assert.equal(target.startsWith("/crear"), true, target);
      assert.equal(url.origin, BASE, target);
      assert.equal(url.pathname, "/crear", target);
      assert.equal(url.host, "invitame.test", target);
    }
  });

  it("keeps the whole query so the old link still lands on its step", () => {
    assert.equal(
      chooserAddress({ paso: "3", ocasion: "birthday" }),
      "/crear?paso=3&ocasion=birthday",
    );
    assert.equal(chooserAddress({}), "/crear");
  });

  it("answers the preview address on the same origin too", () => {
    const target = previewAddress("0b6f3e0e-8c1e-4b8e-9a51-2f7d1c3a9e10", {
      next: "//evil.example",
    });
    const url = new URL(target, BASE);

    assert.equal(target.startsWith("/crear/vista/"), true, target);
    assert.equal(url.origin, BASE, target);
  });
});

describe("createInvitation payload (S3)", () => {
  it("posts only the version and the package, even when the form carries more", async () => {
    const calls: unknown[] = [];
    const form = new FormData();
    for (const [name, value] of Object.entries({
      templateVersionId: "4b6f3e0e-8c1e-4b8e-9a51-2f7d1c3a9e14",
      packageId: "5b6f3e0e-8c1e-4b8e-9a51-2f7d1c3a9e15",
      email: "guest@example.test",
      otp: "123456",
      ownerId: "someone-else",
      redirect: "https://evil.example/",
    })) {
      form.set(name, value);
    }

    await createInvitation(created(calls), form);

    assert.equal(calls.length, 1);
    assert.deepEqual(Object.keys(calls[0] as object).sort(), ["packageId", "templateVersionId"]);
    assert.deepEqual(calls[0], {
      templateVersionId: "4b6f3e0e-8c1e-4b8e-9a51-2f7d1c3a9e14",
      packageId: "5b6f3e0e-8c1e-4b8e-9a51-2f7d1c3a9e15",
    });
  });
});

describe("sign-in requests (S4)", () => {
  function recorder(): { calls: Array<{ url: string; init: RequestInit }>; fetch: typeof fetch } {
    const calls: Array<{ url: string; init: RequestInit }> = [];
    const fake = (async (url: string, init: RequestInit) => {
      calls.push({ url: String(url), init });
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    }) as unknown as typeof fetch;
    return { calls, fetch: fake };
  }

  it("sends the email only in a POST body to /api/auth, never in the URL", async () => {
    const { calls, fetch } = recorder();

    await requestSignInCode(fetch, "guest@example.test");

    assert.equal(calls.length, 1);
    const [call] = calls;
    assert.equal(call?.init.method, "POST");
    assert.equal(call?.init.credentials, "same-origin");
    assert.equal(String(call?.url).includes("?"), false, String(call?.url));
    assert.equal(String(call?.url).includes("guest@example.test"), false, String(call?.url));
    assert.equal(String(call?.url).includes("@"), false, String(call?.url));
    assert.equal(String(call?.url).startsWith("/api/auth/"), true, String(call?.url));
    const headers = new Headers(call?.init.headers);
    assert.deepEqual([...headers.keys()], ["content-type"]);
    assert.equal(JSON.stringify(Object.fromEntries(headers)).includes("guest@"), false);
    assert.deepEqual(JSON.parse(String(call?.init.body)), {
      email: "guest@example.test",
      type: "sign-in",
    });
  });

  it("sends the code only in a POST body to /api/auth, never in the URL", async () => {
    const { calls, fetch } = recorder();

    await signInWithCode(fetch, "guest@example.test", "123456");

    const [call] = calls;
    assert.equal(call?.init.method, "POST");
    assert.equal(String(call?.url).includes("?"), false);
    assert.equal(String(call?.url).includes("123456"), false);
    assert.equal(String(call?.url).includes("guest@"), false);
    assert.equal(String(call?.url), "/api/auth/sign-in/email-otp");
    assert.deepEqual(JSON.parse(String(call?.init.body)), {
      email: "guest@example.test",
      otp: "123456",
    });
  });
});

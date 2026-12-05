import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, beforeEach, describe, it } from "node:test";

import { ApiClientError } from "./api-client.ts";
import type { CreatorPackage, CreatorTemplate } from "./invitations-api.ts";
import { createPublicChooserCatalogClient } from "./public-chooser-api.ts";

// The web server's client of the public chooser's catalog (odd/tasks/start-without-account.md; S2, S3). A visitor
// without a session chooses occasion, design, palette, and package, so the chooser reads the catalog anonymously: the
// call carries no cookie at all, keeps the web-to-API proxy secret, and parses both answers with the creator reads'
// own parsers, because the API answers the creator shape minus the version `schema`.

const PROXY_SECRET = randomBytes(32).toString("base64url");
const TEMPLATES_PATH = "/public/catalog/chooser/templates";
const PACKAGES_PATH = "/public/catalog/chooser/packages";

const TEMPLATE_ID = "0b6f3e0e-8c1e-4b8e-9a51-000000000001";
const VERSION_ID = "0b6f3e0e-8c1e-4b8e-9a51-000000000002";
const PACKAGE_ID = "0b6f3e0e-8c1e-4b8e-9a51-000000000003";

const CONFIGURATION = { componentKey: "birthday-map-01", theme: "dinosaurs" };

/** One published template as the public read answers it: no version schema, no owner, no status, no timestamp. */
const TEMPLATE_BODY = {
  id: TEMPLATE_ID,
  key: "birthday-map-01",
  name: "Mapa",
  description: null,
  category: { key: "birthday", name: "Cumpleaños" },
  publishedVersion: {
    id: VERSION_ID,
    version: 3,
    componentKey: "birthday-map-01",
    configuration: CONFIGURATION,
  },
};

/** The same template as the chooser uses it: the parser leaves the absent schema unread. */
const TEMPLATE: CreatorTemplate = {
  id: TEMPLATE_ID,
  key: "birthday-map-01",
  name: "Mapa",
  description: null,
  category: { key: "birthday", name: "Cumpleaños" },
  publishedVersion: {
    id: VERSION_ID,
    version: 3,
    componentKey: "birthday-map-01",
    schema: undefined,
    configuration: CONFIGURATION,
  },
};

/** One active package as the public read answers it, with the id the create form submits. */
const PACKAGE: CreatorPackage = {
  id: PACKAGE_ID,
  key: "basic",
  name: "Basic",
  description: "Una selección inicial.",
  currentPrice: { amountMinor: 19_900, currency: "MXN" },
  includedFeatureKeys: ["COUNTDOWN", "MAP"],
  durationDays: 180,
};

interface Received {
  method: string;
  url: string;
  headers: IncomingMessage["headers"];
  body: string;
}

let apiOrigin = "";
let received: Received[] = [];
let respond: (request: Received, response: ServerResponse) => void = () => {};
const server = createServer((request, response) => {
  const chunks: Buffer[] = [];
  request.on("data", (chunk: Buffer) => chunks.push(chunk));
  request.on("end", () => {
    const entry: Received = {
      method: request.method ?? "",
      url: request.url ?? "",
      headers: request.headers,
      body: Buffer.concat(chunks).toString("utf8"),
    };
    received.push(entry);
    respond(entry, response);
  });
});

before(async () => {
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  apiOrigin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

after(async () => {
  server.closeAllConnections();
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

function answer(status: number, body: unknown) {
  respond = (_request, response) => {
    response.writeHead(status, { "content-type": "application/json" });
    response.end(typeof body === "string" ? body : JSON.stringify(body));
  };
}

beforeEach(() => {
  received = [];
  answer(200, []);
});

function client() {
  return createPublicChooserCatalogClient({
    config: {
      apiOrigin,
      publicWebOrigin: undefined,
      proxySecret: PROXY_SECRET,
      clientIpHeader: "x-invitame-client-ip",
      edgeClientIpHeader: "x-real-ip",
    },
  });
}

describe("public chooser templates", () => {
  it("calls GET /public/catalog/chooser/templates with the proxy secret and no cookie", async () => {
    answer(200, [TEMPLATE_BODY]);

    assert.deepEqual(await client().listTemplates(), [TEMPLATE]);

    assert.equal(received.length, 1);
    const request = received[0];
    assert.equal(request?.method, "GET");
    assert.equal(request?.url, TEMPLATES_PATH);
    // A visitor without a session has no session cookie to forward, not even an empty one.
    assert.equal(request?.headers.cookie, undefined);
    assert.equal(request?.headers["x-invitame-proxy-secret"], PROXY_SECRET);
    assert.equal(request?.body, "");
  });

  it("keeps the version configuration and leaves the absent schema unread", async () => {
    answer(200, [TEMPLATE_BODY]);

    const [template] = await client().listTemplates();

    assert.deepEqual(template?.publishedVersion.configuration, CONFIGURATION);
    assert.equal(template?.publishedVersion.id, VERSION_ID);
    assert.equal(template?.publishedVersion.schema, undefined);
  });

  it("drops a field the chooser does not read, such as an owner or a status", async () => {
    answer(200, [
      {
        ...TEMPLATE_BODY,
        ownerId: "0b6f3e0e-8c1e-4b8e-9a51-0000000000ff",
        status: "PUBLISHED",
        publishedVersion: {
          ...TEMPLATE_BODY.publishedVersion,
          createdAt: "2026-01-01T00:00:00.000Z",
        },
      },
    ]);

    assert.deepEqual(await client().listTemplates(), [TEMPLATE]);
  });

  it("accepts an empty catalog, so the chooser states that nothing is published", async () => {
    answer(200, []);

    assert.deepEqual(await client().listTemplates(), []);
  });
});

describe("public chooser packages", () => {
  it("calls GET /public/catalog/chooser/packages with the id the create form submits", async () => {
    answer(200, [
      {
        id: PACKAGE_ID,
        key: "basic",
        name: "Basic",
        description: "Una selección inicial.",
        currentPrice: { amountMinor: 19_900, currency: "MXN" },
        includedFeatureKeys: ["COUNTDOWN", "MAP"],
        // How long the invitation stays live once published, so the plan can show «180 días» (S6).
        durationDays: 180,
        status: "ACTIVE",
      },
    ]);

    assert.deepEqual(await client().listPackages(), [PACKAGE]);

    assert.equal(received.length, 1);
    assert.equal(received[0]?.url, PACKAGES_PATH);
    assert.equal(received[0]?.headers.cookie, undefined);
    assert.equal(received[0]?.headers["x-invitame-proxy-secret"], PROXY_SECRET);
  });
});

describe("public chooser catalog outcomes", () => {
  it("throws unavailable for a 5xx and rejected for any other refusal", async () => {
    answer(503, { code: "SOMETHING_ELSE" });
    await assert.rejects(client().listTemplates(), {
      name: "ApiClientError",
      kind: "unavailable",
      status: 503,
    });

    answer(401, { code: "UNAUTHORIZED" });
    await assert.rejects(client().listPackages(), (error: unknown) => {
      assert.ok(error instanceof ApiClientError);
      assert.equal(error.kind, "rejected");
      assert.equal(error.status, 401);
      return true;
    });
  });

  it("throws invalid-response for a body that breaks the creator contract", async () => {
    for (const body of [
      "not json",
      {},
      [null],
      [{ ...TEMPLATE_BODY, id: "not-a-uuid" }],
      [{ ...TEMPLATE_BODY, publishedVersion: { ...TEMPLATE_BODY.publishedVersion, id: "x" } }],
      [{ ...TEMPLATE_BODY, category: { key: "", name: "Cumpleaños" } }],
    ]) {
      answer(200, body);
      await assert.rejects(client().listTemplates(), (error: unknown) => {
        assert.ok(error instanceof ApiClientError, JSON.stringify(body));
        assert.equal(error.kind, "invalid-response", JSON.stringify(body));
        return true;
      });
    }

    for (const body of [
      "not json",
      {},
      [null],
      [{ ...PACKAGE, id: "x" }],
      [{ ...PACKAGE, key: "" }],
    ]) {
      answer(200, body);
      await assert.rejects(client().listPackages(), (error: unknown) => {
        assert.ok(error instanceof ApiClientError, JSON.stringify(body));
        assert.equal(error.kind, "invalid-response", JSON.stringify(body));
        return true;
      });
    }
  });
});

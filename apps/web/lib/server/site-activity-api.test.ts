import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, beforeEach, describe, it } from "node:test";

import type { WebServerConfig } from "./config.ts";
import {
  SITE_ACTIVITY_COUNT_FAILED,
  SITE_ACTIVITY_PATH,
  isPrefetchRequest,
  recordSiteActivity,
} from "./site-activity-api.ts";

// The web server's fire-and-forget counter of the landing and of the public chooser (T8; S8). A page never waits for it
// and never fails because of it: the call keeps the web-to-API proxy secret, sends no cookie at all, and every failure —
// a refusal, an outage, a body it cannot read — becomes one structured line without personal data. What the page shows
// is identical whether the counter is healthy or not.

const PROXY_SECRET = randomBytes(32).toString("base64url");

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

function answer(status: number) {
  respond = (_request, response) => {
    response.writeHead(status, { "content-type": "application/json" });
    response.end("");
  };
}

beforeEach(() => {
  received = [];
  answer(204);
});

function config(overrides: Partial<WebServerConfig> = {}): WebServerConfig {
  return {
    apiOrigin,
    publicWebOrigin: undefined,
    proxySecret: PROXY_SECRET,
    clientIpHeader: "x-invitame-client-ip",
    edgeClientIpHeader: "x-real-ip",
    ...overrides,
  };
}

/** Runs one record while capturing the process's log, so the test observes exactly the lines it writes. */
async function logged(run: () => Promise<void>): Promise<string[]> {
  const lines: string[] = [];
  const original = console.error;
  console.error = (...values: unknown[]) => {
    lines.push(values.map((value) => String(value)).join(" "));
  };
  try {
    await run();
  } finally {
    console.error = original;
  }

  return lines;
}

describe("recording one site opening", () => {
  it("posts the source with the proxy secret and no cookie, and resolves", async () => {
    await recordSiteActivity("LANDING_VIEW", { config: config() });

    assert.equal(received.length, 1);
    const request = received[0];
    assert.equal(request?.method, "POST");
    assert.equal(request?.url, SITE_ACTIVITY_PATH);
    assert.equal(request?.headers["x-invitame-proxy-secret"], PROXY_SECRET);
    // A visitor of the landing has no session, so the call carries no cookie, not even an empty one.
    assert.equal(request?.headers.cookie, undefined);
    assert.deepEqual(JSON.parse(request?.body ?? ""), { source: "LANDING_VIEW" });
  });

  it("counts the chooser as its own source", async () => {
    await recordSiteActivity("CHOOSER_VIEW", { config: config() });

    assert.deepEqual(JSON.parse(received[0]?.body ?? ""), { source: "CHOOSER_VIEW" });
  });

  it("keeps the proxy secret optional, as the API allows outside production", async () => {
    await recordSiteActivity("LANDING_VIEW", { config: config({ proxySecret: undefined }) });

    assert.equal(received[0]?.headers["x-invitame-proxy-secret"], undefined);
  });

  it("never throws when the API refuses, and leaves one line without personal data", async () => {
    answer(500);

    const lines = await logged(() => recordSiteActivity("LANDING_VIEW", { config: config() }));

    assert.equal(lines.length, 1, lines.join("\n"));
    assert.deepEqual(JSON.parse(lines[0] ?? ""), {
      event: SITE_ACTIVITY_COUNT_FAILED,
      source: "LANDING_VIEW",
      status: 500,
    });
  });

  it("never throws when the API is unreachable, and leaves one line with the failure's class", async () => {
    const lines = await logged(() =>
      recordSiteActivity("CHOOSER_VIEW", {
        config: config({ apiOrigin: "http://127.0.0.1:1" }),
      }),
    );

    assert.equal(lines.length, 1, lines.join("\n"));
    const line = JSON.parse(lines[0] ?? "") as Record<string, unknown>;
    assert.equal(line.event, SITE_ACTIVITY_COUNT_FAILED);
    assert.equal(line.source, "CHOOSER_VIEW");
    assert.equal(line.error, "ApiClientError");
    assert.equal(line.kind, "unavailable");
    // Nothing about a visitor, a cookie, or a token: the line is an operational signal, not a record of a person.
    assert.equal(lines[0]?.includes("better-auth"), false);
  });

  it("keeps the record call fire-and-forget: the caller can await it and still gets no failure", async () => {
    answer(400);

    const lines = await logged(() => recordSiteActivity("LANDING_VIEW", { config: config() }));

    assert.equal(lines.length, 1);
    assert.equal((JSON.parse(lines[0] ?? "") as { status?: number }).status, 400);
  });
});

describe("isPrefetchRequest", () => {
  it("recognises the router's own prefetch of a Link target", () => {
    assert.equal(isPrefetchRequest(new Headers({ "next-router-prefetch": "1" })), true);
    assert.equal(
      isPrefetchRequest(
        new Headers({ "next-router-prefetch": "1", "next-router-segment-prefetch": "/_full" }),
      ),
      true,
    );
  });

  it("recognises the standard purpose signal", () => {
    assert.equal(isPrefetchRequest(new Headers({ purpose: "prefetch" })), true);
    assert.equal(isPrefetchRequest(new Headers({ purpose: "Prefetch" })), true);
  });

  it("counts a real page request, including a client navigation", () => {
    assert.equal(isPrefetchRequest(new Headers()), false);
    assert.equal(isPrefetchRequest(new Headers({ rsc: "1" })), false);
    assert.equal(isPrefetchRequest(new Headers({ purpose: "navigate" })), false);
    assert.equal(isPrefetchRequest(new Headers({ "next-router-prefetch": "0" })), false);
  });
});

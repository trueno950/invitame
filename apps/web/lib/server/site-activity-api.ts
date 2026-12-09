import { ApiClientError, type ApiClientOptions, sendApiRequest } from "./api-client.ts";
import { getWebServerConfig } from "./config.ts";
import { errorClass } from "./server-log.ts";

/**
 * The web server's fire-and-forget counter of the landing and of the public chooser (T8; S8, L4, L8 «8 si»). Both pages
 * are anonymous server renders, so the API cannot see that one was opened unless this server says so; the call keeps the
 * web-to-API proxy secret, sends no cookie at all, and carries one field — which page was opened.
 *
 * A page must never wait for it and must never fail because of it: `recordSiteActivity` resolves even when the API
 * refuses, is unreachable, or answers something this client cannot read, and leaves one structured line with the event,
 * the source, and the failure's class or status. Nothing about a visitor is sent, kept, or logged, so the line is an
 * operational signal and not a record of a person.
 *
 * The counter does not count a prefetch. This Next.js version's router asks for a `<Link>` target ahead of time and
 * marks that request with `next-router-prefetch: 1` (`app-router-headers.js`, and the segment-cache fetches that set it
 * next to `next-router-segment-prefetch`), which `isPrefetchRequest` reads; the standard `purpose: prefetch` is honored
 * too. A prefetch the visitor never follows is therefore never counted as an «apertura».
 *
 * This module deliberately has no `server-only` marker, so `node --test` can prove the call; the wiring that imports it
 * is a server component.
 */

/** The one route that counts a site opening (S8). */
export const SITE_ACTIVITY_PATH = "/public/site-activity";

/** The line a failed count leaves: the event, the source, and the failure, never a visitor. */
export const SITE_ACTIVITY_COUNT_FAILED = "site_activity_count_failed";

/** The two pages the API accepts (S8), kept equal to the API's own allow-list by hand. */
export const SITE_ACTIVITY_SOURCES = ["LANDING_VIEW", "CHOOSER_VIEW"] as const;

/** One counted page: the landing or the public chooser at `/crear`. */
export type SiteActivitySource = (typeof SITE_ACTIVITY_SOURCES)[number];

/** The little of a request this module reads: Next's own request headers expose `get`. */
export interface HeaderSource {
  get(name: string): string | null;
}

/**
 * Whether the request is the router's own prefetch rather than a page a visitor is reading. Next 16 marks a prefetch of a
 * `<Link>` target with `next-router-prefetch: 1`, and the standard `purpose: prefetch` is honored for the same reason.
 * A client navigation carries neither, so it counts as the opening it is.
 */
export function isPrefetchRequest(request: HeaderSource): boolean {
  if (request.get("next-router-prefetch") === "1") {
    return true;
  }

  return request.get("purpose")?.toLowerCase() === "prefetch";
}

export interface SiteActivityOptions {
  /** The validated web configuration; read on the first call when omitted. */
  readonly config?: ApiClientOptions["config"];
  /** The request primitive a test substitutes; the runtime uses the platform's `fetch`. */
  readonly fetch?: typeof fetch;
}

/**
 * Counts one served opening of one anonymous page. It never rejects: a failure is one line and nothing else, so a page
 * renders exactly the same whether the counter is healthy or not.
 */
export async function recordSiteActivity(
  source: SiteActivitySource,
  options: SiteActivityOptions = {},
): Promise<void> {
  try {
    const { status } = await sendApiRequest(
      {
        config: options.config ?? getWebServerConfig(),
        ...(options.fetch === undefined ? {} : { fetch: options.fetch }),
      },
      { method: "POST", path: SITE_ACTIVITY_PATH, body: { source } },
      // The answer's body is never read: a count is a side effect, not a value this server keeps.
      () => false,
    );

    if (status < 200 || status >= 300) {
      logFailure(source, { status });
    }
  } catch (error) {
    logFailure(source, { error });
  }
}

/** One JSON line, without a message, a cookie, a token, or anything about a visitor. */
function logFailure(
  source: SiteActivitySource,
  failure: { status?: number; error?: unknown },
): void {
  try {
    console.error(
      JSON.stringify({
        event: SITE_ACTIVITY_COUNT_FAILED,
        source,
        ...(failure.status === undefined ? {} : { status: failure.status }),
        ...(failure.error === undefined ? {} : failureFields(failure.error)),
      }),
    );
  } catch {
    // A failing log must never change a page.
  }
}

/** The error's class, the client's fixed failure kind, and the class of its cause: never a message or a body. */
function failureFields(error: unknown): Record<string, unknown> {
  return {
    error: errorClass(error),
    ...(error instanceof ApiClientError ? { kind: error.kind } : {}),
    ...(error instanceof Error && error.cause !== undefined
      ? { cause: errorClass(error.cause) }
      : {}),
  };
}

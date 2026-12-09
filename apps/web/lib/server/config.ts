import { AUTH_PROXY_SECRET_HEADER } from "./proxy-headers.ts";

/**
 * Server-only settings of the web runtime (M2 T8b; L33, L36). None of them has the `NEXT_PUBLIC_`
 * prefix, so Next.js never inlines them into a browser bundle, and only server modules import this
 * file. They are validated when the Node.js server starts (`instrumentation.ts`) and on first use,
 * never at import, so `next build` needs none of them.
 */
export interface WebServerConfig {
  /** Internal origin of the API, from `API_ORIGIN`. */
  apiOrigin: string;
  /**
   * The origin every media URL is served from, from `MEDIA_PUBLIC_BASE_URL` (M8 S4; A5): the API builds
   * `<origin>/media/<assetId>` from its own value of the same setting, so a deployment whose web calls the API on an
   * internal address names the API's public origin here. Absent means the URL must be on `apiOrigin`, which is the
   * single-origin case.
   */
  mediaOrigin?: string;
  /** Shared web-to-API secret, from `AUTH_PROXY_SECRET`; the same value as the API's. */
  proxySecret: string | undefined;
  /**
   * The origin the product's own public pages live at, from `PUBLIC_WEB_ORIGIN` (F11; S2.11, L15.4): the editor shows
   * the address of an invitation under it (`invitame.mx/i/`), so the prefix comes from configuration instead of being
   * hard-coded. It is optional: without it a page uses the origin of its own request.
   */
  publicWebOrigin: string | undefined;
  /** Lower-case header the API reads the client IP from; the API's `AUTH_CLIENT_IP_HEADER`. */
  clientIpHeader: string;
  /** Lower-case header the platform edge overwrites with the client IP, from `AUTH_EDGE_CLIENT_IP_HEADER`. */
  edgeClientIpHeader: string;
}

const DEFAULT_API_ORIGIN = "http://localhost:3001";
/** The API's default client IP header outside production. */
const DEFAULT_CLIENT_IP_HEADER = "x-forwarded-for";
/** Outside production Next.js fills `x-forwarded-for` from the socket when the request has none. */
const DEFAULT_EDGE_CLIENT_IP_HEADER = "x-forwarded-for";
/**
 * Next.js keeps a client-supplied `x-forwarded-for` (it only fills a missing one), and proxies append
 * to `forwarded`, so a browser can choose their value. Production must name a header the platform
 * edge overwrites on every request.
 */
const CLIENT_CONTROLLED_HEADERS = new Set(["x-forwarded-for", "forwarded"]);
/**
 * The API's rule for the same secret (`MINIMUM_PROXY_SECRET_LENGTH` in
 * `apps/api/src/config/environment.ts`). The web never imports API code, so the two values are kept
 * equal by hand; the web checks it too so that a short secret stops the web at startup.
 */
const MINIMUM_PROXY_SECRET_LENGTH = 32;
// RFC 9110 field-name token characters: one header, never a list.
const HEADER_NAME_PATTERN = /^[!#$%&'*+.^_`|~0-9a-z-]+$/;

type Environment = Readonly<Record<string, string | undefined>>;

function readOptional(environment: Environment, name: string): string | undefined {
  const value = environment[name]?.trim();
  return value ? value : undefined;
}

function readSetting(
  environment: Environment,
  name: string,
  production: boolean,
  fallback: string,
): string {
  const value = readOptional(environment, name);

  if (value) {
    return value;
  }

  if (production) {
    throw new Error(`${name} must be provided in production.`);
  }

  return fallback;
}

const API_ORIGIN_ERROR =
  "API_ORIGIN must be an http or https origin without a path, query, fragment, or credentials.";
const PUBLIC_WEB_ORIGIN_ERROR =
  "PUBLIC_WEB_ORIGIN must be an http or https origin without a path, query, fragment, or credentials.";
const MEDIA_PUBLIC_BASE_URL_ERROR =
  "MEDIA_PUBLIC_BASE_URL must be an http or https origin without a path, query, fragment, or credentials.";

/**
 * Any spelling of a bare http(s) origin, stored in its normalized form, which the proxy compares
 * against (R3-api-origin-rejects-equivalent-origins): `http://API:3001` is `http://api:3001`, and a
 * default port or a lone trailing `/` is dropped. Only then is the serialized URL its origin plus `/`,
 * so a path, a query or fragment (even an empty one), and credentials are refused. Normalization also
 * drops empty credentials (`http://@api:3001`, `http://:@api:3001/`), so the raw text is checked first:
 * a valid origin never contains `@`, and any `@` fails the startup like real credentials (L59, T11e).
 */
function parseApiOrigin(value: string): string {
  return parseOrigin(value, API_ORIGIN_ERROR);
}

/**
 * The origin the API serves its media from (M8 S4; A5), or nothing when this deployment serves media on its API origin.
 * The name is the API's own (`MEDIA_PUBLIC_BASE_URL`), so both processes read one setting with one meaning.
 */
function parseMediaOrigin(environment: Environment): string | undefined {
  const value = readOptional(environment, "MEDIA_PUBLIC_BASE_URL");

  return value === undefined ? undefined : parseOrigin(value, MEDIA_PUBLIC_BASE_URL_ERROR);
}

/** The same rule for the product's own public origin: a bare http(s) origin, normalized, or nothing at all. */
function parsePublicWebOrigin(environment: Environment): string | undefined {
  const value = readOptional(environment, "PUBLIC_WEB_ORIGIN");

  return value === undefined ? undefined : parseOrigin(value, PUBLIC_WEB_ORIGIN_ERROR);
}

/** Reads one bare http(s) origin in its normalized form, or fails with the message the setting owns. */
function parseOrigin(value: string, message: string): string {
  if (value.includes("@")) {
    throw new Error(message);
  }

  let url: URL;

  try {
    url = new URL(value);
  } catch {
    throw new Error(message);
  }

  if ((url.protocol !== "http:" && url.protocol !== "https:") || url.href !== `${url.origin}/`) {
    throw new Error(message);
  }

  return url.origin;
}

function parseHeaderName(name: string, value: string): string {
  const header = value.toLowerCase();

  if (!HEADER_NAME_PATTERN.test(header)) {
    throw new Error(`${name} must be a single HTTP header name.`);
  }

  if (header === AUTH_PROXY_SECRET_HEADER) {
    throw new Error(`${name} must not be the proxy secret header.`);
  }

  return header;
}

function parseProxySecret(environment: Environment, production: boolean): string | undefined {
  const secret = readOptional(environment, "AUTH_PROXY_SECRET");

  if (!secret) {
    if (production) {
      throw new Error("AUTH_PROXY_SECRET must be provided in production.");
    }

    return undefined;
  }

  if (secret.length < MINIMUM_PROXY_SECRET_LENGTH) {
    throw new Error(
      `AUTH_PROXY_SECRET must be at least ${MINIMUM_PROXY_SECRET_LENGTH} characters long.`,
    );
  }

  return secret;
}

/** Validates the web server settings; error messages name the variable and never echo a value. */
export function parseWebServerConfig(environment: Environment): WebServerConfig {
  const production = environment.NODE_ENV === "production";
  const apiOrigin = parseApiOrigin(
    readSetting(environment, "API_ORIGIN", production, DEFAULT_API_ORIGIN),
  );
  const mediaOrigin = parseMediaOrigin(environment);
  const proxySecret = parseProxySecret(environment, production);
  const publicWebOrigin = parsePublicWebOrigin(environment);
  const clientIpHeader = parseHeaderName(
    "AUTH_CLIENT_IP_HEADER",
    readSetting(environment, "AUTH_CLIENT_IP_HEADER", production, DEFAULT_CLIENT_IP_HEADER),
  );
  const edgeClientIpHeader = parseHeaderName(
    "AUTH_EDGE_CLIENT_IP_HEADER",
    readSetting(
      environment,
      "AUTH_EDGE_CLIENT_IP_HEADER",
      production,
      DEFAULT_EDGE_CLIENT_IP_HEADER,
    ),
  );

  if (production && CLIENT_CONTROLLED_HEADERS.has(edgeClientIpHeader)) {
    throw new Error(
      "AUTH_EDGE_CLIENT_IP_HEADER must name a header the platform edge overwrites in production.",
    );
  }

  return {
    apiOrigin,
    ...(mediaOrigin === undefined ? {} : { mediaOrigin }),
    proxySecret,
    publicWebOrigin,
    clientIpHeader,
    edgeClientIpHeader,
  };
}

let cached: WebServerConfig | undefined;

/** Reads and validates `process.env` once, on first use; a failure is thrown again on every use. */
export function getWebServerConfig(): WebServerConfig {
  cached ??= parseWebServerConfig(process.env);
  return cached;
}

/**
 * The origin every media URL of this deployment must be on (M8 S4; A5): the API's public media origin when it is
 * configured, and the API's own origin otherwise. Both reading paths — the media client and the public read — compare
 * an absolute `<origin>/media/<assetId>` URL against this one value, so a deployment behind an internal API address
 * still renders every photo the API answers.
 */
export function mediaOriginOf(config: WebServerConfig): string {
  return config.mediaOrigin ?? config.apiOrigin;
}

/**
 * The product's public origin on its own (`PUBLIC_WEB_ORIGIN`), validated with the rule and the message that setting
 * owns (odd/tasks/launch-readiness.md; S4). `metadataBase`, `robots.txt`, and `sitemap.xml` are produced while the web
 * is built, when a production deployment's API origin, proxy secret, and client IP headers are not available, so they
 * read this one optional setting here instead of `getWebServerConfig`, which requires the complete production
 * configuration. An absent origin is not an error: it is a deployment without a public domain yet.
 */
export function readPublicWebOrigin(
  environment: Readonly<Record<string, string | undefined>> = process.env,
): string | undefined {
  return parsePublicWebOrigin(environment);
}

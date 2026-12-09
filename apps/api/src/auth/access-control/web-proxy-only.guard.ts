import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

import type { RuntimeEnvironment } from "../../config/environment";
import { AUTH_PROXY_SECRET_HEADER, matchesAnySecret } from "../auth-request-guard";

// The guard of a route only the web server may call (T8; S8). The Better Auth handler has proved the web-to-API secret
// since L36, but it proves it for `/api/auth` alone; the site activity counter is an ordinary API route the browser must
// never reach, because a direct caller could inflate the counts with any script. This guard is that one declaration.
//
// The comparison is the auth guard's own: the presented header is hashed with SHA-256 and compared in constant time
// against the configured secret and, while a rotation is in progress, its predecessor (S47), so neither the content nor
// the length of the secret leaks through the answer and the rotation needs no coordinated deploy.
//
// Outside production the secret stays optional, exactly as `AUTH_PROXY_SECRET` is for `/api/auth` (S46): a local checkout
// can call the route without one, and a deployment that forgot the variable already fails at startup, because production
// requires it. When a secret is configured, a request that does not present a valid one is refused with the same generic
// 403 the auth guard answers — no cause, no path, and no hint about the value.

/** The one request field this guard reads. */
interface ProxyRequest {
  headers: Record<string, string | string[] | undefined>;
}

/** A header that arrived more than once is not a value this guard can trust, so it reads none of it. */
function presentedSecret(value: string | string[] | undefined): string | null {
  return typeof value === "string" ? value : null;
}

@Injectable()
export class WebProxyOnlyGuard implements CanActivate {
  constructor(
    @Inject(ConfigService) private readonly config: ConfigService<RuntimeEnvironment, true>,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const secret = this.config.get("AUTH_PROXY_SECRET", { infer: true });

    // No secret configured: the route stays reachable, like every other route outside production. Production requires
    // the variable at startup, so this branch can never widen a deployment's trust.
    if (secret === undefined) {
      return true;
    }

    const previous = this.config.get("AUTH_PROXY_SECRET_PREVIOUS", { infer: true });
    const request = context.switchToHttp().getRequest<ProxyRequest>();
    const presented = presentedSecret(request.headers[AUTH_PROXY_SECRET_HEADER]);

    if (matchesAnySecret(presented, [secret, previous])) {
      return true;
    }

    throw new ForbiddenException({ code: "FORBIDDEN", message: "Forbidden." });
  }
}

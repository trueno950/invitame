import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

/**
 * The shared sign-in form keeps `/ingresar`'s behavior when it is rendered with no options
 * (odd/tasks/start-without-account.md; S4): the public chooser's save dialog is the only caller that passes any.
 */
const source = (path: string) =>
  readFileSync(fileURLToPath(new URL(path, import.meta.url)), "utf8");

describe("SignInForm with no options", () => {
  it("keeps the copy, the code heading, and the /cuenta landing it always had", () => {
    const form = source("./sign-in-form.tsx");

    assert.match(form, /codeHeading = true/);
    assert.match(form, /signedInStatus = SIGN_IN_COPY\.signedIn/);
    assert.match(form, /signInLabel = SIGN_IN_COPY\.signIn/);
    assert.match(
      form,
      /if \(onSignedIn === undefined\) \{\s*window\.location\.assign\("\/cuenta"\);/,
    );
    assert.match(form, /\{step === "code" && codeHeading \? \(/);
  });

  it("is rendered by /ingresar without a single option", () => {
    assert.match(source("./page.tsx"), /<SignInForm \/>/);
  });
});

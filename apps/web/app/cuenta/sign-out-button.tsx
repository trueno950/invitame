import { ACCOUNT_COPY } from "../../lib/customer/copy.ts";
import { SignOutButton as SharedSignOutButton } from "../_components/sign-out-button.tsx";
import { quietButton } from "../_components/ui.ts";

/** The customer's sign-out (M2 T8c): the shared button, ending on `/ingresar`. Quiet, so saving stays the page's main action. */
export function SignOutButton() {
  return (
    <SharedSignOutButton
      failedMessage={ACCOUNT_COPY.signOutFailed}
      label={ACCOUNT_COPY.signOut}
      pendingLabel={ACCOUNT_COPY.signingOut}
      className={quietButton}
      signInPath="/ingresar"
    />
  );
}

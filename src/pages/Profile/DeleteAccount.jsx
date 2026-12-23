import { useState } from "react";
import { FunctionsHttpError } from "@supabase/supabase-js";

import { browserAuthStorage, supabase } from "../../lib/supabaseClient";

const UNCONFIRMED = "Deletion could not be confirmed. If you can still sign in, you can retry. Contact support if you need to verify the result.";
const errors = {
  storage_review: "Deletion was blocked while checking your files. Wait for any uploads to finish, then select Remove Current Picture in Profile Settings if it is available. Try deleting your account again. If it is still blocked, contact the site administrator.",
  reauthentication_required: "Your password verification expired. Enter your password and try again.",
  session_ended: "Your session ended before deletion could be confirmed. Sign in again to check your account or retry.",
};

function DeleteAccount({ accountId }) {
  const [confirmation, setConfirmation] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    if (pending || confirmation !== "DELETE" || !password) return;

    setPending(true);
    setError("");
    setPassword("");

    try {
      const { data: current, error: currentError } = await supabase.auth.getUser();
      if (currentError) {
        setError("Could not verify your session. Try again or sign in again.");
        return;
      }
      if (current.user?.id !== accountId || !current.user.email) {
        setError("Your signed-in account has changed. Reload Profile and try again.");
        return;
      }

      const { data: verified, error: verificationError } = await supabase.auth.signInWithPassword({
        email: current.user.email,
        password,
      });
      if (verificationError) {
        setError(verificationError.code === "invalid_credentials"
          ? "The password did not match. Check it and try again."
          : "Could not verify your password right now. Try again.");
        return;
      }
      if (verified.user?.id !== accountId || !verified.session) {
        setError("Could not confirm the account being deleted. Reload Profile and try again.");
        return;
      }

      const result = await supabase.functions.invoke("delete-account", {
        body: { confirmation },
        headers: { Authorization: `Bearer ${verified.session.access_token}` },
      });
      if (!browserAuthStorage.completeDeletion(result, accountId)) {
        const deletionError = result?.error;
        const failure = deletionError instanceof FunctionsHttpError
          ? await deletionError.context.json().catch(() => null)
          : null;
        const code = failure?.code;
        if (Object.hasOwn(errors, code)) {
          setError(errors[code]);
        } else {
          setError(result.response?.status === 401 ? errors.session_ended : UNCONFIRMED);
        }
      }
    } catch {
      setError(UNCONFIRMED);
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="profile-card profile-account-deletion" aria-labelledby="account-deletion-title">
      <h2 className="profile-section-title" id="account-deletion-title">
        Permanently delete account
      </h2>
      <p className="profile-muted" id="account-deletion-consequences">
        This cannot be undone. It removes your account, comments,
        prayers, saved requests, notifications, and all your prayer requests, including
        public and archived requests. Other people&apos;s comments, prayers, saves, and
        notifications on your requests will also be removed. Wait for any picture uploads
        to finish and select Remove Current Picture before deleting your account.
        Remaining files may require manual review.
        Shared site content stays.
      </p>

      <form className="profile-settings-form" onSubmit={handleSubmit} aria-describedby="account-deletion-consequences">
        <div className="profile-settings-field">
          <label htmlFor="account-deletion-password">Current password</label>
          <input id="account-deletion-password" type="password" autoComplete="current-password"
            value={password} onChange={(event) => setPassword(event.target.value)} required disabled={pending} />
        </div>
        <div className="profile-settings-field">
          <label htmlFor="account-deletion-confirmation">Type DELETE to confirm</label>
          <input id="account-deletion-confirmation" type="text" autoComplete="off" spellCheck={false}
            value={confirmation} onChange={(event) => setConfirmation(event.target.value)} required disabled={pending} />
        </div>

        {error && <p className="profile-action-error" role="alert">{error}</p>}
        <button type="submit" className="profile-delete-confirm-button" disabled={pending || confirmation !== "DELETE" || !password}>
          {pending ? "Deleting account..." : "Permanently delete account"}
        </button>
      </form>
    </section>
  );
}

export default DeleteAccount;


import { useEffect, useState } from "react";
import { Link } from "react-router";

import {
  supabase,
  getPasswordRecoveryUser,
} from "../../lib/supabaseClient";

import pray4meLogo from "../../assets/images/logos/pray4me-logo.png";

import "../Login/Login.css";

const inputStyle = {
  display: "block",
  width: "100%",
  minHeight: "44px",
  padding: "12px",
  marginTop: "8px",
  border: "1px solid var(--color-border)",
  borderRadius: "var(--radius-sm)",
  font: "inherit",
  boxSizing: "border-box",
};

function ResetPassword() {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [checking, setChecking] = useState(true);
  const [recoveryUser, setRecoveryUser] = useState(null);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [signedOut, setSignedOut] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function verifyRecoverySession() {
      try {
        const user = await getPasswordRecoveryUser();

        if (active) {
          setRecoveryUser(user);
        }
      } catch {
        if (active) {
          setRecoveryUser(null);
        }
      } finally {
        if (active) {
          setChecking(false);
        }
      }
    }

    verifyRecoverySession();

    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    if (!recoveryUser || loading || success) {
      return;
    }

    const passwordIsValid =
      password.length >= 8 &&
      /[A-Z]/.test(password) &&
      /[a-z]/.test(password) &&
      /[0-9]/.test(password) &&
      /[^A-Za-z0-9\s]/.test(password);

    if (!passwordIsValid) {
      setError(
        "Your password must contain at least 8 characters, " +
        "including uppercase, lowercase, a number, and a symbol."
      );
      return;
    }

    if (password !== confirmPassword) {
      setError("Your passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      // Revalidate the recovery session before updating the password.
      const currentUser = await getPasswordRecoveryUser();

      if (!currentUser || currentUser.id !== recoveryUser.id) {
        setRecoveryUser(null);
        return;
      }

      const { error: updateError } =
        await supabase.auth.updateUser({
          password,
        });

      if (updateError) {
        throw updateError;
      }

      setPassword("");
      setConfirmPassword("");
      setSuccess(true);

      // Revoke refresh sessions and return the user to login.
      try {
        const { error: signOutError } =
          await supabase.auth.signOut({
            scope: "global",
          });

        if (signOutError) {
          throw signOutError;
        }

        setSignedOut(true);
      } catch {
        setError(
          "Your password was changed, but we couldn't sign you out. " +
          "Please sign out before continuing."
        );
      }
    } catch (updateError) {
      if (updateError?.code === "same_password") {
        setError(
          "Please choose a password different from your previous password."
        );
      } else if (updateError?.code === "weak_password") {
        setError(
          "Please choose a stronger password."
        );
      } else if (updateError?.status === 429) {
        setError(
          "Too many attempts. Please try again later."
        );
      } else {
        setError(
          "We couldn't reset your password. Please try again."
        );
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="login-page">
      <section className="login-card">
        <div className="login-brand">
          <img
            src={pray4meLogo}
            alt="Pray4Me"
            className="login-brand-logo"
          />

          <p className="login-brand-tagline">
            Faith. Hope. Community.
          </p>
        </div>

        <header className="login-header">
          <p className="login-eyebrow">
            Account Recovery
          </p>

          <h1>Reset Your Password</h1>

          <p className="login-description">
            Choose a new password to regain access
            to your account.
          </p>
        </header>

        {checking ? (
          <p className="login-description" role="status">
            Verifying your recovery link...
          </p>
        ) : success ? (
          <div role="status">
            <h2>Password Reset Successful</h2>

            <p className="login-description">
              Your password has been updated successfully.
            </p>

            {loading ? (
              <p className="login-description">
                Ending your existing sessions...
              </p>
            ) : signedOut ? (
              <>
                <p className="login-description">
                  You can now sign in using your new password.
                </p>

                <Link to="/login" className="login-link">
                  Return to Login
                </Link>
              </>
            ) : (
              <Link to="/profile" className="login-link">
                Go to Profile to Sign Out
              </Link>
            )}

            {error && (
              <p className="login-error" role="alert">
                {error}
              </p>
            )}
          </div>
        ) : !recoveryUser ? (
          <div>
            <h2>Invalid or Expired Link</h2>

            <p className="login-description" role="alert">
              This password recovery link is no longer valid
              or could not be verified.
            </p>

            <p className="login-description">
              Please request a new password reset link.
            </p>

            <Link
              to="/forgot-password"
              className="login-link"
            >
              Request a New Reset Link
            </Link>
          </div>
        ) : (
          <form
            className="login-form"
            onSubmit={handleSubmit}
          >
            <div>
              <label htmlFor="new-password">
                New Password
              </label>

              <input
                id="new-password"
                type="password"
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  setError("");
                }}
                placeholder="Enter your new password"
                autoComplete="new-password"
                aria-describedby="password-requirements"
                required
                disabled={loading}
                style={inputStyle}
              />

              <p
                id="password-requirements"
                className="login-description"
                style={{
                  fontSize: "12px",
                  marginTop: "8px",
                  textAlign: "left",
                }}
              >
                At least 8 characters, including uppercase,
                lowercase, a number, and a symbol.
              </p>
            </div>

            <div>
              <label htmlFor="confirm-password">
                Confirm New Password
              </label>

              <input
                id="confirm-password"
                type="password"
                value={confirmPassword}
                onChange={(event) => {
                  setConfirmPassword(event.target.value);
                  setError("");
                }}
                placeholder="Confirm your new password"
                autoComplete="new-password"
                required
                disabled={loading}
                style={inputStyle}
              />
            </div>

            {error && (
              <p className="login-error" role="alert">
                {error}
              </p>
            )}

            <button
              type="submit"
              className="login-submit-button"
              disabled={loading}
              style={{
                minHeight: "44px",
                border: 0,
                borderRadius: "var(--radius-sm)",
                background: "var(--color-primary-dark)",
                color: "white",
                font: "inherit",
                fontWeight: 600,
                cursor: loading ? "wait" : "pointer",
              }}
            >
              {loading
                ? "Resetting Password..."
                : "Reset Password"}
            </button>
          </form>
        )}

        <footer className="login-footer">
          <p>
            Need help?{" "}
            <Link
              to="/forgot-password"
              className="login-link"
            >
              Request a New Link
            </Link>
          </p>
        </footer>
      </section>
    </main>
  );
}

export default ResetPassword;

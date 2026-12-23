
import { useState } from "react";
import { Link } from "react-router";

import { supabase } from "../../lib/supabaseClient";
import pray4meLogo from "../../assets/images/logos/pray4me-logo.png";

import "../Login/Login.css";

function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();

    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      setError("Please enter your email address.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const redirectTo = `${window.location.origin}/reset-password`;

      const { error: resetError } =
        await supabase.auth.resetPasswordForEmail(
          trimmedEmail,
          { redirectTo }
        );

      if (resetError) {
        throw resetError;
      }

      setSuccess(true);
    } catch (resetError) {
      setError(
        resetError?.status === 429
          ? "Too many requests. Please try again later."
          : "We couldn't process your request. Please try again later."
      );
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

          <h1>Forgot Password?</h1>

          <p className="login-description">
            Enter your email address and we'll send you
            instructions to reset your password.
          </p>
        </header>

        {success ? (
          <div role="status">
            <h2>Check Your Email</h2>

            <p className="login-description">
              If an account exists with that email address,
              you'll receive a password reset link.
            </p>

            <p className="login-description">
              Check your spam folder if you don't see it.
            </p>

            <p className="login-description">
              <Link to="/login" className="login-link">
                Return to Login
              </Link>
            </p>
          </div>
        ) : (
          <form
            className="login-form"
            onSubmit={handleSubmit}
          >
            <div>
              <label htmlFor="recovery-email">
                Email Address
              </label>

              <input
                id="recovery-email"
                type="email"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  setError("");
                }}
                placeholder="name@example.com"
                autoComplete="email"
                required
                disabled={loading}
                style={{
                  display: "block",
                  width: "100%",
                  minHeight: "44px",
                  padding: "12px",
                  marginTop: "8px",
                  border: "1px solid var(--color-border)",
                  borderRadius: "var(--radius-sm)",
                  font: "inherit",
                  boxSizing: "border-box",
                }}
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
                ? "Sending..."
                : "Send Reset Link"}
            </button>
          </form>
        )}

        <footer className="login-footer">
          <p>
            Remember your password?{" "}
            <Link to="/login" className="login-link">
              Back to Login
            </Link>
          </p>
        </footer>

      </section>
    </main>
  );
}

export default ForgotPassword;

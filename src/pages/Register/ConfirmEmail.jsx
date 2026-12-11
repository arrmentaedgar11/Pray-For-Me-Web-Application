import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";

import { hasSignupConfirmationRedirect, supabase } from "../../lib/supabaseClient";

import "../Login/Login.css";

function ConfirmEmail() {
  const navigate = useNavigate();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;

    async function finishConfirmation() {
      // Supabase handles the link during initialization. Check its result
      // before reading the session, which could belong to an earlier login.
      const { error: confirmationError } = await supabase.auth.initialize();
      if (confirmationError) throw confirmationError;
      if (!hasSignupConfirmationRedirect) throw new Error("No confirmation redirect");

      const { data, error } = await supabase.auth.getSession();
      if (error || !data.session) throw error ?? new Error("No session");

      if (active) navigate("/", { replace: true });
    }

    finishConfirmation().catch(() => {
      if (!active) return;

      window.history.replaceState(
        window.history.state,
        "",
        window.location.pathname,
      );
      setFailed(true);
    });

    return () => {
      active = false;
    };
  }, [navigate]);

  return (
    <main className="login-page">
      <section className="login-card">
        <header className="login-header">
          <h1>Confirm your email</h1>
        </header>

        {failed ? (
          <>
            <p className="login-error" role="alert">
              This link could not sign you in. Try signing in if you already
              confirmed your email, or open your latest confirmation email.
            </p>
            <Link className="login-link" to="/login">
              Go to login
            </Link>
          </>
        ) : (
          <p role="status">Checking your confirmation link...</p>
        )}
      </section>
    </main>
  );
}

export default ConfirmEmail;

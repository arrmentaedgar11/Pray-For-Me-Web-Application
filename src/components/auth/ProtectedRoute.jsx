
import { useEffect, useState } from "react";
import { Navigate, Outlet, useLocation } from "react-router";

import { browserAuthStorage, supabase } from "../../lib/supabaseClient";

function ProtectedRoute() {
  const location = useLocation();

  // Stores the current session
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    let receivedSession = false;

    // Supabase sends INITIAL_SESSION after restoring browser auth. A more
    // recent auth event, such as SIGNED_OUT, takes precedence.
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, currentSession) => {
      if (!active || (receivedSession && event === "INITIAL_SESSION")) return;

      receivedSession = true;

      // Prevents deleted accounts from restoring a cached session
      setSession(
        browserAuthStorage.isDeletedAccount(currentSession?.user?.id)
          ? null
          : currentSession
      );

      setLoading(false);
    });

    // Rejects deleted sessions across browser tabs and page restores
    function rejectDeletedSession() {
      setSession((current) =>
        browserAuthStorage.isDeletedAccount(current?.user?.id)
          ? null
          : current
      );
    }

    window.addEventListener("storage", rejectDeletedSession);
    window.addEventListener("pageshow", rejectDeletedSession);

    return () => {
      active = false;
      subscription.unsubscribe();
      window.removeEventListener("storage", rejectDeletedSession);
      window.removeEventListener("pageshow", rejectDeletedSession);
    };
  }, []);

  // Waits until the session is checked before rendering the page
  if (loading) {
    return (
      <div role="status" style={{ padding: "2rem", textAlign: "center" }}>
        Checking your session...
      </div>
    );
  }

  // Sends logged-out users to the login page
  if (!session) {
    return (
      <Navigate
        to="/login"
        state={{ from: location }}
        replace
      />
    );
  }

  // Shows the page if the user is logged in
  return <Outlet />;
}

export default ProtectedRoute;

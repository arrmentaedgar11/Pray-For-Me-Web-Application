
import { useEffect, useState } from "react";
import { Navigate, Outlet, useLocation } from "react-router";

import { supabase } from "../../lib/supabaseClient";

function ProtectedRoute() {
  const location = useLocation();

  // Stores the current session
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    // Checks to see if the user is logged in
    async function checkSession() {
      const { data, error } = await supabase.auth.getSession();

      if (!active) return;

      if (error) {
        console.error("Unable to check session:", error.message);
        setSession(null);
      } else {
        setSession(data.session);
      }

      setLoading(false);
    }

    checkSession();

    // Updates the session when login updates occur 
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, currentSession) => {
      if (!active) return;

      setSession(currentSession);
      setLoading(false);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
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

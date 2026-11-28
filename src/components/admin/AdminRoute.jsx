
import { useEffect, useState } from "react";
import { Link, Navigate, Outlet } from "react-router";
import { supabase } from "../../lib/supabaseClient";

function AdminRoute() {
  const [checking, setChecking] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function checkAdminAccess() {
      try {
        const { data: userData, error: userError } =
          await supabase.auth.getUser();

        if (userError || !userData.user) {
          if (active) setIsAdmin(false);
          return;
        }

        const { data, error: profileError } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", userData.user.id)
          .maybeSingle();

        if (!active) return;

        if (profileError) {
          console.error("Unable to verify administrator:", profileError);
          setError("Unable to verify administrator access.");
          return;
        }

        setIsAdmin(data?.role === "admin");
      } catch (err) {
        if (!active) return;

        console.error("Administrator access error:", err);
        setError("Unable to verify administrator access.");
      } finally {
        if (active) setChecking(false);
      }
    }

    checkAdminAccess();

    return () => {
      active = false;
    };
  }, []);

  if (checking) {
    return (
      <section aria-live="polite">
        <p>Checking administrator access...</p>
      </section>
    );
  }

  if (error) {
    return (
      <section>
        <h1>Access Verification Failed</h1>
        <p role="alert">{error}</p>
        <Link to="/">Return to Home</Link>
      </section>
    );
  }

  if (!isAdmin) {
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
}

export default AdminRoute;

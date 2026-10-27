
import { useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router";

import Sidebar from "../navigation/Sidebar.jsx";
import { supabase } from "../../lib/supabaseClient.js";

function AppLayout() {
  const location = useLocation();

  // Stores the user's profile
  const [profile, setProfile] = useState(null);
  const [profileLoading, setProfileLoading] = useState(true);

  // Controls the mobile navigation
  const [menuOpen, setMenuOpen] = useState(false);

  // Page titles shown in the header
  const pageTitles = {
    "/": "Dashboard",
    "/requests": "Prayer Requests",
    "/add-request": "Add Prayer Request",
    "/profile": "Profile",
  };

  const isRequestEditPage =
    /^\/requests\/[^/]+\/edit\/?$/.test(location.pathname);

  const isRequestDetailsPage =
    /^\/requests\/[^/]+\/?$/.test(location.pathname);

  const currentPageTitle = isRequestEditPage
    ? "Edit Prayer Request"
    : isRequestDetailsPage
      ? "Prayer Request Details"
      : pageTitles[location.pathname] || "Pray For Me";

  useEffect(() => {
    // Gets the user's profile from Supabase
    const loadProfile = async (user) => {
      if (!user) {
        setProfile(null);
        setProfileLoading(false);
        return;
      }

      setProfileLoading(true);

      const { data, error } = await supabase
        .from("profiles")
        .select("display_name, avatar_url, role")
        .eq("id", user.id)
        .single();

      if (error) {
        console.error(
          "Unable to load user profile:",
          error.message
        );
        setProfile(null);
        setProfileLoading(false);
        return;
      }

      setProfile(data);
      setProfileLoading(false);
    };

    // Checks the current signed-in user
    const getCurrentUser = async () => {
      const {
        data: { user },
        error,
      } = await supabase.auth.getUser();

      if (error) {
        console.error(
          "Unable to load signed-in user:",
          error.message
        );
        setProfileLoading(false);
        return;
      }

      await loadProfile(user);
    };

    getCurrentUser();

    // Updates the profile when login changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        loadProfile(session?.user ?? null);
      }
    );

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  // Closes the mobile menu when navigating
  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  // Closes the mobile menu with Escape
  useEffect(() => {
    if (!menuOpen) return;

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  // Uses the profile name in the header
  const displayName =
    profile?.display_name || "Guest User";

  const roleLabel =
    profile?.role === "admin"
      ? "Administrator"
      : "Community Member";

  // Creates initials for the avatar
  const initials = displayName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((namePart) => namePart.charAt(0).toUpperCase())
    .join("");

  return (
    <div className="app-layout">
      {/* Closes the mobile navigation when clicked */}
      {menuOpen && (
        <button
          type="button"
          className="sidebar-overlay"
          aria-label="Close navigation menu"
          onClick={() => setMenuOpen(false)}
        />
      )}

      <Sidebar
        isOpen={menuOpen}
        onClose={() => setMenuOpen(false)}
      />

      <div className="app-main">
        {/* Page header */}
        <header className="app-header">
          <div className="app-header-left">
            {/* Mobile menu button */}
            <button
              type="button"
              className="mobile-menu-button"
              aria-label={
                menuOpen
                  ? "Close navigation menu"
                  : "Open navigation menu"
              }
              aria-expanded={menuOpen}
              aria-controls="app-sidebar"
              onClick={() =>
                setMenuOpen((current) => !current)
              }
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                aria-hidden="true"
              >
                {menuOpen ? (
                  <path d="M6 6l12 12M18 6L6 18" />
                ) : (
                  <>
                    <path d="M4 7h16" />
                    <path d="M4 12h16" />
                    <path d="M4 17h16" />
                  </>
                )}
              </svg>
            </button>

            <div className="app-header-heading">
              <p className="app-header-eyebrow">
                Pray For Me Community
              </p>

              <h1 className="app-header-title">
                {currentPageTitle}
              </h1>
            </div>
          </div>

          {/* User information */}
          <div className="user-summary">
            <div
              className="user-avatar"
              aria-hidden="true"
            >
              {profileLoading
                ? "..."
                : initials || "GU"}
            </div>

            <div className="user-summary-details">
              <p className="user-name">
                {profileLoading
                  ? "Loading..."
                  : displayName}
              </p>

              <p className="user-role">
                {profileLoading ? "" : roleLabel}
              </p>
            </div>
          </div>
        </header>

        {/* Displays the current page */}
        <main className="page-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default AppLayout;

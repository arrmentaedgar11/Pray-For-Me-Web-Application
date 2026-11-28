
import { useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router";

import Sidebar from "../navigation/Sidebar.jsx";
import GlobalBackground from "./GlobalBackground.jsx";
import { supabase } from "../../lib/supabaseClient.js";

// Displays the shared layout for the application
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
    "/admin": "Admin Dashboard",
    "/admin/content": "Content Manager",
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

  // Loads the user's profile and watches for login changes
  useEffect(() => {
    let active = true;

    // Gets the user's profile from Supabase
    async function loadProfile(user) {
      if (!user) {
        if (active) {
          setProfile(null);
          setProfileLoading(false);
        }
        return;
      }

      if (active) {
        setProfileLoading(true);
      }

      const { data, error } = await supabase
        .from("profiles")
        .select("display_name, avatar_url, role")
        .eq("id", user.id)
        .single();

      if (!active) return;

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
    }

    // Checks the current signed-in user
    async function getCurrentUser() {
      const {
        data: { user },
        error,
      } = await supabase.auth.getUser();

      if (!active) return;

      if (error) {
        console.error(
          "Unable to load signed-in user:",
          error.message
        );
        setProfileLoading(false);
        return;
      }

      await loadProfile(user);
    }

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
      active = false;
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

    // Closes the menu when Escape is pressed
    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setMenuOpen(false);
      }
    }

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
    <GlobalBackground>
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

        {/* Application sidebar */}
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
    </GlobalBackground>
  );
}

export default AppLayout;

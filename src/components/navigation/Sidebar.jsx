
import { useEffect, useState } from "react";
import { NavLink } from "react-router";
import { supabase } from "../../lib/supabaseClient";
import pray4meLogo from "../../assets/images/logos/pray4me-logo.png";

// Navigation icons
import {
  House,
  BookOpen,
  PlusCircle,
  User,
} from "../../icons";

// Sidebar links
const navigation = [
  {
    name: "Home",
    path: "/",
    icon: House,
  },
  {
    name: "Requests",
    path: "/requests",
    icon: BookOpen,
  },
  {
    name: "Add Request",
    path: "/add-request",
    icon: PlusCircle,
  },
  {
    name: "Profile",
    path: "/profile",
    icon: User,
  },
];

const defaultScripture = {
  text: "Do not be anxious about anything, but in everything, by prayer...",
  reference: "Philippians 4:6",
};

function Sidebar({ isOpen = false, onClose }) {
  const [isAdmin, setIsAdmin] = useState(false);
  const [scripture, setScripture] = useState(defaultScripture);

  // Checks if the signed-in user is an administrator
  useEffect(() => {
    let active = true;

    async function checkAdminRole() {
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
          console.error(
            "Unable to load administrator role:",
            profileError
          );
          setIsAdmin(false);
          return;
        }

        setIsAdmin(data?.role === "admin");
      } catch (err) {
        if (active) {
          console.error("Administrator role error:", err);
          setIsAdmin(false);
        }
      }
    }

    checkAdminRole();

    return () => {
      active = false;
    };
  }, []);

  // Loads the sidebar scripture from Supabase
  useEffect(() => {
    let active = true;

    async function loadSidebarScripture() {
      try {
        const { data, error } = await supabase
          .from("site_content")
          .select("content")
          .eq("content_key", "sidebar_scripture")
          .maybeSingle();

        if (!active) return;

        if (error) {
          console.error(
            "Unable to load sidebar scripture:",
            error
          );
          return;
        }

        if (data?.content) {
          setScripture({
            text:
              data.content.text || defaultScripture.text,
            reference:
              data.content.reference ||
              defaultScripture.reference,
          });
        }
      } catch (err) {
        if (active) {
          console.error("Sidebar scripture error:", err);
        }
      }
    }

    loadSidebarScripture();

    return () => {
      active = false;
    };
  }, []);

  return (
    <aside
      id="app-sidebar"
      className={`sidebar${isOpen ? " sidebar-open" : ""}`}
    >
      {/* App branding */}
      <div className="sidebar-brand">
        <NavLink
          to="/"
          className="sidebar-brand-link"
          aria-label="Pray 4 Me - Home"
          onClick={onClose}
        >
          <img
            src={pray4meLogo}
            alt="Pray 4 Me"
            className="sidebar-brand-logo"
          />
        </NavLink>

        {/* Visible only on mobile */}
        <button
          type="button"
          className="sidebar-close-button"
          aria-label="Close navigation menu"
          onClick={onClose}
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>

      {/* Navigation links */}
      <nav
        className="sidebar-navigation"
        aria-label="Main navigation"
      >
        {navigation.map((item) => {
          const Icon = item.icon;

          return (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === "/"}
              onClick={onClose}
              className={({ isActive }) =>
                isActive
                  ? "sidebar-link active"
                  : "sidebar-link"
              }
            >
              <Icon size={20} />
              <span>{item.name}</span>
            </NavLink>
          );
        })}

        {/* Administrator links */}
        {isAdmin && (
          <>
            <NavLink
              to="/admin"
              end
              onClick={onClose}
              className={({ isActive }) =>
                isActive
                  ? "sidebar-link active"
                  : "sidebar-link"
              }
            >
              <User size={20} />
              <span>Admin Dashboard</span>
            </NavLink>

            <NavLink
              to="/admin/content"
              onClick={onClose}
              className={({ isActive }) =>
                isActive
                  ? "sidebar-link active"
                  : "sidebar-link"
              }
            >
              <BookOpen size={20} />
              <span>Content Manager</span>
            </NavLink>
          </>
        )}
      </nav>

      {/* Sidebar scripture from Supabase */}
      <div className="sidebar-scripture">
        <span
          className="sidebar-scripture-mark"
          aria-hidden="true"
        >
          “
        </span>

        <p>{scripture.text}</p>

        <span className="sidebar-scripture-reference">
          {scripture.reference}
        </span>

        <svg
          className="sidebar-scripture-leaves"
          viewBox="0 0 120 80"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M5 73C35 66 69 44 104 9"
            stroke="currentColor"
            strokeWidth="1.6"
          />
          <path
            d="M29 62C15 45 16 35 20 30C34 39 38 50 29 62Z"
            fill="currentColor"
            opacity=".5"
          />
          <path
            d="M47 52C43 31 50 20 58 15C64 31 61 44 47 52Z"
            fill="currentColor"
            opacity=".6"
          />
          <path
            d="M66 39C79 40 90 34 96 25C81 20 71 25 66 39Z"
            fill="currentColor"
            opacity=".55"
          />
          <path
            d="M84 24C84 11 91 4 102 2C104 14 98 22 84 24Z"
            fill="currentColor"
            opacity=".45"
          />
        </svg>
      </div>
    </aside>
  );
}

export default Sidebar;

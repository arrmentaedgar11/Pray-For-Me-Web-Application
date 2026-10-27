
import { NavLink } from "react-router";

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

function Sidebar({ isOpen = false, onClose }) {
  return (
    <aside
      id="app-sidebar"
      className={`sidebar${isOpen ? " sidebar-open" : ""}`}
    >
      {/* App branding */}
      <div className="sidebar-brand">
        <span className="sidebar-brand-icon">
          🙏
        </span>

        <div>
          <p className="sidebar-brand-name">
            Pray For Me
          </p>

          <p className="sidebar-brand-tagline">
            Faith. Hope. Community.
          </p>
        </div>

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
      </nav>
    </aside>
  );
}

export default Sidebar;

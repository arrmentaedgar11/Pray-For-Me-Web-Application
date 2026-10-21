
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

function Sidebar() {
  return (
    <aside className="sidebar">
      {/* App branding */}
      <div className="sidebar-brand">
        <span className="sidebar-brand-icon">🙏</span>

        <div>
          <p className="sidebar-brand-name">Pray For Me</p>
          <p className="sidebar-brand-tagline">
            Faith. Hope. Community.
          </p>
        </div>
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

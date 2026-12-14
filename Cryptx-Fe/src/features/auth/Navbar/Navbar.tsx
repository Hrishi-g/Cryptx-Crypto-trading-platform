import React from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { apiFetch, clearCsrfToken } from "../../../utils/api";
import {
  Home as HomeIcon,
  Search,
  PieChart,
  History,
  User,
  LogOut,
  LogIn,
} from "lucide-react";
import "./Navbar.css";

interface NavbarProps {
  user: any;
  setUser: (user: any) => void;
}

const Navbar: React.FC<NavbarProps> = ({ user, setUser }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [showLogoutModal, setShowLogoutModal] = React.useState(false);

  const handleLogout = async () => {
    try {
      await apiFetch(`${import.meta.env.VITE_BACKEND_URL}/user/logout`, {
        method: "POST",
      });
      clearCsrfToken();
      setUser(null);
      setShowLogoutModal(false);
      navigate("/login");
    } catch (error) {
      // Logout failed silently
    }
  };

  const isActive = (paths: string[]) => paths.includes(location.pathname);

  const navItems = [
    { label: "Home", path: "/", match: ["/"], icon: HomeIcon },
    { label: "Search", path: "/markets", match: ["/markets", "/search"], icon: Search },
    ...(user
      ? [
          { label: "Portfolio", path: "/portfolio", match: ["/portfolio"], icon: PieChart },
          {
            label: "Transactions",
            path: "/wallet/history",
            match: ["/wallet/history", "/transactions"],
            icon: History,
          },
        ]
      : []),
  ];

  const avatarLetter = user?.navAvatar
    ? user.navAvatar.charAt(0).toUpperCase()
    : user?.username
    ? user.username.charAt(0).toUpperCase()
    : "U";

  return (
    <>
      {/* Desktop Persistent Sidebar */}
      <aside className="moneta-sidebar">
        <div className="sidebar-brand" onClick={() => navigate("/")}>
          <svg
            width="28"
            height="28"
            viewBox="0 0 28 28"
            fill="none"
            aria-hidden="true"
          >
            <circle cx="14" cy="14" r="12.5" stroke="#8FB8A0" strokeWidth="1.75" />
            <circle cx="14" cy="14" r="6" stroke="#FFFFFF" strokeWidth="1.5" />
            <path d="M14 5V9M14 19V23" stroke="#8FB8A0" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
          <span className="sidebar-brand-name">CRYPTX</span>
        </div>

        <nav className="sidebar-nav" aria-label="Main navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.match);
            return (
              <button
                key={item.path}
                type="button"
                className={`sidebar-nav-item ${active ? "active" : ""}`}
                onClick={() => navigate(item.path)}
              >
                <Icon size={18} strokeWidth={1.85} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          {user ? (
            <>
              <button
                type="button"
                className={`sidebar-profile-btn ${isActive(["/profile"]) ? "active" : ""}`}
                onClick={() => navigate("/profile")}
              >
                <span className="sidebar-avatar">{avatarLetter}</span>
                <span className="sidebar-profile-meta">
                  <span className="sidebar-profile-label">Account</span>
                  <span className="sidebar-profile-sub">Profile & Wallet</span>
                </span>
              </button>
              <button
                type="button"
                className="sidebar-logout-btn"
                onClick={() => setShowLogoutModal(true)}
              >
                <LogOut size={17} strokeWidth={1.85} />
                <span>Logout</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              className="sidebar-login-btn"
              onClick={() => navigate(location.pathname === "/login" ? "/signup" : "/login")}
            >
              <LogIn size={17} strokeWidth={1.85} />
              <span>{location.pathname === "/login" ? "Create Account" : "Sign In"}</span>
            </button>
          )}
        </div>
      </aside>

      {/* Mobile Compact Bottom Bar */}
      <nav
        className="moneta-mobile-nav"
        aria-label="Mobile navigation"
        style={{ gridTemplateColumns: `repeat(${navItems.length + 1}, 1fr)` }}
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.match);
          return (
            <button
              key={item.path}
              type="button"
              className={`mobile-nav-tab ${active ? "active" : ""}`}
              onClick={() => navigate(item.path)}
            >
              <Icon size={19} strokeWidth={1.85} />
              <span>{item.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          className={`mobile-nav-tab ${isActive(["/profile", "/login"]) ? "active" : ""}`}
          onClick={() => navigate(user ? "/profile" : "/login")}
        >
          <User size={19} strokeWidth={1.85} />
          <span>{user ? "Profile" : "Sign In"}</span>
        </button>
      </nav>

      {/* Logout Confirmation Modal */}
      {showLogoutModal && (
        <div className="moneta-modal-overlay" onClick={() => setShowLogoutModal(false)}>
          <div className="moneta-modal" onClick={(e) => e.stopPropagation()}>
            <h3>Sign out of CRYPTX?</h3>
            <p>You will need to sign in again to access your portfolio and place trades.</p>
            <div className="moneta-modal-actions">
              <button
                type="button"
                className="btn-moneta-outline"
                onClick={() => setShowLogoutModal(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn-moneta-danger"
                onClick={handleLogout}
              >
                Confirm Logout
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default Navbar;


import { useEffect, useRef, useState } from "react";
import { Link, NavLink } from "react-router-dom";
import patientPathIcon from "../assets/patientpath logo2.png";
import "./AppHeader.css";

const ROLE_LABELS = {
  PROVIDER: "Provider",
  ADMIN_STAFF: "Admin Staff",
  PATIENT: "Patient",
  SYSTEM_ADMIN: "System Admin",
};

export default function AppHeader({ user, onSignOut }) {
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef(null);

  const hasPermission = (permission) =>
    user?.permissions?.includes(permission);

  useEffect(() => {
    function handleOutsideClick(event) {
      if (!profileRef.current?.contains(event.target)) {
        setProfileOpen(false);
      }
    }

    function handleEscape(event) {
      if (event.key === "Escape") {
        setProfileOpen(false);
      }
    }

    document.addEventListener("pointerdown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("pointerdown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  if (!user) return null;

  const landingPage = {
    PROVIDER: "/dashboard",
    ADMIN_STAFF: "/admin",
    PATIENT: "/portal",
    SYSTEM_ADMIN: "/system-admin",
  }[user.role] || "/";

  const navClass = ({ isActive }) =>
    `app-header-link${isActive ? " active" : ""}`;

  return (
    <header className="app-header">
      <div className="app-header-inner">
        <Link
          to={landingPage}
          className="app-header-brand"
          aria-label="PatientPath home"
        >
          <img src={patientPathIcon} alt="" />
          <span>Patient<span className="brand-accent">Path</span></span>
        </Link>

        <nav className="app-header-nav" aria-label="Main navigation">
          {user.role === "PROVIDER" && (
            <NavLink to="/dashboard" className={navClass}>
              Dashboard
            </NavLink>
          )}

          {hasPermission("referrals:create") && (
            <NavLink to="/referrals/new" className={navClass}>
              New Referral
            </NavLink>
          )}

          {hasPermission("referrals:monitor") && (
            <NavLink to="/admin" className={navClass}>
              Admin
            </NavLink>
          )}

          {hasPermission("records:upload") && (
            <NavLink to="/upload" className={navClass}>
              Upload
            </NavLink>
          )}

          {user.role === "SYSTEM_ADMIN" && (
            <NavLink to="/system-admin" className={navClass}>
              System Admin
            </NavLink>
          )}

          {user.role === "SYSTEM_ADMIN" && (
            <NavLink to="/design-system" className={navClass}>
              Design System
            </NavLink>
          )}
        </nav>

        <div className="app-header-profile" ref={profileRef}>
          <button
            type="button"
            className="app-header-profile-trigger"
            aria-expanded={profileOpen}
            aria-haspopup="true"
            onClick={() => setProfileOpen((previous) => !previous)}
          >
            <span className="app-header-avatar" aria-hidden="true">
              {user.name?.charAt(0)?.toUpperCase() || "U"}
            </span>

            <span className="app-header-user">
              <span className="app-header-user-name">
                {user.name || "PatientPath User"}
              </span>
              <span className="app-header-user-role">
                {user.role === "PROVIDER" && user.organizationType?.trim().toLowerCase() === "specialty clinic" ? "Specialist" : ROLE_LABELS[user.role] || user.role}
              </span>
            </span>

            <span className="app-header-chevron" aria-hidden="true">
              {profileOpen ? "⌃" : "⌄"}
            </span>
          </button>

          {profileOpen && (
            <div className="app-header-dropdown">
              <div className="app-header-dropdown-label">
                Signed in as
                <strong>{user.name || "PatientPath User"}</strong>
              </div>

              <button
                type="button"
                className="app-header-signout"
                onClick={() => {
                  setProfileOpen(false);
                  onSignOut();
                }}
              >
                Sign out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

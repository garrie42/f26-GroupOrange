import { useEffect, useState } from "react";
import {
  HashRouter,
  Routes,
  Route,
  Link,
  Navigate,
  useNavigate,
} from "react-router-dom";

import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Portal from "./pages/Portal";
import Admin from "./pages/Admin";
import ComponentDemo from "./pages/ComponentDemo";
import Upload from "./pages/Upload";
import NewReferral from "./pages/NewReferral";
import OfflineBanner from "./components/OfflineBanner";
import {
  apiFetch,
  setCurrentUserEmail,
  clearCurrentUser,
} from "./api/client";

function getLandingPage(user) {
  if (user?.role === "PATIENT") return "/portal";
  if (user?.role === "PROVIDER") return "/dashboard";
  if (user?.role === "ADMIN_STAFF") return "/admin";
  if (user?.role === "SYSTEM_ADMIN") return "/system-admin";

  return "/dashboard";
}

function SystemAdmin() {
  return (
    <main style={{ padding: "2rem", maxWidth: "900px", margin: "0 auto" }}>
      <h1>System Administration</h1>
      <p>Manage PatientPath system users, roles, and security.</p>

      <section
        style={{
          marginTop: "1.5rem",
          padding: "1.5rem",
          backgroundColor: "#f8fafc",
          border: "1px solid #dbe3ed",
          borderRadius: "10px",
        }}
      >
        <h2>Coming Soon</h2>
        <p>
          System administration features are currently under development.
          User management, role management, and audit logs will be available
          in a future update.
        </p>
      </section>
    </main>
  );
}

function AppContent() {
  const [user, setUser] = useState(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [loginKey, setLoginKey] = useState(0);

  const navigate = useNavigate();

  // Called after MFA succeeds to load the signed-in user.
  async function loadUser(email) {
    if (email) {
      setCurrentUserEmail(email);
    }

    try {
      const data = await apiFetch("/api/me");
      setUser(data.user);
      return data.user;
    } catch {
      clearCurrentUser();
      setUser(null);
      return null;
    } finally {
      setCheckingSession(false);
    }
  }

  // Restore the saved session when the app loads.
  // Keep Emily's cleanup to avoid updating state after unmount.
  useEffect(() => {
    let active = true;

    apiFetch("/api/me")
      .then((data) => {
        if (active) setUser(data.user);
      })
      .catch(() => {
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setCheckingSession(false);
      });

    return () => {
      active = false;
    };
  }, []);

  function signOut() {
    clearCurrentUser();
    setUser(null);
    setLoginKey((previous) => previous + 1);
    navigate("/", { replace: true });
  }

  const hasPermission = (permission) =>
    user?.permissions?.includes(permission);

  if (checkingSession) {
    return <p style={{ padding: "24px" }}>Loading...</p>;
  }

  return (
    <>
      <nav
        style={{
          display: "flex",
          gap: "1rem",
          padding: "1rem",
          alignItems: "center",
        }}
      >
        {user?.role !== "PATIENT" && (
          <>
            {user?.role === "PROVIDER" && (
              <Link to="/dashboard">Dashboard</Link>
            )}

            {hasPermission("referrals:create") && (
              <Link to="/referrals/new">New Referral</Link>
            )}

            {hasPermission("referrals:monitor") && (
              <Link to="/admin">Admin</Link>
            )}

            {hasPermission("records:upload") && (
              <Link to="/upload">Upload</Link>
            )}

            {user?.role === "SYSTEM_ADMIN" && (
              <Link to="/system-admin">System Admin</Link>
            )}
          </>
        )}

        {user && (
          <Link to="/design-system">Design System</Link>
        )}

        {user && (
          <span
            style={{
              marginLeft: "auto",
              display: "flex",
              gap: "0.75rem",
              alignItems: "center",
            }}
          >
            {user.role !== "PATIENT" && (
              <span>
                {user.name} ({user.role})
              </span>
            )}

            <button type="button" onClick={signOut}>
              Sign out
            </button>
          </span>
        )}
      </nav>

      <Routes>
        <Route
          path="/"
          element={
            <Login
              key={loginKey}
              onLoginSuccess={loadUser}
              getLandingPage={getLandingPage}
            />
          }
        />

        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/portal" element={<Portal />} />
        <Route path="/admin" element={<Admin />} />
        <Route path="/system-admin" element={<SystemAdmin />} />
        <Route path="/design-system" element={<ComponentDemo />} />
        <Route path="/upload" element={<Upload />} />
        <Route path="/referrals/new" element={<NewReferral />} />

        <Route
          path="*"
          element={
            <Navigate
              to={user ? getLandingPage(user) : "/"}
              replace
            />
          }
        />
      </Routes>
    </>
  );
}

function App() {
  return (
    <HashRouter>
      <OfflineBanner />
      <AppContent />
    </HashRouter>
  );
}

export default App;
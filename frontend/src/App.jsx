import { useEffect, useState } from "react";
import {
  HashRouter,
  Routes,
  Route,
  Navigate,
  useNavigate,
} from "react-router-dom";

import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Portal from "./pages/Portal";
import Admin from "./pages/Admin";
import AuditLog from "./components/AuditLog";
import ComponentDemo from "./pages/ComponentDemo";
import Upload from "./pages/Upload";
import NewReferral from "./pages/NewReferral";
import AppHeader from "./components/AppHeader";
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
    <main
      style={{
        padding: "2rem",
        maxWidth: "1400px",
        width: "100%",
        boxSizing: "border-box",
        margin: "0 auto",
      }}
    >
      <h1
  className="page-title"
  style={{ fontSize: "48px" }}
>
  System Administration
</h1>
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
        <AuditLog />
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

  if (checkingSession) {
    return <p style={{ padding: "24px" }}>Loading...</p>;
  }

  return (
    <>
      <AppHeader user={user} onSignOut={signOut} />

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

        <Route path="/dashboard" element={<Dashboard user={user} />} />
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

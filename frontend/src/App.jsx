import { useEffect, useState } from "react";
import { HashRouter, Routes, Route, Link } from "react-router-dom";

import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Portal from "./pages/Portal";
import Admin from "./pages/Admin";
import ComponentDemo from "./pages/ComponentDemo";
import Upload from "./pages/Upload";
import NewReferral from "./pages/NewReferral";
import { apiFetch, setCurrentUserEmail, clearCurrentUser } from "./api/client";

function App() {
  const [user, setUser] = useState(null);

  // Called by Login after MFA succeeds (with the email), and on page load
  // (without one) to restore whoever is signed in to this tab.
  async function loadUser(email) {
    if (email) {
      setCurrentUserEmail(email);
    }

    try {
      const data = await apiFetch("/api/me");
      setUser(data.user);
    } catch {
      setUser(null);
    }
  }

  function signOut() {
    clearCurrentUser();
    setUser(null);
  }

  // Restore the saved login using request callbacks instead of calling the state-updating loadUser helper inside the effect. This resolves the lint error. 
  // Cleanup ignores responses after unmounting.
  useEffect(() => {
    let active = true;

    apiFetch("/api/me")
      .then((data) => {
        if (active) setUser(data.user);
      })
      .catch(() => {
        if (active) setUser(null);
      });

    return () => {
      active = false;
      };
    }, []);

  const hasPermission = (permission) =>
    user?.permissions?.includes(permission);

  return (
    <HashRouter>
      <nav style={{ display: "flex", gap: "1rem", padding: "1rem", alignItems: "center" }}>
        <Link to="/">Login</Link>
        <Link to="/dashboard">Dashboard</Link>
        <Link to="/portal">Portal</Link>

        {hasPermission("referrals:create") && (
          <Link to="/referrals/new">New Referral</Link>
        )}

        {hasPermission("referrals:monitor") && (
          <Link to="/admin">Admin</Link>
        )}

        <Link to="/design-system">Design System</Link>

        {hasPermission("records:upload") && (
          <Link to="/upload">Upload</Link>
        )}

        {user && (
          <span style={{ marginLeft: "auto", display: "flex", gap: "0.75rem", alignItems: "center" }}>
            <span>
              {user.name} ({user.role})
            </span>
            <button type="button" onClick={signOut}>
              Sign out
            </button>
          </span>
        )}
      </nav>

      <Routes>
        <Route
          path="/"
          element={<Login onLoginSuccess={loadUser} />}
        />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/portal" element={<Portal />} />
        <Route path="/admin" element={<Admin />} />
        <Route path="/design-system" element={<ComponentDemo />} />
        <Route path="/upload" element={<Upload />} />
        <Route path="/referrals/new" element={<NewReferral />} />
      </Routes>
    </HashRouter>
  );
}

export default App;
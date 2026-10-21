import { useEffect, useState } from "react";
import { HashRouter, Routes, Route, Link } from "react-router-dom";

import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Portal from "./pages/Portal";
import Admin from "./pages/Admin";
import ComponentDemo from "./pages/ComponentDemo";
import Upload from "./pages/Upload";
import NewReferral from "./pages/NewReferral";

function App() {
  const [user, setUser] = useState(null);

  async function loadUser(email) {
    try {
      const response = await fetch("/api/me", {
        headers: email
          ? {
              "x-dev-user": email,
            }
          : {},
      });

      if (!response.ok) {
        setUser(null);
        return;
      }

      const data = await response.json();
      setUser(data.user);
    } catch {
      setUser(null);
    }
  }

  useEffect(() => {
    loadUser();
  }, []);

  const hasPermission = (permission) =>
    user?.permissions?.includes(permission);

  return (
    <HashRouter>
      <nav style={{ display: "flex", gap: "1rem", padding: "1rem" }}>
        <Link to="/">Login</Link>
        <Link to="/dashboard">Dashboard</Link>
        <Link to="/portal">Portal</Link>

        {hasPermission("users:manage") && (
          <Link to="/admin">Admin</Link>
        )}

        <Link to="/design-system">Design System</Link>

        {hasPermission("records:upload") && (
          <Link to="/upload">Upload</Link>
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
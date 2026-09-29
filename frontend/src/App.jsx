import { HashRouter, Routes, Route, Link } from "react-router-dom";

import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Portal from "./pages/Portal";
import Admin from "./pages/Admin";
import ComponentDemo from "./pages/ComponentDemo";
import Upload from "./pages/Upload";

function App() {
  return (
    <HashRouter>
      <nav style={{ display: "flex", gap: "1rem", padding: "1rem" }}>
        <Link to="/">Login</Link>
        <Link to="/dashboard">Dashboard</Link>
        <Link to="/portal">Portal</Link>
        <Link to="/admin">Admin</Link>
        <Link to="/design-system">Design System</Link>
        <Link to="/upload">Upload</Link>
      </nav>

      <Routes>
        <Route path="/" element={<Login />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/portal" element={<Portal />} />
        <Route path="/admin" element={<Admin />} />
        <Route path="/design-system" element={<ComponentDemo />} />
        <Route path="/upload" element={<Upload />} />
      </Routes>
    </HashRouter>
  );
}

export default App;
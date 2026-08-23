import React from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { LayoutDashboard, AlertTriangle, FileText, BarChart3, Settings, LogOut } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import resqpartidoLogo from "../assets/resqpartido-logo.png";

const LINKS = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/alerts", label: "Manage Alerts", icon: AlertTriangle },
  { to: "/reports", label: "Manage Reports", icon: FileText },
  { to: "/analytics", label: "Analytics & Report", icon: BarChart3 },
  { to: "/settings", label: "Setting", icon: Settings },
];

export default function Sidebar({ pendingCount = 0 }) {
  const { logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate("/login");
  }

  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <img src={resqpartidoLogo} alt="ResQPartido" style={{ width: 36, height: 36, objectFit: "contain" }} />
        <div>
          <div className="name">ResQ<span>Partido</span></div>
          <div className="tag">DISPATCHER CONSOLE</div>
        </div>
      </div>

      <nav className="sidebar-nav">
        {LINKS.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} className={({ isActive }) => `sidebar-link${isActive ? " active" : ""}`}>
            <Icon size={16} />
            {label}
            {label === "Manage Alerts" && pendingCount > 0 && <span className="badge">{pendingCount}</span>}
          </NavLink>
        ))}
      </nav>

      <button className="sidebar-logout" onClick={handleLogout}>
        <LogOut size={16} /> Logout
      </button>
    </aside>
  );
}

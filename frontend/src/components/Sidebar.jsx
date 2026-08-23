import { NavLink } from 'react-router-dom';
import { Package, LayoutGrid, Truck, LogOut } from 'lucide-react';
import { useAuth } from '../AuthContext.jsx';

const NAV_BY_ROLE = {
  customer: [{ to: '/customer', label: 'Ship', icon: Package }],
  agent: [{ to: '/agent', label: 'Route', icon: Truck }],
  admin: [{ to: '/admin', label: 'Control tower', icon: LayoutGrid }],
};

export default function Sidebar() {
  const { user, logout } = useAuth();
  if (!user) return null;
  const items = NAV_BY_ROLE[user.role] || [];
  const initial = user.name?.trim()?.[0]?.toUpperCase() || '?';

  return (
    <aside className="sidebar">
      <div className="sidebar-logo">
        <div className="sidebar-mark">R</div>
        <span className="sidebar-logo-text">Routeframe</span>
      </div>

      <nav className="sidebar-nav">
        {items.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} className={({ isActive }) => `sidebar-item ${isActive ? 'active' : ''}`}>
            <Icon size={19} strokeWidth={1.8} />
            <span className="sidebar-item-label">{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="sidebar-footer">
        <div className="sidebar-role">
          <div className="sidebar-avatar">{initial}</div>
          <div className="sidebar-role-text">
            <div className="name">{user.name}</div>
            <div className="role">{user.role}</div>
          </div>
        </div>
        <div className="sidebar-item" onClick={logout} role="button" tabIndex={0}>
          <LogOut size={19} strokeWidth={1.8} />
          <span className="sidebar-item-label">Log out</span>
        </div>
      </div>
    </aside>
  );
}

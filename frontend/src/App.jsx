import { Routes, Route, Navigate } from 'react-router-dom';
import { Command } from 'lucide-react';
import { useAuth } from './AuthContext.jsx';
import Sidebar from './components/Sidebar.jsx';
import CommandPalette from './components/CommandPalette.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import CustomerDashboard from './pages/CustomerDashboard.jsx';
import OrderDetail from './pages/OrderDetail.jsx';
import AdminDashboard from './pages/AdminDashboard.jsx';
import AgentDashboard from './pages/AgentDashboard.jsx';

function Protected({ roles, children }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />;
  return children;
}

function Home() {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === 'admin') return <Navigate to="/admin" replace />;
  if (user.role === 'agent') return <Navigate to="/agent" replace />;
  return <Navigate to="/customer" replace />;
}

function Topbar() {
  const { user } = useAuth();
  if (!user) return null;
  return (
    <div className="topbar">
      <div />
      {user.role === 'admin' && (
        <div className="topbar-right">
          <button className="secondary" style={{ display: 'flex', alignItems: 'center', gap: 8 }} onClick={() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true }))}>
            <Command size={14} /> Quick search <kbd style={{ marginLeft: 4 }}>⌘K</kbd>
          </button>
        </div>
      )}
    </div>
  );
}

export default function App() {
  const { user } = useAuth();
  return (
    <>
      <div className="grid-backdrop" />
      <div className="app-shell">
        {user && <Sidebar />}
        <div className="main-area" style={{ paddingLeft: user ? undefined : 0 }}>
          {user && <Topbar />}
          <div className="container">
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route
                path="/customer"
                element={
                  <Protected roles={['customer']}>
                    <CustomerDashboard />
                  </Protected>
                }
              />
              <Route
                path="/orders/:id"
                element={
                  <Protected roles={['customer', 'admin', 'agent']}>
                    <OrderDetail />
                  </Protected>
                }
              />
              <Route
                path="/admin"
                element={
                  <Protected roles={['admin']}>
                    <AdminDashboard />
                  </Protected>
                }
              />
              <Route
                path="/agent"
                element={
                  <Protected roles={['agent']}>
                    <AgentDashboard />
                  </Protected>
                }
              />
            </Routes>
          </div>
        </div>
      </div>
      <CommandPalette />
    </>
  );
}

import { Routes, Route, Navigate, Link } from 'react-router-dom';
import { useAuth } from './AuthContext.jsx';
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

function Navbar() {
  const { user, logout } = useAuth();
  return (
    <div className="navbar">
      <Link to="/" className="brand">
        <span className="brand-mark">R</span>
        Routeframe
      </Link>
      <div className="nav-right">
        {user ? (
          <>
            <span className="nav-user"><b>{user.name}</b> <span className="role-pill">{user.role}</span></span>
            <button className="secondary" onClick={logout}>Log out</button>
          </>
        ) : (
          <>
            <Link className="link" to="/login">Log in</Link>
            <Link className="link" to="/register">Register</Link>
          </>
        )}
      </div>
    </div>
  );
}

export default function App() {
  return (
    <>
      <Navbar />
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
    </>
  );
}

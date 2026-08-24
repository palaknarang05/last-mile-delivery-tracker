import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../AuthContext.jsx';
import { useToast } from '../Toast.jsx';

export default function Login() {
  const { login } = useAuth();
  const nav = useNavigate();
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const u = await login(email, password);
      toast(`Welcome back, ${u.name.split(' ')[0]}`, 'success');
      nav('/');
    } catch (err) {
      setError(err.response?.data?.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  }

  const handleQuickLogin = (demoEmail, demoPassword) => {
    setEmail(demoEmail);
    setPassword(demoPassword);
  };

  return (
    <div className="auth-shell">
      <div className="card">
        <h4>Routeframe</h4>
        <h2>Sign in</h2>
        
        <p style={{ marginBottom: 20 }}>Track and manage deliveries end to end.</p>
        
        <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <label>Email
            <input 
              type="email" 
              placeholder="you@example.com" 
              value={email} 
              onChange={(e) => setEmail(e.target.value)} 
              required 
            />
          </label>
          <label>Password
            <input 
              type="password" 
              placeholder="••••••••" 
              value={password} 
              onChange={(e) => setPassword(e.target.value)} 
              required 
            />
          </label>
          {error && <div className="error">{error}</div>}
          <button type="submit" disabled={loading}>
            {loading ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        {/* Professional Evaluator Quick Access */}
        <div style={{ marginTop: '24px', borderTop: '1px solid #e5e7eb', paddingTop: '16px' }}>
          <p style={{ fontSize: '13px', textAlign: 'center', color: '#6b7280', marginBottom: '12px', fontWeight: '500' }}>
            Evaluator Quick Access
          </p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: '12px' }}>
            <button
              type="button"
              onClick={() => handleQuickLogin('admin@deliverytracker.com', 'Admin@123')}
              style={{ padding: '6px 12px', fontSize: '13px', fontWeight: '500', color: '#1d4ed8', backgroundColor: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '6px', cursor: 'pointer' }}
            >
              Login as Admin
            </button>
            <button
              type="button"
              onClick={() => handleQuickLogin('agent@deliverytracker.com', 'Agent@123')}
              style={{ padding: '6px 12px', fontSize: '13px', fontWeight: '500', color: '#047857', backgroundColor: '#ecfdf5', border: '1px solid #a7f3d0', borderRadius: '6px', cursor: 'pointer' }}
            >
              Login as Agent
            </button>
          </div>
        </div>

        <p style={{ marginTop: 16, fontSize: 13, textAlign: 'center' }}>
          New here? <Link to="/register">Create a customer account</Link>
        </p>
      </div>
    </div>
  );
}
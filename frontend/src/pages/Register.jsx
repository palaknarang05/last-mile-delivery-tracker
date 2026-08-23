import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../AuthContext.jsx';
import { useToast } from '../Toast.jsx';

export default function Register() {
  const { register } = useAuth();
  const nav = useNavigate();
  const toast = useToast();
  const [form, setForm] = useState({ name: '', email: '', password: '', phone: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  function update(k, v) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  async function submit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const u = await register(form);
      toast(`Account created — welcome, ${u.name.split(' ')[0]}`, 'success');
      nav('/');
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-shell">
      <div className="card">
        <h4>New customer account</h4>
        <h2>Create account</h2>
        <p style={{ marginBottom: 20 }}>Place orders, get live pricing, and track deliveries.</p>
        <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <label>Full name
            <input placeholder="Jordan Rivera" value={form.name} onChange={(e) => update('name', e.target.value)} required />
          </label>
          <label>Email
            <input type="email" placeholder="you@example.com" value={form.email} onChange={(e) => update('email', e.target.value)} required />
          </label>
          <label>Phone
            <input placeholder="Optional" value={form.phone} onChange={(e) => update('phone', e.target.value)} />
          </label>
          <label>Password
            <input type="password" placeholder="Min 6 characters" value={form.password} onChange={(e) => update('password', e.target.value)} required minLength={6} />
          </label>
          {error && <div className="error">{error}</div>}
          <button type="submit" disabled={loading}>{loading ? 'Creating…' : 'Create account'}</button>
        </form>
        <p style={{ marginTop: 16, fontSize: 13 }}>
          Already registered? <Link to="/login">Sign in</Link>
        </p>
      </div>
    </div>
  );
}

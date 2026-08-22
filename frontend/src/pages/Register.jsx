import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../AuthContext.jsx';

export default function Register() {
  const { register } = useAuth();
  const nav = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', phone: '' });
  const [error, setError] = useState('');

  function update(k, v) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  async function submit(e) {
    e.preventDefault();
    setError('');
    try {
      await register(form);
      nav('/');
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed');
    }
  }

  return (
    <div className="card" style={{ maxWidth: 380, margin: '40px auto' }}>
      <h2>Register (Customer)</h2>
      <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <input placeholder="Full name" value={form.name} onChange={(e) => update('name', e.target.value)} required />
        <input type="email" placeholder="Email" value={form.email} onChange={(e) => update('email', e.target.value)} required />
        <input placeholder="Phone" value={form.phone} onChange={(e) => update('phone', e.target.value)} />
        <input type="password" placeholder="Password (min 6 chars)" value={form.password} onChange={(e) => update('password', e.target.value)} required minLength={6} />
        {error && <div className="error">{error}</div>}
        <button type="submit">Create account</button>
      </form>
      <p style={{ marginTop: 12, fontSize: 13 }}>
        Already have an account? <Link to="/login">Login</Link>
      </p>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client';

function ZonesPanel() {
  const [zones, setZones] = useState([]);
  const [name, setName] = useState('');
  const [pincodes, setPincodes] = useState('');

  function load() {
    api.get('/zones').then((r) => setZones(r.data));
  }
  useEffect(load, []);

  async function addZone() {
    if (!name || !pincodes) return;
    await api.post('/zones', { name, pincodes: pincodes.split(',').map((p) => p.trim()) });
    setName('');
    setPincodes('');
    load();
  }

  return (
    <div className="card">
      <h3>Zones</h3>
      <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
        <input placeholder="Zone name" value={name} onChange={(e) => setName(e.target.value)} />
        <input placeholder="Pincodes, comma separated" value={pincodes} onChange={(e) => setPincodes(e.target.value)} style={{ flex: 1 }} />
        <button onClick={addZone}>Add Zone</button>
      </div>
      <table>
        <thead><tr><th>Name</th><th>Pincodes</th></tr></thead>
        <tbody>
          {zones.map((z) => (
            <tr key={z._id}><td>{z.name}</td><td>{z.pincodes.join(', ')}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function RateCardsPanel() {
  const [cards, setCards] = useState({ B2C: {}, B2B: {} });

  function load() {
    api.get('/rate-cards').then((r) => {
      const map = { B2C: {}, B2B: {} };
      r.data.forEach((c) => (map[c.orderType] = c));
      setCards(map);
    });
  }
  useEffect(load, []);

  async function save(type) {
    const c = cards[type];
    await api.put(`/rate-cards/${type}`, {
      baseCharge: Number(c.baseCharge),
      intraZoneRatePerKg: Number(c.intraZoneRatePerKg),
      interZoneRatePerKg: Number(c.interZoneRatePerKg),
      codSurchargeType: c.codSurchargeType || 'flat',
      codSurchargeValue: Number(c.codSurchargeValue) || 0,
      minChargeableWeight: Number(c.minChargeableWeight) || 0.5,
      isActive: true,
    });
    load();
  }

  function update(type, field, value) {
    setCards((prev) => ({ ...prev, [type]: { ...prev[type], [field]: value } }));
  }

  return (
    <div className="card">
      <h3>Rate Cards</h3>
      {['B2C', 'B2B'].map((type) => {
        const c = cards[type] || {};
        return (
          <div key={type} style={{ marginBottom: 16, paddingBottom: 12, borderBottom: '1px solid #eee' }}>
            <h4>{type}</h4>
            <div className="form-grid">
              <label>Base charge (₹)<input type="number" value={c.baseCharge ?? ''} onChange={(e) => update(type, 'baseCharge', e.target.value)} /></label>
              <label>Intra-zone rate/kg (₹)<input type="number" value={c.intraZoneRatePerKg ?? ''} onChange={(e) => update(type, 'intraZoneRatePerKg', e.target.value)} /></label>
              <label>Inter-zone rate/kg (₹)<input type="number" value={c.interZoneRatePerKg ?? ''} onChange={(e) => update(type, 'interZoneRatePerKg', e.target.value)} /></label>
              <label>Min chargeable weight (kg)<input type="number" value={c.minChargeableWeight ?? ''} onChange={(e) => update(type, 'minChargeableWeight', e.target.value)} /></label>
              <label>COD surcharge type
                <select value={c.codSurchargeType || 'flat'} onChange={(e) => update(type, 'codSurchargeType', e.target.value)}>
                  <option value="flat">Flat (₹)</option>
                  <option value="percent">Percent (%)</option>
                </select>
              </label>
              <label>COD surcharge value<input type="number" value={c.codSurchargeValue ?? ''} onChange={(e) => update(type, 'codSurchargeValue', e.target.value)} /></label>
            </div>
            <button style={{ marginTop: 8 }} onClick={() => save(type)}>Save {type} rates</button>
          </div>
        );
      })}
    </div>
  );
}

function AgentsPanel() {
  const [agents, setAgents] = useState([]);
  const [zones, setZones] = useState([]);
  const [form, setForm] = useState({ name: '', email: '', password: '', phone: '', zone: '' });

  function load() {
    api.get('/users/agents').then((r) => setAgents(r.data));
    api.get('/zones').then((r) => setZones(r.data));
  }
  useEffect(load, []);

  async function createAgent() {
    await api.post('/auth/create-user', { ...form, role: 'agent' });
    setForm({ name: '', email: '', password: '', phone: '', zone: '' });
    load();
  }

  return (
    <div className="card">
      <h3>Agents</h3>
      <div className="form-grid" style={{ marginBottom: 10 }}>
        <input placeholder="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <input placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <input placeholder="Password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        <input placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
        <select value={form.zone} onChange={(e) => setForm({ ...form, zone: e.target.value })}>
          <option value="">Assign zone...</option>
          {zones.map((z) => <option key={z._id} value={z._id}>{z.name}</option>)}
        </select>
      </div>
      <button onClick={createAgent}>Create Agent</button>
      <table style={{ marginTop: 12 }}>
        <thead><tr><th>Name</th><th>Email</th><th>Zone</th><th>Available</th></tr></thead>
        <tbody>
          {agents.map((a) => (
            <tr key={a._id}><td>{a.name}</td><td>{a.email}</td><td>{a.zone?.name || '-'}</td><td>{a.isAvailable ? 'Yes' : 'No'}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function OrdersPanel() {
  const [orders, setOrders] = useState([]);
  const [agents, setAgents] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');

  function load() {
    api.get('/orders', { params: statusFilter ? { status: statusFilter } : {} }).then((r) => setOrders(r.data));
    api.get('/users/agents').then((r) => setAgents(r.data));
  }
  useEffect(load, [statusFilter]);

  async function autoAssign(orderId) {
    await api.post(`/orders/${orderId}/assign`, { mode: 'auto' });
    load();
  }
  async function manualAssign(orderId, agentId) {
    if (!agentId) return;
    await api.post(`/orders/${orderId}/assign`, { mode: 'manual', agentId });
    load();
  }
  async function overrideStatus(orderId) {
    const status = window.prompt('New status? (Created/Picked Up/In Transit/Out for Delivery/Delivered/Failed)');
    if (!status) return;
    await api.patch(`/orders/${orderId}/status`, { status, note: 'Admin override' });
    load();
  }

  return (
    <div className="card">
      <h3>All Orders</h3>
      <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} style={{ marginBottom: 10 }}>
        <option value="">All statuses</option>
        {['Created', 'Picked Up', 'In Transit', 'Out for Delivery', 'Delivered', 'Failed', 'Rescheduled'].map((s) => (
          <option key={s} value={s}>{s}</option>
        ))}
      </select>
      <table>
        <thead><tr><th>Order #</th><th>Route</th><th>Status</th><th>Agent</th><th>Actions</th></tr></thead>
        <tbody>
          {orders.map((o) => (
            <tr key={o._id}>
              <td><Link to={`/orders/${o._id}`}>{o.orderNumber}</Link></td>
              <td>{o.pickupAddress.city} → {o.dropAddress.city}</td>
              <td><span className={`badge ${o.status.replace(/\s/g, '')}`}>{o.status}</span></td>
              <td>{o.assignedAgent?.name || '-'}</td>
              <td>
                <button className="secondary" onClick={() => autoAssign(o._id)}>Auto-assign</button>{' '}
                <select onChange={(e) => manualAssign(o._id, e.target.value)} defaultValue="">
                  <option value="" disabled>Assign to...</option>
                  {agents.map((a) => <option key={a._id} value={a._id}>{a.name}</option>)}
                </select>{' '}
                <button className="secondary" onClick={() => overrideStatus(o._id)}>Override status</button>
              </td>
            </tr>
          ))}
          {orders.length === 0 && <tr><td colSpan={5}>No orders</td></tr>}
        </tbody>
      </table>
    </div>
  );
}

export default function AdminDashboard() {
  const [tab, setTab] = useState('orders');
  return (
    <div>
      <div className="card">
        <h2>Admin Dashboard</h2>
        <div style={{ display: 'flex', gap: 8 }}>
          {['orders', 'zones', 'rateCards', 'agents'].map((t) => (
            <button key={t} className={tab === t ? '' : 'secondary'} onClick={() => setTab(t)}>
              {t}
            </button>
          ))}
        </div>
      </div>
      {tab === 'orders' && <OrdersPanel />}
      {tab === 'zones' && <ZonesPanel />}
      {tab === 'rateCards' && <RateCardsPanel />}
      {tab === 'agents' && <AgentsPanel />}
    </div>
  );
}

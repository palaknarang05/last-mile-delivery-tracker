import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client';
import { useToast } from '../Toast.jsx';

function StatStrip({ orders }) {
  if (!orders) return null;
  const active = orders.filter((o) => !['Delivered', 'Failed'].includes(o.status)).length;
  const delivered = orders.filter((o) => o.status === 'Delivered').length;
  const failed = orders.filter((o) => o.status === 'Failed').length;
  const revenue = orders.reduce((sum, o) => sum + (o.charge?.total || 0), 0);
  return (
    <div className="stat-strip">
      <div className="stat-card"><div className="stat-value">{orders.length}</div><div className="stat-label">Total orders</div></div>
      <div className="stat-card accent"><div className="stat-value">{active}</div><div className="stat-label">In transit</div></div>
      <div className="stat-card"><div className="stat-value">{delivered}</div><div className="stat-label">Delivered</div></div>
      <div className="stat-card"><div className="stat-value" style={{ color: failed ? 'var(--danger)' : undefined }}>{failed}</div><div className="stat-label">Failed</div></div>
      <div className="stat-card"><div className="stat-value mono">₹{revenue.toFixed(0)}</div><div className="stat-label">Gross value</div></div>
    </div>
  );
}

function ZonesPanel() {
  const toast = useToast();
  const [zones, setZones] = useState([]);
  const [name, setName] = useState('');
  const [pincodes, setPincodes] = useState('');

  function load() { api.get('/zones').then((r) => setZones(r.data)); }
  useEffect(load, []);

  async function addZone() {
    if (!name || !pincodes) return;
    await api.post('/zones', { name, pincodes: pincodes.split(',').map((p) => p.trim()) });
    toast(`Zone "${name}" created`, 'success');
    setName(''); setPincodes(''); load();
  }

  return (
    <div className="card">
      <h4>Zone coverage</h4>
      <h2 style={{ marginBottom: 16 }}>Zones</h2>
      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        <input placeholder="Zone name" value={name} onChange={(e) => setName(e.target.value)} style={{ maxWidth: 200 }} />
        <input placeholder="Pincodes, comma separated" value={pincodes} onChange={(e) => setPincodes(e.target.value)} className="mono" style={{ flex: 1 }} />
        <button onClick={addZone}>Add zone</button>
      </div>
      {zones.length === 0 ? (
        <div className="empty-state"><div className="icon">🗺️</div><div className="title">No zones configured</div><p>Add a zone above so orders can be priced and routed.</p></div>
      ) : (
        <table>
          <thead><tr><th>Name</th><th>Pincodes</th></tr></thead>
          <tbody>{zones.map((z) => (
            <tr key={z._id} className="row-hover"><td>{z.name}</td><td className="mono">{z.pincodes.join(', ')}</td></tr>
          ))}</tbody>
        </table>
      )}
    </div>
  );
}

function RateCardsPanel() {
  const toast = useToast();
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
    toast(`${type} rate card saved`, 'success');
    load();
  }

  function update(type, field, value) {
    setCards((prev) => ({ ...prev, [type]: { ...prev[type], [field]: value } }));
  }

  return (
    <div className="card">
      <h4>Pricing rules</h4>
      <h2 style={{ marginBottom: 16 }}>Rate cards</h2>
      {['B2C', 'B2B'].map((type) => {
        const c = cards[type] || {};
        return (
          <div key={type} style={{ marginBottom: 20, paddingBottom: 18, borderBottom: '1px solid var(--border-soft)' }}>
            <h4 style={{ color: 'var(--accent-text)' }}>{type}</h4>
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
            <button className="secondary" style={{ marginTop: 12 }} onClick={() => save(type)}>Save {type} rates</button>
          </div>
        );
      })}
    </div>
  );
}

function AgentsPanel() {
  const toast = useToast();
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
    toast(`Agent ${form.name} added`, 'success');
    setForm({ name: '', email: '', password: '', phone: '', zone: '' });
    load();
  }

  return (
    <div className="card">
      <h4>Delivery fleet</h4>
      <h2 style={{ marginBottom: 16 }}>Agents</h2>
      <div className="form-grid" style={{ marginBottom: 14 }}>
        <label>Name<input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
        <label>Email<input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
        <label>Password<input value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></label>
        <label>Phone<input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></label>
        <label>Home zone
          <select value={form.zone} onChange={(e) => setForm({ ...form, zone: e.target.value })}>
            <option value="">Select zone…</option>
            {zones.map((z) => <option key={z._id} value={z._id}>{z.name}</option>)}
          </select>
        </label>
      </div>
      <button onClick={createAgent}>Create agent</button>
      {agents.length > 0 && (
        <table style={{ marginTop: 18 }}>
          <thead><tr><th>Name</th><th>Email</th><th>Zone</th><th>Status</th></tr></thead>
          <tbody>{agents.map((a) => (
            <tr key={a._id} className="row-hover">
              <td>{a.name}</td><td className="mono">{a.email}</td><td>{a.zone?.name || '—'}</td>
              <td><span className={`badge ${a.isAvailable ? 'Delivered' : 'Failed'}`}>{a.isAvailable ? 'Available' : 'Unavailable'}</span></td>
            </tr>
          ))}</tbody>
        </table>
      )}
    </div>
  );
}

function OrdersPanel({ orders, reload }) {
  const toast = useToast();
  const [agents, setAgents] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');

  useEffect(() => { api.get('/users/agents').then((r) => setAgents(r.data)); }, []);

  const filtered = statusFilter ? orders.filter((o) => o.status === statusFilter) : orders;

  async function autoAssign(orderId) {
    const { data } = await api.post(`/orders/${orderId}/assign`, { mode: 'auto' });
    toast(`Auto-assigned to ${data.assignedAgent ? 'agent' : 'no one available'}`, data.assignedAgent ? 'success' : 'error');
    reload();
  }
  async function manualAssign(orderId, agentId) {
    if (!agentId) return;
    await api.post(`/orders/${orderId}/assign`, { mode: 'manual', agentId });
    toast('Order assigned', 'success');
    reload();
  }
  async function overrideStatus(orderId) {
    const status = window.prompt('New status? (Created / Picked Up / In Transit / Out for Delivery / Delivered / Failed)');
    if (!status) return;
    await api.patch(`/orders/${orderId}/status`, { status, note: 'Admin override' });
    toast(`Status overridden to ${status}`);
    reload();
  }

  return (
    <div className="card">
      <div className="card-header">
        <div>
          <h4>Operations</h4>
          <h2>All orders</h2>
        </div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} style={{ width: 180 }}>
          <option value="">All statuses</option>
          {['Created', 'Picked Up', 'In Transit', 'Out for Delivery', 'Delivered', 'Failed', 'Rescheduled'].map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>
      {filtered.length === 0 ? (
        <div className="empty-state"><div className="icon">📭</div><div className="title">No orders match</div></div>
      ) : (
        <table>
          <thead><tr><th>Order</th><th>Route</th><th>Status</th><th>Agent</th><th>Actions</th></tr></thead>
          <tbody>
            {filtered.map((o) => (
              <tr key={o._id} className="row-hover">
                <td className="mono"><Link to={`/orders/${o._id}`}>{o.orderNumber}</Link></td>
                <td>{o.pickupAddress.city} → {o.dropAddress.city}</td>
                <td><span className={`badge ${o.status.replace(/\s/g, '')}`}>{o.status}</span></td>
                <td>{o.assignedAgent?.name || '—'}</td>
                <td>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <button className="secondary" onClick={() => autoAssign(o._id)}>Auto-assign</button>
                    <select onChange={(e) => manualAssign(o._id, e.target.value)} defaultValue="" style={{ width: 130 }}>
                      <option value="" disabled>Assign to…</option>
                      {agents.map((a) => <option key={a._id} value={a._id}>{a.name}</option>)}
                    </select>
                    <button className="ghost" onClick={() => overrideStatus(o._id)}>Override</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

export default function AdminDashboard() {
  const [tab, setTab] = useState('orders');
  const [orders, setOrders] = useState(null);

  function loadOrders() { api.get('/orders').then((r) => setOrders(r.data)); }
  useEffect(loadOrders, []);

  return (
    <div>
      <div className="card">
        <h4>Control tower</h4>
        <h2 style={{ marginBottom: 18 }}>Admin dashboard</h2>
        <StatStrip orders={orders} />
        <div style={{ display: 'flex', borderBottom: '1px solid var(--border-soft)' }}>
          {[['orders', 'Orders'], ['zones', 'Zones'], ['rateCards', 'Rate cards'], ['agents', 'Agents']].map(([key, label]) => (
            <button key={key} className={`tab ${tab === key ? 'active' : ''}`} onClick={() => setTab(key)}>{label}</button>
          ))}
        </div>
      </div>
      {tab === 'orders' && orders && <OrdersPanel orders={orders} reload={loadOrders} />}
      {tab === 'orders' && !orders && <div className="card"><div className="skeleton" style={{ height: 120 }} /></div>}
      {tab === 'zones' && <ZonesPanel />}
      {tab === 'rateCards' && <RateCardsPanel />}
      {tab === 'agents' && <AgentsPanel />}
    </div>
  );
}

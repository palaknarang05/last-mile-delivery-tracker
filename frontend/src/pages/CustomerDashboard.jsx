import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MapPin } from 'lucide-react';
import api from '../api/client';
import { useToast } from '../Toast.jsx';
import MapPicker from '../components/MapPicker.jsx';

const emptyAddr = { line1: '', city: '', pincode: '' };
const emptyForm = {
  pickupAddress: { ...emptyAddr },
  dropAddress: { ...emptyAddr },
  length: '', breadth: '', height: '', actualWeight: '',
  orderType: 'B2C', paymentType: 'Prepaid',
};

function StatusBadge({ status }) {
  return <span className={`badge ${status.replace(/\s/g, '')}`}>{status}</span>;
}

function OrdersSkeleton() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {[1, 2, 3].map((i) => <div key={i} className="skeleton" style={{ height: 40 }} />)}
    </div>
  );
}

function ZoneCoverage() {
  const [zones, setZones] = useState(null);
  const [open, setOpen] = useState(true);
  useEffect(() => { api.get('/zones').then((r) => setZones(r.data)); }, []);
  if (!zones) return null;
  return (
    <div className="card" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
      <div className="card-header" style={{ marginBottom: open ? 12 : 0, cursor: 'pointer' }} onClick={() => setOpen(!open)}>
        <div>
          <h4>Serviceable pincodes</h4>
          <h3>Pick any pincode below for pickup/drop — anything else will be rejected</h3>
        </div>
        <button className="ghost" onClick={(e) => { e.stopPropagation(); setOpen(!open); }}>{open ? 'Hide ▲' : 'Show ▼'}</button>
      </div>
      {open && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
          {zones.map((z) => (
            <div key={z._id}>
              <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--accent-text)', marginBottom: 4 }}>{z.name}</div>
              <div className="mono hint" style={{ lineHeight: 1.7 }}>{z.pincodes.join(', ')}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function CustomerDashboard() {
  const toast = useToast();
  const [orders, setOrders] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [quote, setQuote] = useState(null);
  const [error, setError] = useState('');
  const [quoting, setQuoting] = useState(false);
  const [placing, setPlacing] = useState(false);
  const [mapTarget, setMapTarget] = useState(null); // 'pickupAddress' | 'dropAddress' | null

  function loadOrders() {
    api.get('/orders').then((r) => setOrders(r.data));
  }
  useEffect(loadOrders, []);

  function updateAddr(which, field, value) {
    setForm((f) => ({ ...f, [which]: { ...f[which], [field]: value } }));
    setQuote(null);
  }
  function update(field, value) {
    setForm((f) => ({ ...f, [field]: value }));
    setQuote(null);
  }
  function applyMapResult(which, addr) {
    setForm((f) => ({ ...f, [which]: { line1: addr.line1, city: addr.city, pincode: addr.pincode } }));
    setQuote(null);
    toast(addr.pincode ? 'Location applied' : 'Location applied — pincode not detected, check it manually', addr.pincode ? 'success' : undefined);
  }

  async function getQuote() {
    setError('');
    const dims = { Length: form.length, Breadth: form.breadth, Height: form.height };
    for (const [label, v] of Object.entries(dims)) {
      if (v === '' || Number(v) < 1 || Number(v) > 200) {
        setError(`${label} must be between 1 and 200 cm`);
        return;
      }
    }
    if (form.actualWeight === '' || Number(form.actualWeight) <= 0 || Number(form.actualWeight) > 100) {
      setError('Weight must be greater than 0 and at most 100 kg');
      return;
    }
    if (!/^[1-9][0-9]{5}$/.test(form.pickupAddress.pincode)) {
      setError('Pickup pincode must be a valid 6-digit pincode');
      return;
    }
    if (!/^[1-9][0-9]{5}$/.test(form.dropAddress.pincode)) {
      setError('Drop pincode must be a valid 6-digit pincode');
      return;
    }
    const same = (a, b) => a.line1.trim().toLowerCase() === b.line1.trim().toLowerCase()
      && a.city.trim().toLowerCase() === b.city.trim().toLowerCase()
      && a.pincode === b.pincode;
    if (same(form.pickupAddress, form.dropAddress)) {
      setError('Pickup and drop address cannot be identical — there is nothing to deliver');
      return;
    }
    setQuoting(true);
    try {
      const { data } = await api.post('/orders/quote', form);
      setQuote(data);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not calculate charge');
    } finally {
      setQuoting(false);
    }
  }

  async function confirmOrder() {
    setPlacing(true);
    setError('');
    try {
      const { data } = await api.post('/orders', form);
      toast(`Order ${data.orderNumber} placed`, 'success');
      setQuote(null);
      setForm(emptyForm);
      loadOrders();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not place order');
    } finally {
      setPlacing(false);
    }
  }

  return (
    <div>
      <ZoneCoverage />
      <div className="card">
        <div className="card-header">
          <div>
            <h4>New shipment</h4>
            <h2>Book a delivery</h2>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
          <h4 style={{ margin: 0 }}>Pickup address</h4>
          <button type="button" className="secondary" style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '6px 12px', fontSize: 12.5 }} onClick={() => setMapTarget('pickupAddress')}>
            <MapPin size={13} /> Pick on map
          </button>
        </div>
        <div className="form-grid">
          <label>Address line<input value={form.pickupAddress.line1} onChange={(e) => updateAddr('pickupAddress', 'line1', e.target.value)} /></label>
          <label>City<input value={form.pickupAddress.city} onChange={(e) => updateAddr('pickupAddress', 'city', e.target.value)} /></label>
          <label>Pincode<input className="mono" maxLength={6} inputMode="numeric" placeholder="6 digits" value={form.pickupAddress.pincode} onChange={(e) => updateAddr('pickupAddress', 'pincode', e.target.value.replace(/\D/g, ''))} /></label>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 18 }}>
          <h4 style={{ margin: 0 }}>Drop address</h4>
          <button type="button" className="secondary" style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '6px 12px', fontSize: 12.5 }} onClick={() => setMapTarget('dropAddress')}>
            <MapPin size={13} /> Pick on map
          </button>
        </div>
        <div className="form-grid">
          <label>Address line<input value={form.dropAddress.line1} onChange={(e) => updateAddr('dropAddress', 'line1', e.target.value)} /></label>
          <label>City<input value={form.dropAddress.city} onChange={(e) => updateAddr('dropAddress', 'city', e.target.value)} /></label>
          <label>Pincode<input className="mono" maxLength={6} inputMode="numeric" placeholder="6 digits" value={form.dropAddress.pincode} onChange={(e) => updateAddr('dropAddress', 'pincode', e.target.value.replace(/\D/g, ''))} /></label>
        </div>

        <h4 style={{ marginTop: 18 }}>Package</h4>
        <div className="form-grid">
          <label>Length (cm)<input type="number" min={1} max={200} step="0.1" value={form.length} onChange={(e) => update('length', e.target.value)} /></label>
          <label>Breadth (cm)<input type="number" min={1} max={200} step="0.1" value={form.breadth} onChange={(e) => update('breadth', e.target.value)} /></label>
          <label>Height (cm)<input type="number" min={1} max={200} step="0.1" value={form.height} onChange={(e) => update('height', e.target.value)} /></label>
          <label>Actual weight (kg)<input type="number" min={0.01} max={100} step="0.01" value={form.actualWeight} onChange={(e) => update('actualWeight', e.target.value)} /></label>
          <label>Order type
            <select value={form.orderType} onChange={(e) => update('orderType', e.target.value)}>
              <option value="B2C">B2C</option>
              <option value="B2B">B2B</option>
            </select>
          </label>
          <label>Payment type
            <select value={form.paymentType} onChange={(e) => update('paymentType', e.target.value)}>
              <option value="Prepaid">Prepaid</option>
              <option value="COD">Cash on delivery</option>
            </select>
          </label>
        </div>

        {error && <div className="error">{error}</div>}

        <div style={{ marginTop: 16, display: 'flex', gap: 10 }}>
          <button className="secondary" onClick={getQuote} disabled={quoting}>
            {quoting ? 'Calculating…' : 'Calculate charge'}
          </button>
          {quote && (
            <button onClick={confirmOrder} disabled={placing}>
              {placing ? 'Placing…' : `Confirm & place order`}
            </button>
          )}
        </div>

        {quote && (
          <div className="quote-box">
            <div className="quote-row"><span>Route</span><span className="mono">{quote.pickupZone} → {quote.dropZone} · {quote.isIntraZone ? 'Intra-zone' : 'Inter-zone'}</span></div>
            <div className="quote-row"><span>Volumetric weight</span><span className="mono">{quote.volumetricWeight} kg</span></div>
            <div className="quote-row"><span>Chargeable weight</span><span className="mono">{quote.chargeableWeight} kg</span></div>
            <div className="quote-row"><span>Base charge</span><span className="mono">₹{quote.baseCharge}</span></div>
            <div className="quote-row"><span>Weight charge (@ ₹{quote.ratePerKgApplied}/kg)</span><span className="mono">₹{quote.weightCharge}</span></div>
            {quote.codSurcharge > 0 && <div className="quote-row"><span>COD surcharge</span><span className="mono">₹{quote.codSurcharge}</span></div>}
            <div className="quote-total"><span>Total</span><span className="amount">₹{quote.total}</span></div>
          </div>
        )}
      </div>

      <div className="card">
        <h4>Shipment history</h4>
        <h2 style={{ marginBottom: 16 }}>My orders</h2>
        {orders === null && <OrdersSkeleton />}
        {orders && orders.length === 0 && (
          <div className="empty-state">
            <div className="icon">📦</div>
            <div className="title">No orders yet</div>
            <p>Book your first shipment above — pricing is calculated instantly.</p>
          </div>
        )}
        {orders && orders.length > 0 && (
          <table>
            <thead><tr><th>Order</th><th>Route</th><th>Status</th><th>Total</th><th></th></tr></thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o._id} className="row-hover">
                  <td className="mono">{o.orderNumber}</td>
                  <td>{o.pickupAddress.city} → {o.dropAddress.city}</td>
                  <td><StatusBadge status={o.status} /></td>
                  <td className="mono">₹{o.charge.total}</td>
                  <td><Link to={`/orders/${o._id}`}>View →</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {mapTarget && (
        <MapPicker
          title={mapTarget === 'pickupAddress' ? 'Pickup location' : 'Drop location'}
          onSelect={(addr) => applyMapResult(mapTarget, addr)}
          onClose={() => setMapTarget(null)}
        />
      )}
    </div>
  );
}

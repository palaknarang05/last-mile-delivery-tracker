import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client';

const emptyAddr = { line1: '', city: '', pincode: '' };

function StatusBadge({ status }) {
  return <span className={`badge ${status.replace(/\s/g, '')}`}>{status}</span>;
}

export default function CustomerDashboard() {
  const [orders, setOrders] = useState([]);
  const [form, setForm] = useState({
    pickupAddress: { ...emptyAddr },
    dropAddress: { ...emptyAddr },
    length: '',
    breadth: '',
    height: '',
    actualWeight: '',
    orderType: 'B2C',
    paymentType: 'Prepaid',
  });
  const [quote, setQuote] = useState(null);
  const [error, setError] = useState('');
  const [placing, setPlacing] = useState(false);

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

  async function getQuote() {
    setError('');
    try {
      const { data } = await api.post('/orders/quote', form);
      setQuote(data);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not calculate charge');
    }
  }

  async function confirmOrder() {
    setPlacing(true);
    setError('');
    try {
      await api.post('/orders', form);
      setQuote(null);
      setForm({
        pickupAddress: { ...emptyAddr },
        dropAddress: { ...emptyAddr },
        length: '',
        breadth: '',
        height: '',
        actualWeight: '',
        orderType: 'B2C',
        paymentType: 'Prepaid',
      });
      loadOrders();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not place order');
    } finally {
      setPlacing(false);
    }
  }

  return (
    <div>
      <div className="card">
        <h2>New Order</h2>
        <h4>Pickup Address</h4>
        <div className="form-grid">
          <label>Address line<input value={form.pickupAddress.line1} onChange={(e) => updateAddr('pickupAddress', 'line1', e.target.value)} /></label>
          <label>City<input value={form.pickupAddress.city} onChange={(e) => updateAddr('pickupAddress', 'city', e.target.value)} /></label>
          <label>Pincode<input value={form.pickupAddress.pincode} onChange={(e) => updateAddr('pickupAddress', 'pincode', e.target.value)} /></label>
        </div>
        <h4>Drop Address</h4>
        <div className="form-grid">
          <label>Address line<input value={form.dropAddress.line1} onChange={(e) => updateAddr('dropAddress', 'line1', e.target.value)} /></label>
          <label>City<input value={form.dropAddress.city} onChange={(e) => updateAddr('dropAddress', 'city', e.target.value)} /></label>
          <label>Pincode<input value={form.dropAddress.pincode} onChange={(e) => updateAddr('dropAddress', 'pincode', e.target.value)} /></label>
        </div>
        <h4>Package</h4>
        <div className="form-grid">
          <label>Length (cm)<input type="number" value={form.length} onChange={(e) => update('length', e.target.value)} /></label>
          <label>Breadth (cm)<input type="number" value={form.breadth} onChange={(e) => update('breadth', e.target.value)} /></label>
          <label>Height (cm)<input type="number" value={form.height} onChange={(e) => update('height', e.target.value)} /></label>
          <label>Actual weight (kg)<input type="number" value={form.actualWeight} onChange={(e) => update('actualWeight', e.target.value)} /></label>
          <label>Order type
            <select value={form.orderType} onChange={(e) => update('orderType', e.target.value)}>
              <option value="B2C">B2C</option>
              <option value="B2B">B2B</option>
            </select>
          </label>
          <label>Payment type
            <select value={form.paymentType} onChange={(e) => update('paymentType', e.target.value)}>
              <option value="Prepaid">Prepaid</option>
              <option value="COD">COD</option>
            </select>
          </label>
        </div>

        {error && <p className="error">{error}</p>}

        <div style={{ marginTop: 12, display: 'flex', gap: 10 }}>
          <button onClick={getQuote}>Calculate Charge</button>
          {quote && (
            <button onClick={confirmOrder} disabled={placing}>
              {placing ? 'Placing...' : `Confirm & Place - ₹${quote.total}`}
            </button>
          )}
        </div>

        {quote && (
          <div className="card" style={{ marginTop: 12, background: '#f0f4ff' }}>
            <p>Pickup zone: <b>{quote.pickupZone}</b> &nbsp;|&nbsp; Drop zone: <b>{quote.dropZone}</b> ({quote.isIntraZone ? 'Intra-zone' : 'Inter-zone'})</p>
            <p>Volumetric weight: {quote.volumetricWeight} kg | Chargeable weight: {quote.chargeableWeight} kg</p>
            <p>Base charge: ₹{quote.baseCharge} + Weight charge: ₹{quote.weightCharge} (@ ₹{quote.ratePerKgApplied}/kg) + COD surcharge: ₹{quote.codSurcharge}</p>
            <h3>Total: ₹{quote.total}</h3>
          </div>
        )}
      </div>

      <div className="card">
        <h2>My Orders</h2>
        <table>
          <thead>
            <tr><th>Order #</th><th>Route</th><th>Status</th><th>Total</th><th></th></tr>
          </thead>
          <tbody>
            {orders.map((o) => (
              <tr key={o._id}>
                <td>{o.orderNumber}</td>
                <td>{o.pickupAddress.city} → {o.dropAddress.city}</td>
                <td><StatusBadge status={o.status} /></td>
                <td>₹{o.charge.total}</td>
                <td><Link to={`/orders/${o._id}`}>View</Link></td>
              </tr>
            ))}
            {orders.length === 0 && <tr><td colSpan={5}>No orders yet</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}

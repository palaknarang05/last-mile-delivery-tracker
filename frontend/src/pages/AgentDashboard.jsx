import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client';
import { useAuth } from '../AuthContext.jsx';

const NEXT_STATUS = {
  Created: ['Picked Up', 'Failed'],
  'Picked Up': ['In Transit', 'Failed'],
  'In Transit': ['Out for Delivery', 'Failed'],
  'Out for Delivery': ['Delivered', 'Failed'],
  Rescheduled: ['Picked Up', 'Failed'],
};

export default function AgentDashboard() {
  const { user } = useAuth();
  const [orders, setOrders] = useState([]);
  const [available, setAvailable] = useState(user.isAvailable);
  const [error, setError] = useState('');

  function load() {
    api.get('/orders').then((r) => setOrders(r.data));
  }
  useEffect(load, []);

  async function toggleAvailability() {
    const next = !available;
    await api.patch('/users/me/availability', { isAvailable: next });
    setAvailable(next);
  }

  async function updateStatus(orderId, status) {
    let note = '';
    if (status === 'Failed') {
      note = window.prompt('Reason for failed delivery?') || 'Delivery failed';
    }
    try {
      await api.patch(`/orders/${orderId}/status`, { status, note, failedReason: note });
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Update failed');
    }
  }

  return (
    <div>
      <div className="card">
        <h2>Agent Dashboard</h2>
        <p>
          Availability: <b>{available ? 'Available' : 'Unavailable'}</b>
          <button className="secondary" style={{ marginLeft: 10 }} onClick={toggleAvailability}>
            Toggle
          </button>
        </p>
      </div>

      {error && <p className="error">{error}</p>}

      <div className="card">
        <h3>My Assigned Orders</h3>
        <table>
          <thead>
            <tr><th>Order #</th><th>Route</th><th>Status</th><th>Actions</th></tr>
          </thead>
          <tbody>
            {orders.map((o) => (
              <tr key={o._id}>
                <td><Link to={`/orders/${o._id}`}>{o.orderNumber}</Link></td>
                <td>{o.pickupAddress.city} → {o.dropAddress.city}</td>
                <td><span className={`badge ${o.status.replace(/\s/g, '')}`}>{o.status}</span></td>
                <td>
                  {(NEXT_STATUS[o.status] || []).map((s) => (
                    <button key={s} className="secondary" style={{ marginRight: 6 }} onClick={() => updateStatus(o._id, s)}>
                      {s}
                    </button>
                  ))}
                </td>
              </tr>
            ))}
            {orders.length === 0 && <tr><td colSpan={4}>No orders assigned</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client';
import { useAuth } from '../AuthContext.jsx';
import { useToast } from '../Toast.jsx';

const NEXT_STATUS = {
  Created: ['Picked Up', 'Failed'],
  'Picked Up': ['In Transit', 'Failed'],
  'In Transit': ['Out for Delivery', 'Failed'],
  'Out for Delivery': ['Delivered', 'Failed'],
  Rescheduled: ['Picked Up', 'Failed'],
};

export default function AgentDashboard() {
  const { user } = useAuth();
  const toast = useToast();
  const [orders, setOrders] = useState(null);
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
    toast(next ? 'You are now available for assignment' : 'You are now unavailable');
  }

  async function updateStatus(orderId, status) {
    let note = '';
    if (status === 'Failed') {
      note = window.prompt('Reason for failed delivery?') || 'Delivery failed';
    }
    try {
      await api.patch(`/orders/${orderId}/status`, { status, note, failedReason: note });
      toast(`Order marked ${status}`, status === 'Failed' ? 'error' : 'success');
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Update failed');
    }
  }

  const active = orders?.filter((o) => !['Delivered', 'Failed'].includes(o.status)) || [];
  const closed = orders?.filter((o) => ['Delivered', 'Failed'].includes(o.status)) || [];

  return (
    <div>
      <div className="card">
        <div className="card-header">
          <div>
            <h4>Agent console</h4>
            <h2>{user.name.split(' ')[0]}'s route</h2>
          </div>
          <button className={available ? 'secondary' : ''} onClick={toggleAvailability}>
            {available ? '● Available' : '○ Unavailable'}
          </button>
        </div>
        <p className="hint">Toggle off if you're on a break — auto-assignment skips unavailable agents.</p>
      </div>

      {error && <div className="error">{error}</div>}

      <div className="card">
        <h4>In progress</h4>
        <h2 style={{ marginBottom: 16 }}>Assigned orders</h2>
        {orders === null && <div className="skeleton" style={{ height: 80 }} />}
        {orders && active.length === 0 && (
          <div className="empty-state">
            <div className="icon">🚚</div>
            <div className="title">No active orders</div>
            <p>New assignments will appear here as they come in.</p>
          </div>
        )}
        {active.length > 0 && (
          <table>
            <thead><tr><th>Order</th><th>Route</th><th>Status</th><th>Next step</th></tr></thead>
            <tbody>
              {active.map((o) => (
                <tr key={o._id} className="row-hover">
                  <td className="mono"><Link to={`/orders/${o._id}`}>{o.orderNumber}</Link></td>
                  <td>{o.pickupAddress.city} → {o.dropAddress.city}</td>
                  <td><span className={`badge ${o.status.replace(/\s/g, '')}`}>{o.status}</span></td>
                  <td>
                    {(NEXT_STATUS[o.status] || []).map((s) => (
                      <button key={s} className={s === 'Failed' ? 'secondary' : ''} style={{ marginRight: 6 }} onClick={() => updateStatus(o._id, s)}>
                        {s}
                      </button>
                    ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {closed.length > 0 && (
        <div className="card">
          <h4>Closed</h4>
          <table>
            <thead><tr><th>Order</th><th>Route</th><th>Status</th></tr></thead>
            <tbody>
              {closed.map((o) => (
                <tr key={o._id} className="row-hover">
                  <td className="mono"><Link to={`/orders/${o._id}`}>{o.orderNumber}</Link></td>
                  <td>{o.pickupAddress.city} → {o.dropAddress.city}</td>
                  <td><span className={`badge ${o.status.replace(/\s/g, '')}`}>{o.status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

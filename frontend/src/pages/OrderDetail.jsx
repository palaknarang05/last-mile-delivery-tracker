import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import api from '../api/client';
import { useAuth } from '../AuthContext.jsx';
import { useToast } from '../Toast.jsx';
import RouteStepper from '../components/RouteStepper.jsx';

export default function OrderDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const toast = useToast();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [busy, setBusy] = useState(false);

  function load() {
    api.get(`/orders/${id}`).then((r) => setOrder(r.data)).catch((e) => setError(e.response?.data?.message || 'Failed to load'));
  }
  useEffect(load, [id]);

  async function reschedule() {
    if (!rescheduleDate) return;
    setBusy(true);
    try {
      await api.post(`/orders/${id}/reschedule`, { rescheduledDate: rescheduleDate });
      toast('Delivery rescheduled', 'success');
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Reschedule failed');
    } finally {
      setBusy(false);
    }
  }

  if (error) return <div className="card"><div className="error">{error}</div></div>;
  if (!order) return (
    <div className="card">
      <div className="skeleton" style={{ height: 60, marginBottom: 12 }} />
      <div className="skeleton" style={{ height: 20, width: '60%' }} />
    </div>
  );

  return (
    <div>
      <div className="card">
        <div className="card-header">
          <div>
            <h4>Order detail</h4>
            <h2 className="mono">{order.orderNumber}</h2>
          </div>
          <span className={`badge ${order.status.replace(/\s/g, '')}`}>{order.status}</span>
        </div>

        <RouteStepper status={order.status} />

        <div className="form-grid" style={{ marginTop: 20 }}>
          <div>
            <h4>Pickup</h4>
            <p style={{ color: 'var(--text)' }}>{order.pickupAddress.line1}, {order.pickupAddress.city}</p>
            <p className="hint mono">{order.pickupAddress.pincode} · {order.pickupAddress.zone?.name}</p>
          </div>
          <div>
            <h4>Drop</h4>
            <p style={{ color: 'var(--text)' }}>{order.dropAddress.line1}, {order.dropAddress.city}</p>
            <p className="hint mono">{order.dropAddress.pincode} · {order.dropAddress.zone?.name}</p>
          </div>
          <div>
            <h4>Package</h4>
            <p className="mono" style={{ color: 'var(--text)' }}>{order.package.length}×{order.package.breadth}×{order.package.height} cm</p>
            <p className="hint">actual {order.package.actualWeight}kg · chargeable {order.package.chargeableWeight}kg</p>
          </div>
          <div>
            <h4>Payment</h4>
            <p style={{ color: 'var(--text)' }}>{order.orderType} · {order.paymentType}</p>
            <p className="hint mono">Total ₹{order.charge.total}</p>
          </div>
        </div>

        {order.assignedAgent && (
          <div style={{ marginTop: 16, paddingTop: 16, borderTop: '1px solid var(--border-soft)' }}>
            <h4>Delivery agent</h4>
            <p style={{ color: 'var(--text)' }}>{order.assignedAgent.name} · {order.assignedAgent.phone || order.assignedAgent.email}</p>
          </div>
        )}

        {order.failedDeliveryReason && (
          <div className="error" style={{ marginTop: 16 }}>Delivery failed: {order.failedDeliveryReason}</div>
        )}

        {order.status === 'Failed' && user.role === 'customer' && (
          <div style={{ marginTop: 16, display: 'flex', gap: 10, alignItems: 'flex-end' }}>
            <label style={{ flex: 1, maxWidth: 200 }}>Reschedule to
              <input type="date" value={rescheduleDate} onChange={(e) => setRescheduleDate(e.target.value)} />
            </label>
            <button onClick={reschedule} disabled={busy || !rescheduleDate}>{busy ? 'Rescheduling…' : 'Reschedule delivery'}</button>
          </div>
        )}
      </div>

      <div className="card">
        <h4>Audit trail</h4>
        <h2 style={{ marginBottom: 4 }}>Tracking history</h2>
        <div className="timeline">
          {order.trackingHistory.map((ev, i) => (
            <div className="timeline-item" key={i}>
              <div className="timeline-status">{ev.status}</div>
              <div className="timeline-meta">{new Date(ev.timestamp).toLocaleString()} · {ev.actor?.name || 'system'} ({ev.actorRole}){ev.note && ` — ${ev.note}`}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../api/client';
import { useAuth } from '../AuthContext.jsx';
import { useToast } from '../Toast.jsx';
import RouteStepper from '../components/RouteStepper.jsx';

const LIVE_STATUSES = ['Created', 'Picked Up', 'In Transit', 'Out for Delivery'];

export default function OrderDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const toast = useToast();
  const nav = useNavigate();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [busy, setBusy] = useState(false);
  const pollRef = useRef(null);

  function load(silent) {
    api.get(`/orders/${id}`)
      .then((r) => setOrder(r.data))
      .catch((e) => { if (!silent) setError(e.response?.data?.message || 'Failed to load'); });
  }

  useEffect(() => {
    load(false);
    return () => clearInterval(pollRef.current);
  }, [id]);

  // Live tracking: poll while the order is still moving. Stops automatically
  // once it reaches a terminal state, so it doesn't run forever in the background.
  useEffect(() => {
    clearInterval(pollRef.current);
    if (order && LIVE_STATUSES.includes(order.status)) {
      pollRef.current = setInterval(() => load(true), 6000);
    }
    return () => clearInterval(pollRef.current);
  }, [order?.status]);

  async function reschedule() {
    if (!rescheduleDate) return;
    setBusy(true);
    try {
      await api.post(`/orders/${id}/reschedule`, { rescheduledDate: rescheduleDate });
      toast('Delivery rescheduled', 'success');
      load(false);
    } catch (err) {
      setError(err.response?.data?.message || 'Reschedule failed');
    } finally {
      setBusy(false);
    }
  }

  async function cancelOrder() {
    if (!window.confirm('Cancel this order? This cannot be undone.')) return;
    setBusy(true);
    try {
      await api.post(`/orders/${id}/cancel`, {});
      toast('Order cancelled', 'success');
      load(false);
    } catch (err) {
      toast(err.response?.data?.message || 'Could not cancel', 'error');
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

  const isLive = LIVE_STATUSES.includes(order.status);

  return (
    <div>
      <div className="card">
        <div className="card-header">
          <div>
            <h4>Order detail</h4>
            <h2 className="mono">{order.orderNumber}</h2>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {isLive && <span className="hint" style={{ display: 'flex', alignItems: 'center', gap: 5 }}><span style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--success)', display: 'inline-block' }} />Live</span>}
            <span className={`badge ${order.status.replace(/\s/g, '')}`}>{order.status}</span>
          </div>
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
              <input type="date" min={new Date().toISOString().slice(0, 10)} value={rescheduleDate} onChange={(e) => setRescheduleDate(e.target.value)} />
            </label>
            <button onClick={reschedule} disabled={busy || !rescheduleDate}>{busy ? 'Rescheduling…' : 'Reschedule delivery'}</button>
          </div>
        )}

        {order.status === 'Created' && (user.role === 'customer' || user.role === 'admin') && (
          <div style={{ marginTop: 16 }}>
            <button className="secondary" onClick={cancelOrder} disabled={busy}>Cancel order</button>
            <span className="hint" style={{ marginLeft: 10 }}>Free to cancel — not yet picked up.</span>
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

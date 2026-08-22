import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import api from '../api/client';
import { useAuth } from '../AuthContext.jsx';

export default function OrderDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');
  const [rescheduleDate, setRescheduleDate] = useState('');

  function load() {
    api.get(`/orders/${id}`).then((r) => setOrder(r.data)).catch((e) => setError(e.response?.data?.message || 'Failed to load'));
  }
  useEffect(load, [id]);

  async function reschedule() {
    if (!rescheduleDate) return;
    try {
      await api.post(`/orders/${id}/reschedule`, { rescheduledDate: rescheduleDate });
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Reschedule failed');
    }
  }

  if (error) return <div className="card error">{error}</div>;
  if (!order) return <div className="card">Loading...</div>;

  return (
    <div>
      <div className="card">
        <h2>Order {order.orderNumber}</h2>
        <p>Status: <span className={`badge ${order.status.replace(/\s/g, '')}`}>{order.status}</span></p>
        <p>Pickup: {order.pickupAddress.line1}, {order.pickupAddress.city} - {order.pickupAddress.pincode} ({order.pickupAddress.zone?.name})</p>
        <p>Drop: {order.dropAddress.line1}, {order.dropAddress.city} - {order.dropAddress.pincode} ({order.dropAddress.zone?.name})</p>
        <p>Package: {order.package.length}x{order.package.breadth}x{order.package.height} cm, actual {order.package.actualWeight}kg, chargeable {order.package.chargeableWeight}kg</p>
        <p>Order type: {order.orderType} | Payment: {order.paymentType} | Total: ₹{order.charge.total}</p>
        {order.assignedAgent && <p>Agent: {order.assignedAgent.name} ({order.assignedAgent.phone || order.assignedAgent.email})</p>}
        {order.failedDeliveryReason && <p className="error">Failure reason: {order.failedDeliveryReason}</p>}

        {order.status === 'Failed' && user.role === 'customer' && (
          <div style={{ marginTop: 12 }}>
            <label>Reschedule delivery to: </label>
            <input type="date" value={rescheduleDate} onChange={(e) => setRescheduleDate(e.target.value)} />
            <button onClick={reschedule} style={{ marginLeft: 8 }}>Reschedule</button>
          </div>
        )}
      </div>

      <div className="card">
        <h3>Tracking Timeline</h3>
        <div className="timeline">
          {order.trackingHistory.map((ev, i) => (
            <div className="timeline-item" key={i}>
              <b>{ev.status}</b> — {new Date(ev.timestamp).toLocaleString()}
              <div style={{ fontSize: 13, color: '#555' }}>
                by {ev.actor?.name || 'system'} ({ev.actorRole}) {ev.note && `— ${ev.note}`}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

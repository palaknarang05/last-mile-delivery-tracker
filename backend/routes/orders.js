const express = require('express');
const Order = require('../models/Order');
const { protect, allow } = require('../middleware/auth');
const { detectZone, calculateCharge } = require('../utils/rateEngine');
const { findNearestAvailableAgent } = require('../utils/assignAgent');
const { sendStatusEmail } = require('../utils/notify');

const router = express.Router();

function genOrderNumber() {
  const ts = Date.now().toString(36).toUpperCase();
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `ORD-${ts}-${rand}`;
}

const VALID_TRANSITIONS = {
  Created: ['Picked Up', 'Failed'],
  'Picked Up': ['In Transit', 'Failed'],
  'In Transit': ['Out for Delivery', 'Failed'],
  'Out for Delivery': ['Delivered', 'Failed'],
  Failed: ['Rescheduled'],
  Rescheduled: ['Picked Up', 'Failed'],
  Delivered: [],
};

async function pushTrackingEvent(order, { status, actor, actorRole, note }) {
  order.status = status;
  order.trackingHistory.push({ status, actor: actor._id, actorRole, note: note || '' });
  await order.save();
  const customer = await order.populate('customer', 'name email');
  await sendStatusEmail({
    to: customer.customer.email,
    orderNumber: order.orderNumber,
    status,
    note,
  });
}

// -------- Quote: compute charge WITHOUT creating the order, so the UI can show
// the price and let the customer confirm before submitting. --------
router.post('/quote', protect, allow('customer', 'admin'), async (req, res) => {
  try {
    const { pickupAddress, dropAddress, length, breadth, height, actualWeight, orderType, paymentType } = req.body;
    if (!pickupAddress || !dropAddress || !length || !breadth || !height || !actualWeight) {
      return res.status(400).json({ message: 'Missing required order fields' });
    }
    const pickupZone = await detectZone(pickupAddress.pincode);
    const dropZone = await detectZone(dropAddress.pincode);
    const chargeBreakdown = await calculateCharge({
      pickupZoneId: pickupZone._id,
      dropZoneId: dropZone._id,
      actualWeight,
      length,
      breadth,
      height,
      orderType,
      paymentType,
    });
    res.json({
      pickupZone: pickupZone.name,
      dropZone: dropZone.name,
      ...chargeBreakdown,
    });
  } catch (err) {
    res.status(err.statusCode || 500).json({ message: err.message });
  }
});

// -------- Create order (customer for self, or admin on behalf of a customer) --------
router.post('/', protect, allow('customer', 'admin'), async (req, res) => {
  try {
    const {
      customerId, // required if req.user is admin creating on behalf
      pickupAddress, // { line1, city, pincode }
      dropAddress, // { line1, city, pincode }
      length,
      breadth,
      height,
      actualWeight,
      orderType,
      paymentType,
    } = req.body;

    if (!pickupAddress || !dropAddress || !length || !breadth || !height || !actualWeight) {
      return res.status(400).json({ message: 'Missing required order fields' });
    }
    if (!['B2B', 'B2C'].includes(orderType)) {
      return res.status(400).json({ message: 'orderType must be B2B or B2C' });
    }
    if (!['Prepaid', 'COD'].includes(paymentType)) {
      return res.status(400).json({ message: 'paymentType must be Prepaid or COD' });
    }

    const customer = req.user.role === 'admin' ? customerId : req.user._id;
    if (!customer) return res.status(400).json({ message: 'customerId required when admin creates order' });

    const pickupZone = await detectZone(pickupAddress.pincode);
    const dropZone = await detectZone(dropAddress.pincode);

    const chargeBreakdown = await calculateCharge({
      pickupZoneId: pickupZone._id,
      dropZoneId: dropZone._id,
      actualWeight,
      length,
      breadth,
      height,
      orderType,
      paymentType,
    });

    const order = new Order({
      orderNumber: genOrderNumber(),
      customer,
      createdBy: req.user._id,
      pickupAddress: { ...pickupAddress, zone: pickupZone._id },
      dropAddress: { ...dropAddress, zone: dropZone._id },
      package: {
        length,
        breadth,
        height,
        actualWeight,
        volumetricWeight: chargeBreakdown.volumetricWeight,
        chargeableWeight: chargeBreakdown.chargeableWeight,
      },
      orderType,
      paymentType,
      charge: {
        isIntraZone: chargeBreakdown.isIntraZone,
        ratePerKgApplied: chargeBreakdown.ratePerKgApplied,
        baseCharge: chargeBreakdown.baseCharge,
        weightCharge: chargeBreakdown.weightCharge,
        codSurcharge: chargeBreakdown.codSurcharge,
        total: chargeBreakdown.total,
      },
      status: 'Created',
      trackingHistory: [
        {
          status: 'Created',
          actor: req.user._id,
          actorRole: req.user.role,
          note: 'Order created',
        },
      ],
    });

    await order.save();
    res.status(201).json(order);
  } catch (err) {
    res.status(err.statusCode || 500).json({ message: err.message });
  }
});

// -------- List orders (role-scoped) --------
router.get('/', protect, async (req, res) => {
  const filter = {};
  if (req.user.role === 'customer') filter.customer = req.user._id;
  if (req.user.role === 'agent') filter.assignedAgent = req.user._id;

  // Admin can filter by status / zone / agent
  if (req.user.role === 'admin') {
    if (req.query.status) filter.status = req.query.status;
    if (req.query.agent) filter.assignedAgent = req.query.agent;
    if (req.query.zone) {
      filter.$or = [{ 'pickupAddress.zone': req.query.zone }, { 'dropAddress.zone': req.query.zone }];
    }
  }

  const orders = await Order.find(filter)
    .populate('customer', 'name email')
    .populate('assignedAgent', 'name email phone')
    .sort({ createdAt: -1 });
  res.json(orders);
});

// -------- Get single order with full tracking timeline --------
router.get('/:id', protect, async (req, res) => {
  const order = await Order.findById(req.params.id)
    .populate('customer', 'name email')
    .populate('assignedAgent', 'name email phone')
    .populate('pickupAddress.zone', 'name')
    .populate('dropAddress.zone', 'name')
    .populate('trackingHistory.actor', 'name role');
  if (!order) return res.status(404).json({ message: 'Order not found' });

  const isOwner = order.customer._id.equals(req.user._id);
  const isAssignedAgent = order.assignedAgent && order.assignedAgent._id.equals(req.user._id);
  if (req.user.role !== 'admin' && !isOwner && !isAssignedAgent) {
    return res.status(403).json({ message: 'Forbidden' });
  }
  res.json(order);
});

// -------- Assign agent: manual (admin picks) or auto (nearest available) --------
router.post('/:id/assign', protect, allow('admin'), async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found' });

    const { agentId, mode } = req.body; // mode: 'manual' | 'auto'

    let agent;
    if (mode === 'auto') {
      agent = await findNearestAvailableAgent({ pickupZoneId: order.pickupAddress.zone });
      if (!agent) return res.status(409).json({ message: 'No available agent found' });
    } else {
      if (!agentId) return res.status(400).json({ message: 'agentId required for manual assignment' });
      const User = require('../models/User');
      agent = await User.findOne({ _id: agentId, role: 'agent' });
      if (!agent) return res.status(404).json({ message: 'Agent not found' });
    }

    order.assignedAgent = agent._id;
    order.assignmentMode = mode === 'auto' ? 'auto' : 'manual';
    order.trackingHistory.push({
      status: order.status,
      actor: req.user._id,
      actorRole: 'admin',
      note: `Assigned to agent ${agent.name} (${order.assignmentMode})`,
    });
    await order.save();
    res.json(order);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// -------- Update status (agent moves order through lifecycle; admin can override) --------
router.patch('/:id/status', protect, allow('agent', 'admin'), async (req, res) => {
  try {
    const { status, note, failedReason } = req.body;
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found' });

    if (req.user.role === 'agent') {
      if (!order.assignedAgent || !order.assignedAgent.equals(req.user._id)) {
        return res.status(403).json({ message: 'Order not assigned to you' });
      }
      const allowedNext = VALID_TRANSITIONS[order.status] || [];
      if (!allowedNext.includes(status)) {
        return res.status(400).json({
          message: `Invalid transition from ${order.status} to ${status}`,
        });
      }
    }
    // Admin override: allowed to set any status directly, logged as override.

    if (status === 'Failed') {
      order.failedDeliveryReason = failedReason || note || 'Delivery failed';
    }

    await pushTrackingEvent(order, {
      status,
      actor: req.user,
      actorRole: req.user.role,
      note: req.user.role === 'admin' ? `[ADMIN OVERRIDE] ${note || ''}`.trim() : note,
    });

    res.json(order);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// -------- Customer reschedules a failed delivery --------
router.post('/:id/reschedule', protect, allow('customer', 'admin'), async (req, res) => {
  try {
    const { rescheduledDate } = req.body;
    if (!rescheduledDate) return res.status(400).json({ message: 'rescheduledDate is required' });

    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found' });
    if (order.status !== 'Failed') {
      return res.status(400).json({ message: 'Only a Failed order can be rescheduled' });
    }
    if (req.user.role === 'customer' && !order.customer.equals(req.user._id)) {
      return res.status(403).json({ message: 'Forbidden' });
    }

    order.rescheduledDate = new Date(rescheduledDate);

    // Re-run auto-assignment for the reattempt; agent may need to be reassigned.
    const agent = await findNearestAvailableAgent({ pickupZoneId: order.pickupAddress.zone });
    order.assignedAgent = agent ? agent._id : null;
    order.assignmentMode = agent ? 'auto' : null;

    await pushTrackingEvent(order, {
      status: 'Rescheduled',
      actor: req.user,
      actorRole: req.user.role,
      note: `Rescheduled to ${order.rescheduledDate.toDateString()}${
        agent ? `, reassigned to ${agent.name}` : ', no agent available yet'
      }`,
    });

    res.json(order);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;

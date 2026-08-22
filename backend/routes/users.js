const express = require('express');
const User = require('../models/User');
const { protect, allow } = require('../middleware/auth');

const router = express.Router();

// Admin: list agents (optionally filter by zone)
router.get('/agents', protect, allow('admin'), async (req, res) => {
  const filter = { role: 'agent' };
  if (req.query.zone) filter.zone = req.query.zone;
  const agents = await User.find(filter).populate('zone', 'name').select('-password');
  res.json(agents);
});

// Agent: toggle own availability
router.patch('/me/availability', protect, allow('agent'), async (req, res) => {
  const { isAvailable } = req.body;
  req.user.isAvailable = !!isAvailable;
  await req.user.save();
  res.json({ isAvailable: req.user.isAvailable });
});

// Agent: update own live location (used for nearest-agent auto-assignment)
router.patch('/me/location', protect, allow('agent'), async (req, res) => {
  const { lat, lng } = req.body;
  req.user.currentLocation = { lat, lng };
  await req.user.save();
  res.json({ currentLocation: req.user.currentLocation });
});

module.exports = router;

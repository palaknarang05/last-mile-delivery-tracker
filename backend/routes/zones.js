const express = require('express');
const Zone = require('../models/Zone');
const { protect, allow } = require('../middleware/auth');

const router = express.Router();

router.get('/', protect, async (req, res) => {
  const zones = await Zone.find().sort({ name: 1 });
  res.json(zones);
});

router.post('/', protect, allow('admin'), async (req, res) => {
  try {
    const { name, pincodes } = req.body;
    const zone = await Zone.create({ name, pincodes: pincodes || [] });
    res.status(201).json(zone);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

router.put('/:id', protect, allow('admin'), async (req, res) => {
  try {
    const zone = await Zone.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });
    if (!zone) return res.status(404).json({ message: 'Zone not found' });
    res.json(zone);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

router.delete('/:id', protect, allow('admin'), async (req, res) => {
  const zone = await Zone.findByIdAndDelete(req.params.id);
  if (!zone) return res.status(404).json({ message: 'Zone not found' });
  res.json({ message: 'Zone deleted' });
});

module.exports = router;

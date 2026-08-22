const express = require('express');
const RateCard = require('../models/RateCard');
const { protect, allow } = require('../middleware/auth');

const router = express.Router();

router.get('/', protect, async (req, res) => {
  const cards = await RateCard.find();
  res.json(cards);
});

// Upsert by orderType so admin can PUT to configure B2B or B2C in one call.
router.put('/:orderType', protect, allow('admin'), async (req, res) => {
  try {
    const { orderType } = req.params;
    if (!['B2B', 'B2C'].includes(orderType)) {
      return res.status(400).json({ message: 'orderType must be B2B or B2C' });
    }
    const card = await RateCard.findOneAndUpdate(
      { orderType },
      { ...req.body, orderType },
      { new: true, upsert: true, runValidators: true }
    );
    res.json(card);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

module.exports = router;

const mongoose = require('mongoose');

// One active rate card per orderType (B2B / B2C). Admin edits this instead of
// hardcoding numbers anywhere in the rate engine.
const rateCardSchema = new mongoose.Schema(
  {
    orderType: { type: String, enum: ['B2B', 'B2C'], required: true, unique: true },
    baseCharge: { type: Number, required: true, default: 0, min: [0, 'Base charge cannot be negative'] },
    intraZoneRatePerKg: { type: Number, required: true, min: [0.01, 'Rate must be greater than 0'] },
    interZoneRatePerKg: { type: Number, required: true, min: [0.01, 'Rate must be greater than 0'] },
    codSurchargeType: { type: String, enum: ['flat', 'percent'], default: 'flat' },
    codSurchargeValue: { type: Number, default: 0, min: [0, 'Surcharge cannot be negative'] },
    minChargeableWeight: { type: Number, default: 0.5, min: [0.01, 'Minimum weight must be greater than 0'] },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('RateCard', rateCardSchema);

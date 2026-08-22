const mongoose = require('mongoose');

// One active rate card per orderType (B2B / B2C). Admin edits this instead of
// hardcoding numbers anywhere in the rate engine.
const rateCardSchema = new mongoose.Schema(
  {
    orderType: { type: String, enum: ['B2B', 'B2C'], required: true, unique: true },
    baseCharge: { type: Number, required: true, default: 0 }, // flat charge added to every order
    intraZoneRatePerKg: { type: Number, required: true }, // pickup zone === drop zone
    interZoneRatePerKg: { type: Number, required: true }, // pickup zone !== drop zone
    codSurchargeType: { type: String, enum: ['flat', 'percent'], default: 'flat' },
    codSurchargeValue: { type: Number, default: 0 }, // amount if flat, % if percent
    minChargeableWeight: { type: Number, default: 0.5 }, // kg floor, admin configurable
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('RateCard', rateCardSchema);

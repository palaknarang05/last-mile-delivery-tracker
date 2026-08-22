const mongoose = require('mongoose');

// Admin defines zones and assigns pincodes/areas to each zone.
// Zone detection for an order = lookup which zone a pincode belongs to.
const zoneSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true }, // e.g. "North Delhi"
    pincodes: [{ type: String, required: true }], // areas covered by this zone
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Zone', zoneSchema);

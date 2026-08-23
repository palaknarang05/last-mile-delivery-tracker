const mongoose = require('mongoose');

// Admin defines zones and assigns pincodes/areas to each zone.
// Zone detection for an order = lookup which zone a pincode belongs to.
const zoneSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true }, // e.g. "North Delhi"
    pincodes: [{
      type: String,
      required: true,
      validate: {
        validator: (v) => /^[1-9][0-9]{5}$/.test(v),
        message: (props) => `${props.value} is not a valid 6-digit pincode`,
      },
    }],
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Zone', zoneSchema);

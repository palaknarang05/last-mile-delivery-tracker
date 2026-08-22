const mongoose = require('mongoose');

const addressSchema = new mongoose.Schema(
  {
    line1: { type: String, required: true },
    city: { type: String, required: true },
    pincode: { type: String, required: true },
    zone: { type: mongoose.Schema.Types.ObjectId, ref: 'Zone', required: true },
  },
  { _id: false }
);

// Every status change is appended here and never mutated/removed -> immutable audit trail.
const trackingEventSchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: [
        'Created',
        'Picked Up',
        'In Transit',
        'Out for Delivery',
        'Delivered',
        'Failed',
        'Rescheduled',
      ],
      required: true,
    },
    timestamp: { type: Date, default: Date.now },
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    actorRole: { type: String, enum: ['customer', 'agent', 'admin', 'system'], required: true },
    note: { type: String, default: '' },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    orderNumber: { type: String, required: true, unique: true },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }, // customer or admin-on-behalf

    pickupAddress: { type: addressSchema, required: true },
    dropAddress: { type: addressSchema, required: true },

    package: {
      length: { type: Number, required: true }, // cm
      breadth: { type: Number, required: true }, // cm
      height: { type: Number, required: true }, // cm
      actualWeight: { type: Number, required: true }, // kg
      volumetricWeight: { type: Number, required: true }, // computed: L*B*H/5000
      chargeableWeight: { type: Number, required: true }, // max(actual, volumetric, minFloor)
    },

    orderType: { type: String, enum: ['B2B', 'B2C'], required: true },
    paymentType: { type: String, enum: ['Prepaid', 'COD'], required: true },

    charge: {
      isIntraZone: { type: Boolean, required: true },
      ratePerKgApplied: { type: Number, required: true },
      baseCharge: { type: Number, required: true },
      weightCharge: { type: Number, required: true },
      codSurcharge: { type: Number, required: true, default: 0 },
      total: { type: Number, required: true },
    },

    status: {
      type: String,
      enum: [
        'Created',
        'Picked Up',
        'In Transit',
        'Out for Delivery',
        'Delivered',
        'Failed',
        'Rescheduled',
      ],
      default: 'Created',
    },

    assignedAgent: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    assignmentMode: { type: String, enum: ['auto', 'manual', null], default: null },

    failedDeliveryReason: { type: String, default: null },
    rescheduledDate: { type: Date, default: null },

    trackingHistory: { type: [trackingEventSchema], default: [] },
  },
  { timestamps: true }
);

orderSchema.index({ status: 1 });
orderSchema.index({ 'pickupAddress.zone': 1 });
orderSchema.index({ 'dropAddress.zone': 1 });
orderSchema.index({ assignedAgent: 1 });

module.exports = mongoose.model('Order', orderSchema);

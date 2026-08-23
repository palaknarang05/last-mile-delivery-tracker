const mongoose = require('mongoose');

const addressSchema = new mongoose.Schema(
  {
    line1: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true },
    pincode: {
      type: String,
      required: true,
      trim: true,
      match: [/^[1-9][0-9]{5}$/, 'Pincode must be a valid 6-digit Indian pincode'],
    },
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
        'Cancelled',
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
      length: { type: Number, required: true, min: [1, 'Length must be at least 1 cm'], max: [200, 'Length cannot exceed 200 cm'] }, // cm
      breadth: { type: Number, required: true, min: [1, 'Breadth must be at least 1 cm'], max: [200, 'Breadth cannot exceed 200 cm'] }, // cm
      height: { type: Number, required: true, min: [1, 'Height must be at least 1 cm'], max: [200, 'Height cannot exceed 200 cm'] }, // cm
      actualWeight: { type: Number, required: true, min: [0.01, 'Weight must be greater than 0'], max: [100, 'Weight cannot exceed 100 kg'] }, // kg
      volumetricWeight: { type: Number, required: true, min: 0 }, // computed: L*B*H/5000
      chargeableWeight: { type: Number, required: true, min: 0 }, // max(actual, volumetric, minFloor)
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
        'Cancelled',
      ],
      default: 'Created',
    },

    assignedAgent: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    assignmentMode: { type: String, enum: ['auto', 'manual', null], default: null },

    failedDeliveryReason: { type: String, default: null },
    rescheduledDate: { type: Date, default: null },

    trackingHistory: { type: [trackingEventSchema], default: [] },
  },
  // optimisticConcurrency: every save() checks the document version hasn't
  // moved since it was read. If two requests race to modify the same order
  // (e.g. admin double-clicks assign, or admin + agent update at once), the
  // second save() throws a VersionError instead of silently overwriting the
  // first write - routes catch this and return 409 so the client can retry
  // with fresh data.
  { timestamps: true, optimisticConcurrency: true }
);

orderSchema.index({ status: 1 });
orderSchema.index({ 'pickupAddress.zone': 1 });
orderSchema.index({ 'dropAddress.zone': 1 });
orderSchema.index({ assignedAgent: 1 });

module.exports = mongoose.model('Order', orderSchema);

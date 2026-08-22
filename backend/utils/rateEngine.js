const Zone = require('../models/Zone');
const RateCard = require('../models/RateCard');

/**
 * Detects which Zone a given pincode belongs to.
 * Throws if no active zone covers the pincode (admin must configure it).
 */
async function detectZone(pincode) {
  const zone = await Zone.findOne({ pincodes: pincode, isActive: true });
  if (!zone) {
    const err = new Error(`No zone configured for pincode ${pincode}`);
    err.statusCode = 400;
    throw err;
  }
  return zone;
}

/**
 * Volumetric weight formula (industry standard divisor 5000):
 * volumetricWeight (kg) = (L * B * H in cm) / 5000
 */
function calcVolumetricWeight(length, breadth, height) {
  return (length * breadth * height) / 5000;
}

/**
 * Computes the full charge breakdown for an order.
 * Nothing here is hardcoded except the volumetric divisor (5000), which is an
 * industry-standard constant, not a business rate. All rates come from RateCard.
 *
 * @param {Object} params
 * @param {String} params.pickupZoneId
 * @param {String} params.dropZoneId
 * @param {Number} params.actualWeight
 * @param {Number} params.length
 * @param {Number} params.breadth
 * @param {Number} params.height
 * @param {'B2B'|'B2C'} params.orderType
 * @param {'Prepaid'|'COD'} params.paymentType
 */
async function calculateCharge({
  pickupZoneId,
  dropZoneId,
  actualWeight,
  length,
  breadth,
  height,
  orderType,
  paymentType,
}) {
  const rateCard = await RateCard.findOne({ orderType, isActive: true });
  if (!rateCard) {
    const err = new Error(`No active rate card configured for order type ${orderType}`);
    err.statusCode = 400;
    throw err;
  }

  const volumetricWeight = calcVolumetricWeight(length, breadth, height);
  const rawChargeable = Math.max(actualWeight, volumetricWeight);
  const chargeableWeight = Math.max(rawChargeable, rateCard.minChargeableWeight);

  const isIntraZone = String(pickupZoneId) === String(dropZoneId);
  const ratePerKgApplied = isIntraZone
    ? rateCard.intraZoneRatePerKg
    : rateCard.interZoneRatePerKg;

  const weightCharge = +(chargeableWeight * ratePerKgApplied).toFixed(2);
  const baseCharge = rateCard.baseCharge;

  let codSurcharge = 0;
  if (paymentType === 'COD') {
    codSurcharge =
      rateCard.codSurchargeType === 'flat'
        ? rateCard.codSurchargeValue
        : +(((baseCharge + weightCharge) * rateCard.codSurchargeValue) / 100).toFixed(2);
  }

  const total = +(baseCharge + weightCharge + codSurcharge).toFixed(2);

  return {
    volumetricWeight: +volumetricWeight.toFixed(3),
    chargeableWeight: +chargeableWeight.toFixed(3),
    isIntraZone,
    ratePerKgApplied,
    baseCharge,
    weightCharge,
    codSurcharge,
    total,
  };
}

module.exports = { detectZone, calcVolumetricWeight, calculateCharge };

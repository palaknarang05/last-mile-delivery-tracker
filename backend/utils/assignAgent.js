const User = require('../models/User');
const Order = require('../models/Order');

/**
 * Haversine distance (km) between two lat/lng points.
 * Used to rank agents when both agent and order carry live coordinates.
 */
function haversineKm(a, b) {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/**
 * Finds the best available agent for an order's pickup zone.
 *
 * Ranking:
 *  1. Must be role=agent, isAvailable=true.
 *  2. Prefer agents whose assigned `zone` matches the order's pickup zone
 *     (they know the area / are geographically closest by construction).
 *  3. If the agent has a live currentLocation, rank by haversine distance
 *     to the pickup point if pickup lat/lng was supplied; otherwise
 *  4. Tie-break by current active-order load (fewest open orders first),
 *     so work is spread instead of piling on one agent.
 *
 * Returns the chosen User doc, or null if nobody is available.
 */
async function findNearestAvailableAgent({ pickupZoneId, pickupLatLng = null }) {
  const zoneAgents = await User.find({
    role: 'agent',
    isAvailable: true,
    zone: pickupZoneId,
  }).lean();

  let pool = zoneAgents;

  // Fallback: no one in-zone is free, widen to any available agent org-wide.
  if (pool.length === 0) {
    pool = await User.find({ role: 'agent', isAvailable: true }).lean();
  }

  if (pool.length === 0) return null;

  // Attach current active-order count for load balancing.
  const activeCounts = await Order.aggregate([
    {
      $match: {
        assignedAgent: { $in: pool.map((a) => a._id) },
        status: { $in: ['Picked Up', 'In Transit', 'Out for Delivery'] },
      },
    },
    { $group: { _id: '$assignedAgent', count: { $sum: 1 } } },
  ]);
  const loadMap = new Map(activeCounts.map((c) => [String(c._id), c.count]));

  pool.forEach((agent) => {
    agent._load = loadMap.get(String(agent._id)) || 0;
    agent._distance =
      pickupLatLng && agent.currentLocation && agent.currentLocation.lat != null
        ? haversineKm(pickupLatLng, agent.currentLocation)
        : null;
  });

  pool.sort((a, b) => {
    // Known distance beats unknown distance.
    if (a._distance != null && b._distance != null) {
      if (a._distance !== b._distance) return a._distance - b._distance;
    } else if (a._distance != null) {
      return -1;
    } else if (b._distance != null) {
      return 1;
    }
    return a._load - b._load;
  });

  return pool[0];
}

module.exports = { findNearestAvailableAgent, haversineKm };

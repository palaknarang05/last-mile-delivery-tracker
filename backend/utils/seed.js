// One-time seed: creates an admin user, two zones, and B2B/B2C rate cards.
// Run with: npm run seed
require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const User = require('../models/User');
const Zone = require('../models/Zone');
const RateCard = require('../models/RateCard');

async function seed() {
  await connectDB();

  const adminEmail = 'admin@deliverytracker.com';
  let admin = await User.findOne({ email: adminEmail });
  if (!admin) {
    admin = await User.create({
      name: 'System Admin',
      email: adminEmail,
      password: 'Admin@123',
      role: 'admin',
    });
    console.log('Created admin:', adminEmail, '/ password: Admin@123');
  }

  let zoneNorth = await Zone.findOne({ name: 'Zone North' });
  if (!zoneNorth) {
    zoneNorth = await Zone.create({ name: 'Zone North', pincodes: ['110001', '110002', '282001'] });
  }
  let zoneSouth = await Zone.findOne({ name: 'Zone South' });
  if (!zoneSouth) {
    zoneSouth = await Zone.create({ name: 'Zone South', pincodes: ['560001', '560002'] });
  }
  console.log('Zones ready:', zoneNorth.name, zoneSouth.name);

  await RateCard.findOneAndUpdate(
    { orderType: 'B2C' },
    {
      orderType: 'B2C',
      baseCharge: 30,
      intraZoneRatePerKg: 20,
      interZoneRatePerKg: 35,
      codSurchargeType: 'flat',
      codSurchargeValue: 25,
      minChargeableWeight: 0.5,
      isActive: true,
    },
    { upsert: true }
  );

  await RateCard.findOneAndUpdate(
    { orderType: 'B2B' },
    {
      orderType: 'B2B',
      baseCharge: 50,
      intraZoneRatePerKg: 15,
      interZoneRatePerKg: 28,
      codSurchargeType: 'percent',
      codSurchargeValue: 2,
      minChargeableWeight: 1,
      isActive: true,
    },
    { upsert: true }
  );
  console.log('Rate cards ready');

  await mongoose.disconnect();
  console.log('Seed complete');
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});

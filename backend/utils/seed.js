require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const User = require('../models/User');
const Zone = require('../models/Zone');
const RateCard = require('../models/RateCard');

const ZONES = [
  {
    name: 'Delhi NCR',
    pincodes: [
      '110001', '110002', '110003', '110005', '110006', '110011', '110017',
      '110019', '110024', '110025', '110037', '110044', '110058', '110062',
      '110070', '110085', '110092', '122001', '122002', '122018', '201301',
      '201310',
    ],
  },
  {
    name: 'Mumbai Metro',
    pincodes: [
      '400001', '400004', '400008', '400012', '400020', '400028', '400037',
      '400050', '400058', '400064', '400070', '400076', '400080', '400092',
      '400097', '400103', '421201',
    ],
  },
  {
    name: 'Bengaluru Urban',
    pincodes: [
      '560001', '560002', '560008', '560017', '560025', '560034', '560037',
      '560043', '560066', '560068', '560076', '560078', '560093', '560100',
      '560103',
    ],
  },
  {
    name: 'Agra-Mathura Belt',
    pincodes: ['282001', '282002', '282004', '282005', '282006', '281001', '281004', '281006'],
  },
  {
    name: 'Chennai Metro',
    pincodes: ['600001', '600004', '600008', '600017', '600020', '600028', '600042', '600096'],
  },
];

async function seed() {
  await connectDB();

  // 1. Seed Admin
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

  // 2. Seed Agent (Added so you can assign orders!)
  const agentEmail = 'agent@deliverytracker.com';
  let agent = await User.findOne({ email: agentEmail });
  if (!agent) {
    agent = await User.create({
      name: 'Test Agent',
      email: agentEmail,
      password: 'Agent@123',
      role: 'agent',
      status: 'available' 
    });
    console.log('Created agent:', agentEmail, '/ password: Agent@123');
  }

  // 3. Seed Zones
  for (const z of ZONES) {
    await Zone.findOneAndUpdate(
      { name: z.name },
      { name: z.name, pincodes: z.pincodes, isActive: true },
      { upsert: true, new: true }
    );
  }
  console.log(`Zones ready: ${ZONES.length} zones, ${ZONES.reduce((s, z) => s + z.pincodes.length, 0)} pincodes total`);

  // 4. Seed Rate Cards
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
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const connectDB = require('./config/db');

const authRoutes = require('./routes/auth');
const zoneRoutes = require('./routes/zones');
const rateCardRoutes = require('./routes/rateCards');
const userRoutes = require('./routes/users');
const orderRoutes = require('./routes/orders');

const app = express();

app.use(cors({ origin: process.env.CLIENT_URL || '*' }));
app.use(express.json());

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

app.use('/api/auth', authRoutes);
app.use('/api/zones', zoneRoutes);
app.use('/api/rate-cards', rateCardRoutes);
app.use('/api/users', userRoutes);
app.use('/api/orders', orderRoutes);

// Central error handler (fallback)
app.use((err, req, res, next) => {
  console.error(err);
  if (err.name === 'VersionError') {
    return res.status(409).json({ message: 'This order was just updated by someone else - refresh and try again' });
  }
  res.status(err.statusCode || 500).json({ message: err.message || 'Server error' });
});

const PORT = process.env.PORT || 5000;

connectDB().then(() => {
  app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
});

module.exports = app;

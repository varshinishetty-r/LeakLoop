require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

// Ensure uploads directory exists
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const app = express();
const PORT = process.env.PORT || 5000;

// Middlewares
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(uploadsDir));

// Logging middleware in dev
app.use((req, res, next) => {
  if (process.env.NODE_ENV !== 'test') {
    console.log(`[${req.method}] ${req.url}`);
  }
  next();
});

// Routes
const authRoutes = require('./routes/auth');
const locationRoutes = require('./routes/locations');
const settingsRoutes = require('./routes/settings');
const ticketRoutes = require('./routes/tickets');
const plumberRoutes = require('./routes/plumber');
const notificationRoutes = require('./routes/notifications');
const adminRoutes = require('./routes/admin');
const inspectionRoutes = require('./routes/inspections');

app.use('/api/auth', authRoutes);
app.use('/api/locations', locationRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/tickets', ticketRoutes);
app.use('/api/plumber', plumberRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/inspections', inspectionRoutes);

// Health check
app.get('/api/health', (req, res) => {
  const { getNowISO } = require('./utils/time');
  res.json({
    status: 'ok',
    app: 'LeakLoop Server',
    currentTime: getNowISO()
  });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error('Unhandled Server Error:', err);
  res.status(500).json({ error: 'An unexpected server error occurred.' });
});

const { startCron } = require('./utils/cron');

// Start cron watchdog
startCron();

// Start server
app.listen(PORT, () => {
  console.log(`✓ LeakLoop backend listening on port ${PORT}`);
  console.log(`✓ API Health: http://localhost:${PORT}/api/health`);
  console.log(`✓ QR Base URL: ${process.env.QR_BASE_URL || 'http://localhost:5173'}`);
});


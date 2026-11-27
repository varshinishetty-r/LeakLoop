const express = require('express');
const router = express.Router();
const db = require('../db/database');
const { getNow, getNowISO, getOffsetMs, addOffsetMs, resetOffset } = require('../utils/time');
const { runWatchdog } = require('../utils/cron');
const { authenticateToken, requireRole } = require('../middleware/auth');

// GET /api/settings - get all system settings and current virtual time
router.get('/', (req, res) => {
  const rows = db.prepare('SELECT key, value FROM settings').all();
  const settingsObj = {};
  rows.forEach(r => {
    settingsObj[r.key] = r.value;
  });

  res.json({
    settings: settingsObj,
    currentTime: getNowISO(),
    offsetMs: getOffsetMs(),
    offsetHours: Math.round((getOffsetMs() / (1000 * 60 * 60)) * 10) / 10
  });
});

// POST /api/settings/time-skip - Skip virtual time ahead (default: 24 hours)
router.post('/time-skip', (req, res) => {
  const hours = parseFloat(req.body.hours) || 24;
  const deltaMs = hours * 60 * 60 * 1000;
  const newOffset = addOffsetMs(deltaMs);

  // Trigger watchdog right after advancing time (overdue checks + inspection creation/reminders)
  runWatchdog();

  res.json({
    message: `Advanced time by ${hours} hour(s)!`,
    currentTime: getNowISO(),
    offsetMs: newOffset,
    offsetHours: Math.round((newOffset / (1000 * 60 * 60)) * 10) / 10
  });
});

// POST /api/settings/time-reset - Reset virtual time to current real time
router.post('/time-reset', (req, res) => {
  const newOffset = resetOffset();
  res.json({
    message: 'Reset virtual time to real time.',
    currentTime: getNowISO(),
    offsetMs: newOffset,
    offsetHours: 0
  });
});

// PUT /api/settings - Update configuration (Admin only)
router.put('/', authenticateToken, requireRole('admin'), (req, res) => {
  const allowedKeys = [
    'deadline_burst_hours',
    'deadline_steady_hours',
    'deadline_drip_hours',
    'rate_drip_lph',
    'rate_steady_lph',
    'rate_burst_lph'
  ];

  const updates = req.body;
  const upsert = db.prepare(`
    INSERT INTO settings (key, value) VALUES (?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value
  `);

  const updatedKeys = [];
  for (const key of allowedKeys) {
    if (updates[key] !== undefined) {
      upsert.run(key, updates[key].toString());
      updatedKeys.push(key);
    }
  }

  res.json({
    message: 'Settings updated successfully.',
    updatedKeys
  });
});

module.exports = router;


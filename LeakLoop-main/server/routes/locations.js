const express = require('express');
const router = express.Router();
const db = require('../db/database');
const { authenticateToken, requireRole } = require('../middleware/auth');
const { generateLocationQR, getLocationReportUrl, getBaseUrl, getLocalNetworkIp } = require('../utils/qr');
const { getNowISO } = require('../utils/time');

// GET /api/locations/network-info - info for mobile scanning
router.get('/network-info', (req, res) => {
  res.json({
    localIp: getLocalNetworkIp(),
    baseUrl: getBaseUrl(req)
  });
});

// GET /api/locations - list all locations
router.get('/', async (req, res) => {
  try {
    const locations = db.prepare(`
      SELECT 
        l.id,
        l.name,
        l.block,
        l.floor,
        l.type,
        l.assigned_plumber_id,
        l.created_at,
        u.name AS plumber_name,
        u.phone AS plumber_phone
      FROM locations l
      LEFT JOIN users u ON l.assigned_plumber_id = u.id
      ORDER BY l.block ASC, l.name ASC
    `).all();

    const results = locations.map(loc => ({
      ...loc,
      report_url: getLocationReportUrl(loc.id, req)
    }));

    res.json({ locations: results });
  } catch (err) {
    console.error('Error fetching locations:', err);
    res.status(500).json({ error: 'Failed to fetch locations.' });
  }
});

// GET /api/locations/blocks - distinct block list
router.get('/blocks', (req, res) => {
  const blocks = db.prepare('SELECT DISTINCT block FROM locations ORDER BY block ASC').all().map(r => r.block);
  res.json({ blocks });
});

// GET /api/locations/qr/all - All locations with generated QR data URLs for printing
router.get('/qr/all', async (req, res) => {
  try {
    const locations = db.prepare(`
      SELECT 
        l.id,
        l.name,
        l.block,
        l.floor,
        l.type,
        u.name AS plumber_name
      FROM locations l
      LEFT JOIN users u ON l.assigned_plumber_id = u.id
      ORDER BY l.block ASC, l.name ASC
    `).all();

    const withQr = await Promise.all(
      locations.map(async loc => {
        const qrDataUrl = await generateLocationQR(loc.id, req);
        const reportUrl = getLocationReportUrl(loc.id, req);
        return {
          ...loc,
          report_url: reportUrl,
          qr_code: qrDataUrl
        };
      })
    );

    res.json({ locations: withQr });
  } catch (err) {
    console.error('Error generating bulk QR codes:', err);
    res.status(500).json({ error: 'Failed to generate QR codes.' });
  }
});

// GET /api/locations/:id/qr.png - Direct image stream for stickers and printing
router.get('/:id/qr.png', async (req, res) => {
  try {
    const QRCode = require('qrcode');
    const url = getLocationReportUrl(req.params.id, req);
    res.type('png');
    QRCode.toFileStream(res, url, {
      errorCorrectionLevel: 'H',
      margin: 2,
      width: 320,
      color: {
        dark: '#0369a1',
        light: '#ffffff'
      }
    });
  } catch (err) {
    console.error('Error streaming QR png:', err);
    res.status(500).send('Error generating QR image');
  }
});

// GET /api/locations/:id - single location with QR code
router.get('/:id', async (req, res) => {
  try {
    const location = db.prepare(`
      SELECT 
        l.id,
        l.name,
        l.block,
        l.floor,
        l.type,
        l.assigned_plumber_id,
        l.created_at,
        u.name AS plumber_name,
        u.phone AS plumber_phone
      FROM locations l
      LEFT JOIN users u ON l.assigned_plumber_id = u.id
      WHERE l.id = ?
    `).get(req.params.id);

    if (!location) {
      return res.status(404).json({ error: 'Location not found.' });
    }

    const qrDataUrl = await generateLocationQR(location.id, req);
    const reportUrl = getLocationReportUrl(location.id, req);

    res.json({
      location: {
        ...location,
        report_url: reportUrl,
        qr_code: qrDataUrl
      }
    });
  } catch (err) {
    console.error('Error fetching location:', err);
    res.status(500).json({ error: 'Failed to fetch location.' });
  }
});

// POST /api/locations - Create a new location (Admin only)
router.post('/', authenticateToken, requireRole('admin'), (req, res) => {
  const { name, block, floor, type, assigned_plumber_id } = req.body;

  if (!name || !block || !floor || !type) {
    return res.status(400).json({ error: 'Please provide name, block, floor, and type.' });
  }

  try {
    const now = getNowISO();
    const result = db.prepare(`
      INSERT INTO locations (name, block, floor, type, assigned_plumber_id, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(name.trim(), block.trim(), floor.trim(), type.trim(), assigned_plumber_id || null, now);

    res.status(201).json({
      message: 'Location added successfully!',
      locationId: result.lastInsertRowid
    });
  } catch (err) {
    console.error('Error creating location:', err);
    res.status(500).json({ error: 'Failed to create location.' });
  }
});

// PUT /api/locations/:id - Update location or reassign plumber (Admin only)
router.put('/:id', authenticateToken, requireRole('admin'), (req, res) => {
  const { name, block, floor, type, assigned_plumber_id } = req.body;

  const existing = db.prepare('SELECT id FROM locations WHERE id = ?').get(req.params.id);
  if (!existing) {
    return res.status(404).json({ error: 'Location not found.' });
  }

  try {
    db.prepare(`
      UPDATE locations
      SET name = COALESCE(?, name),
          block = COALESCE(?, block),
          floor = COALESCE(?, floor),
          type = COALESCE(?, type),
          assigned_plumber_id = ?
      WHERE id = ?
    `).run(
      name ? name.trim() : null,
      block ? block.trim() : null,
      floor ? floor.trim() : null,
      type ? type.trim() : null,
      assigned_plumber_id !== undefined ? assigned_plumber_id : null,
      req.params.id
    );

    res.json({ message: 'Location updated successfully!' });
  } catch (err) {
    console.error('Error updating location:', err);
    res.status(500).json({ error: 'Failed to update location.' });
  }
});

module.exports = router;

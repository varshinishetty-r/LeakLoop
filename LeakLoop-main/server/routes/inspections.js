const express = require('express');
const router = express.Router();
const db = require('../db/database');
const { handlePhotoUpload } = require('../middleware/upload');
const { authenticateToken } = require('../middleware/auth');
const { getNow, getNowISO } = require('../utils/time');
const { ensureMonthlyInspections, checkInspectionReminders } = require('../utils/inspectionHelper');
const { calculateDeadline, generateTicketNumber } = require('../utils/ticketHelper');

router.use(authenticateToken);

// GET /api/inspections - List monthly inspections with filters
router.get('/', (req, res) => {
  try {
    const { month, status, plumber_id } = req.query;
    const nowVirtual = getNow();
    const currentMonth = month || `${nowVirtual.getFullYear()}-${String(nowVirtual.getMonth() + 1).padStart(2, '0')}`;

    let query = `
      SELECT 
        i.*,
        l.name AS location_name,
        l.block,
        l.floor,
        l.type AS location_type,
        u.name AS plumber_name,
        u.phone AS plumber_phone,
        t.ticket_number AS created_ticket_number,
        t.status AS created_ticket_status
      FROM inspections i
      JOIN locations l ON i.location_id = l.id
      LEFT JOIN users u ON i.assigned_plumber_id = u.id
      LEFT JOIN tickets t ON i.created_ticket_id = t.id
      WHERE i.month = ?
    `;
    const params = [currentMonth];

    // If plumber, only show tasks assigned to them
    if (req.user.role === 'plumber') {
      query += ` AND i.assigned_plumber_id = ?`;
      params.push(req.user.id);
    } else if (plumber_id && plumber_id !== 'all') {
      query += ` AND i.assigned_plumber_id = ?`;
      params.push(plumber_id);
    }

    if (status && status !== 'all') {
      query += ` AND i.status = ?`;
      params.push(status);
    }

    query += ` ORDER BY l.block ASC, l.name ASC`;

    const inspections = db.prepare(query).all(...params);

    // Parse checklist_data if present
    const formatted = inspections.map(insp => ({
      ...insp,
      checklist_data: insp.checklist_data ? JSON.parse(insp.checklist_data) : null
    }));

    res.json({
      month: currentMonth,
      inspections: formatted
    });
  } catch (err) {
    console.error('Error fetching inspections:', err);
    res.status(500).json({ error: 'Failed to fetch inspections.' });
  }
});

// GET /api/inspections/stats - Summary counts for admin
router.get('/stats', (req, res) => {
  try {
    const nowVirtual = getNow();
    const currentMonth = req.query.month || `${nowVirtual.getFullYear()}-${String(nowVirtual.getMonth() + 1).padStart(2, '0')}`;

    const total = db.prepare('SELECT COUNT(*) as count FROM inspections WHERE month = ?').get(currentMonth).count;
    const pending = db.prepare('SELECT COUNT(*) as count FROM inspections WHERE month = ? AND status = ?').get(currentMonth, 'pending').count;
    const done = db.prepare('SELECT COUNT(*) as count FROM inspections WHERE month = ? AND status = ?').get(currentMonth, 'done').count;
    const overdue = db.prepare('SELECT COUNT(*) as count FROM inspections WHERE month = ? AND status = ?').get(currentMonth, 'overdue').count;
    const leaksFound = db.prepare('SELECT COUNT(*) as count FROM inspections WHERE month = ? AND is_leak_found = 1').get(currentMonth).count;

    res.json({
      month: currentMonth,
      total,
      pending,
      done,
      overdue,
      leaksFound
    });
  } catch (err) {
    console.error('Error fetching inspection stats:', err);
    res.status(500).json({ error: 'Failed to fetch inspection stats.' });
  }
});

// POST /api/inspections/generate - Trigger check task creation (Admin only or on 1st)
router.post('/generate', (req, res) => {
  try {
    const result = ensureMonthlyInspections(getNow());
    res.json({
      message: `Generated monthly checks for ${result.month}!`,
      createdCount: result.createdCount
    });
  } catch (err) {
    console.error('Error generating inspections:', err);
    res.status(500).json({ error: 'Failed to generate inspections.' });
  }
});

// POST /api/inspections/:id/submit - Plumber submits checklist + optional photo
// If leak is found, auto-create a leak ticket!
router.post('/:id/submit', handlePhotoUpload('photo'), (req, res) => {
  try {
    const inspectionId = req.params.id;
    const inspection = db.prepare(`
      SELECT i.*, l.name AS location_name, l.block 
      FROM inspections i
      JOIN locations l ON i.location_id = l.id
      WHERE i.id = ?
    `).get(inspectionId);

    if (!inspection) {
      return res.status(404).json({ error: 'Inspection task not found.' });
    }

    if (req.user.role === 'plumber' && inspection.assigned_plumber_id !== req.user.id) {
      return res.status(403).json({ error: 'You are not assigned to this inspection.' });
    }

    const {
      checklist_data,
      is_leak_found,
      leak_severity,
      notes
    } = req.body;

    const leakFoundBool = is_leak_found === 'true' || is_leak_found === true || is_leak_found === '1' || is_leak_found === 1;
    const nowVirtual = getNow();
    const nowISO = nowVirtual.toISOString();
    const photoUrl = req.file ? `/uploads/${req.file.filename}` : null;

    let createdTicketId = null;
    let createdTicketNumber = null;

    // RULE: If a leak is found, auto-create a leak ticket!
    if (leakFoundBool) {
      const severity = ['drip', 'steady', 'burst'].includes(leak_severity) ? leak_severity : 'steady';
      createdTicketNumber = generateTicketNumber(nowVirtual);
      const deadlineAt = calculateDeadline(severity, nowVirtual);

      const ticketInsert = db.prepare(`
        INSERT INTO tickets (
          ticket_number,
          location_id,
          severity,
          status,
          reported_at,
          deadline_at,
          assigned_plumber_id,
          user_note,
          before_photo_url
        ) VALUES (?, ?, ?, 'assigned', ?, ?, ?, ?, ?)
      `).run(
        createdTicketNumber,
        inspection.location_id,
        severity,
        nowISO,
        deadlineAt,
        inspection.assigned_plumber_id || req.user.id,
        notes ? `Auto-created from monthly check: ${notes.trim()}` : 'Auto-created from monthly routine check',
        photoUrl
      );

      createdTicketId = ticketInsert.lastInsertRowid;

      // Notify Admins of the new leak detected
      const admins = db.prepare("SELECT id FROM users WHERE role = 'admin'").all();
      for (const adm of admins) {
        db.prepare(`
          INSERT INTO notifications (user_id, title, message, type, related_ticket_id, created_at)
          VALUES (?, ?, ?, ?, ?, ?)
        `).run(
          adm.id,
          `Leak Detected in Monthly Check: #${createdTicketNumber}`,
          `Plumber ${req.user.name} detected a ${severity.toUpperCase()} leak at ${inspection.location_name} during routine monthly check. Ticket auto-created.`,
          'leak_detected_inspection',
          createdTicketId,
          nowISO
        );
      }
    }

    // Update inspection
    db.prepare(`
      UPDATE inspections 
      SET status = 'done',
          completed_at = ?,
          is_leak_found = ?,
          checklist_data = ?,
          photo_url = COALESCE(?, photo_url),
          notes = ?,
          created_ticket_id = ?
      WHERE id = ?
    `).run(
      nowISO,
      leakFoundBool ? 1 : 0,
      typeof checklist_data === 'string' ? checklist_data : JSON.stringify(checklist_data || {}),
      photoUrl,
      notes ? notes.trim() : null,
      createdTicketId,
      inspectionId
    );

    res.json({
      message: leakFoundBool
        ? `Inspection submitted! Leak ticket #${createdTicketNumber} was automatically created and assigned.`
        : 'Monthly inspection completed successfully. No leaks found!',
      status: 'done',
      is_leak_found: leakFoundBool,
      createdTicketNumber
    });
  } catch (err) {
    console.error('Error submitting inspection:', err);
    res.status(500).json({ error: 'Failed to submit inspection.' });
  }
});

module.exports = router;


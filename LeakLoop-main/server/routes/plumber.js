const express = require('express');
const router = express.Router();
const db = require('../db/database');
const { handlePhotoUpload } = require('../middleware/upload');
const { authenticateToken, requireRole } = require('../middleware/auth');
const { getNow, getNowISO } = require('../utils/time');
const { calculateWaterWasted, isRepeatLeak } = require('../utils/ticketHelper');

// All plumber routes require authentication
router.use(authenticateToken);
router.use(requireRole('plumber', 'admin'));

// GET /api/plumber/tasks - Get assigned leaks sorted by deadline, overdue first
router.get('/tasks', (req, res) => {
  try {
    const plumberId = req.user.id;
    const nowVirtual = getNow();
    const nowISO = nowVirtual.toISOString();

    let query = `
      SELECT 
        t.*,
        l.name AS location_name,
        l.block,
        l.floor,
        l.type AS location_type,
        u.name AS plumber_name,
        u.phone AS plumber_phone
      FROM tickets t
      JOIN locations l ON t.location_id = l.id
      LEFT JOIN users u ON t.assigned_plumber_id = u.id
    `;
    const params = [];

    // If plumber, only show tickets assigned to them. If admin, show all.
    if (req.user.role === 'plumber') {
      query += ` WHERE t.assigned_plumber_id = ?`;
      params.push(plumberId);
    }

    // Sort by deadline ASC (earliest deadline first)
    query += ` ORDER BY t.deadline_at ASC`;

    const tasks = db.prepare(query).all(...params);

    const formattedTasks = tasks.map(task => {
      const isOverdue = 
        nowVirtual.getTime() > new Date(task.deadline_at).getTime() &&
        task.status !== 'fixed' &&
        task.status !== 'closed';

      const waterWasted = calculateWaterWasted(task, nowVirtual);
      const repeatInfo = isRepeatLeak(task.location_id, task.id, nowVirtual);

      return {
        ...task,
        is_overdue: isOverdue,
        water_wasted: waterWasted,
        is_repeat_leak: repeatInfo.isRepeat,
        past_ticket_count: repeatInfo.pastTicketCount
      };
    });

    res.json({ tasks: formattedTasks });
  } catch (err) {
    console.error('Error fetching plumber tasks:', err);
    res.status(500).json({ error: 'Failed to fetch tasks.' });
  }
});

// POST /api/plumber/tasks/:id/start-work
// Button 1: Start Work (sets status to 'in_progress', records timestamp)
router.post('/tasks/:id/start-work', (req, res) => {
  try {
    const ticketId = req.params.id;
    const ticket = db.prepare('SELECT * FROM tickets WHERE id = ?').get(ticketId);

    if (!ticket) {
      return res.status(404).json({ error: 'Ticket not found.' });
    }

    if (req.user.role === 'plumber' && ticket.assigned_plumber_id !== req.user.id) {
      return res.status(403).json({ error: 'You are not assigned to this ticket.' });
    }

    const now = getNowISO();

    db.prepare(`
      UPDATE tickets
      SET status = 'in_progress',
          work_started_at = COALESCE(work_started_at, ?)
      WHERE id = ?
    `).run(now, ticketId);

    res.json({
      message: 'Work started! Status is now In Progress.',
      status: 'in_progress',
      work_started_at: now
    });
  } catch (err) {
    console.error('Error starting work:', err);
    res.status(500).json({ error: 'Failed to start work.' });
  }
});

// POST /api/plumber/tasks/:id/upload-after-photo
// Button 2: Upload After-Photo (saves image proof)
router.post('/tasks/:id/upload-after-photo', handlePhotoUpload('photo'), (req, res) => {
  try {
    const ticketId = req.params.id;
    const ticket = db.prepare('SELECT * FROM tickets WHERE id = ?').get(ticketId);

    if (!ticket) {
      return res.status(404).json({ error: 'Ticket not found.' });
    }

    if (req.user.role === 'plumber' && ticket.assigned_plumber_id !== req.user.id) {
      return res.status(403).json({ error: 'You are not assigned to this ticket.' });
    }

    if (!req.file) {
      return res.status(400).json({ error: 'Please choose or take an after-repair photo.' });
    }

    const afterPhotoUrl = `/uploads/${req.file.filename}`;
    const plumberNote = req.body.plumber_note ? req.body.plumber_note.trim() : null;

    db.prepare(`
      UPDATE tickets
      SET after_photo_url = ?,
          plumber_note = COALESCE(?, plumber_note)
      WHERE id = ?
    `).run(afterPhotoUrl, plumberNote, ticketId);

    res.json({
      message: 'After-repair photo uploaded successfully!',
      after_photo_url: afterPhotoUrl
    });
  } catch (err) {
    console.error('Error uploading after photo:', err);
    res.status(500).json({ error: 'Failed to upload photo.' });
  }
});

// POST /api/plumber/tasks/:id/mark-fixed
// Button 3: Mark Fixed (Strict rule: NOT allowed without after-photo!)
router.post('/tasks/:id/mark-fixed', (req, res) => {
  try {
    const ticketId = req.params.id;
    const ticket = db.prepare(`
      SELECT t.*, l.name AS location_name, l.block 
      FROM tickets t
      JOIN locations l ON t.location_id = l.id
      WHERE t.id = ?
    `).get(ticketId);

    if (!ticket) {
      return res.status(404).json({ error: 'Ticket not found.' });
    }

    if (req.user.role === 'plumber' && ticket.assigned_plumber_id !== req.user.id) {
      return res.status(403).json({ error: 'You are not assigned to this ticket.' });
    }

    // STRICT RULE: Closing / marking fixed requires after-photo!
    if (!ticket.after_photo_url) {
      return res.status(400).json({
        error: 'Action not allowed: You must upload an after-repair photo proof before marking the leak as fixed.'
      });
    }

    const now = getNowISO();

    db.prepare(`
      UPDATE tickets
      SET status = 'fixed',
          marked_fixed_at = ?
      WHERE id = ?
    `).run(now, ticketId);

    // Notify admins
    const admins = db.prepare("SELECT id FROM users WHERE role = 'admin'").all();
    for (const adm of admins) {
      db.prepare(`
        INSERT INTO notifications (user_id, title, message, type, related_ticket_id, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(
        adm.id,
        'Leak Marked Fixed by Plumber',
        `Plumber ${req.user.name} marked leak at ${ticket.location_name} (#${ticket.ticket_number}) as FIXED. Awaiting user verification.`,
        'marked_fixed',
        ticketId,
        now
      );
    }

    res.json({
      message: 'Leak marked as fixed! Awaiting campus user verification to close.',
      status: 'fixed',
      marked_fixed_at: now
    });
  } catch (err) {
    console.error('Error marking fixed:', err);
    res.status(500).json({ error: 'Failed to mark ticket as fixed.' });
  }
});

module.exports = router;


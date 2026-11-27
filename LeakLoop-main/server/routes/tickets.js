const express = require('express');
const router = express.Router();
const path = require('path');
const db = require('../db/database');
const { handlePhotoUpload } = require('../middleware/upload');
const { getNow, getNowISO } = require('../utils/time');
const {
  calculateDeadline,
  calculateWaterWasted,
  isRepeatLeak,
  generateTicketNumber
} = require('../utils/ticketHelper');

// Helper to format ticket with full details
function formatTicketResponse(ticket, currentVirtualTime = getNow()) {
  const isOverdue = 
    currentVirtualTime.getTime() > new Date(ticket.deadline_at).getTime() &&
    ticket.status !== 'fixed' &&
    ticket.status !== 'closed';

  const waterWasted = calculateWaterWasted(ticket, currentVirtualTime);
  const repeatInfo = isRepeatLeak(ticket.location_id, ticket.id, currentVirtualTime);

  return {
    ...ticket,
    is_overdue: isOverdue,
    water_wasted: waterWasted,
    is_repeat_leak: repeatInfo.isRepeat,
    past_ticket_count: repeatInfo.pastTicketCount
  };
}

// GET /api/tickets/active-by-location/:locationId
// Check if an open leak ticket exists at this location (to prevent duplicates)
router.get('/active-by-location/:locationId', (req, res) => {
  const { locationId } = req.params;

  const activeTicket = db.prepare(`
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
    WHERE t.location_id = ?
      AND t.status IN ('reported', 'assigned', 'in_progress', 'fixed')
    ORDER BY t.id DESC
    LIMIT 1
  `).get(locationId);

  if (!activeTicket) {
    return res.json({ hasActiveTicket: false, activeTicket: null });
  }

  res.json({
    hasActiveTicket: true,
    activeTicket: formatTicketResponse(activeTicket)
  });
});

// POST /api/tickets - Create a new leak report (no login required)
router.post('/', handlePhotoUpload('photo'), (req, res) => {
  try {
    const { location_id, severity, user_note } = req.body;

    if (!location_id) {
      return res.status(400).json({ error: 'Please choose or scan a campus location.' });
    }

    const locIdNum = parseInt(location_id, 10);
    if (isNaN(locIdNum)) {
      return res.status(400).json({ error: 'Invalid campus location ID.' });
    }

    if (!['drip', 'steady', 'burst'].includes(severity)) {
      return res.status(400).json({ error: 'Please select a leak severity: Small drip, Steady leak, or Burst pipe.' });
    }

    // Verify location exists
    const location = db.prepare(`
      SELECT l.*, u.name AS plumber_name 
      FROM locations l 
      LEFT JOIN users u ON l.assigned_plumber_id = u.id
      WHERE l.id = ?
    `).get(locIdNum);

    if (!location) {
      return res.status(404).json({ error: 'Campus location not found.' });
    }

    // Check for existing open ticket (Duplicate Prevention)
    const existingTicket = db.prepare(`
      SELECT t.*, u.name AS plumber_name, u.phone AS plumber_phone
      FROM tickets t
      LEFT JOIN users u ON t.assigned_plumber_id = u.id
      WHERE t.location_id = ?
        AND t.status IN ('reported', 'assigned', 'in_progress', 'fixed')
      ORDER BY t.id DESC
      LIMIT 1
    `).get(locIdNum);

    const allowOverride = req.body.override_duplicate === 'true' || req.body.override_duplicate === true;

    if (existingTicket && !allowOverride) {
      return res.status(409).json({
        error: 'An active leak report already exists for this location.',
        existingTicket: formatTicketResponse(existingTicket)
      });
    }

    const nowVirtual = getNow();
    const reportedAt = nowVirtual.toISOString();
    const deadlineAt = calculateDeadline(severity, nowVirtual);
    const ticketNumber = generateTicketNumber(nowVirtual);
    const assignedPlumberId = location.assigned_plumber_id || null;

    // Status: assigned if plumber is assigned, else reported
    const initialStatus = assignedPlumberId ? 'assigned' : 'reported';

    const beforePhotoUrl = req.file ? `/uploads/${req.file.filename}` : null;

    // Insert Ticket
    const insertResult = db.prepare(`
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
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      ticketNumber,
      locIdNum,
      severity,
      initialStatus,
      reportedAt,
      deadlineAt,
      assignedPlumberId,
      user_note ? user_note.trim() : null,
      beforePhotoUrl
    );

    const ticketId = insertResult.lastInsertRowid;

    // Auto-notify plumber if assigned
    if (assignedPlumberId) {
      const severityLabels = {
        drip: 'Small Drip',
        steady: 'Steady Leak',
        burst: 'BURST PIPE (URGENT)'
      };

      db.prepare(`
        INSERT INTO notifications (user_id, title, message, type, related_ticket_id, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(
        assignedPlumberId,
        `New Leak Assigned: ${severityLabels[severity]}`,
        `Location: ${location.name} (${location.block}). Ticket #${ticketNumber}. Expected fix within deadline.`,
        'ticket_assigned',
        ticketId,
        reportedAt
      );
    }

    // Fetch created ticket
    const createdTicket = db.prepare(`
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
      WHERE t.id = ?
    `).get(ticketId);

    res.status(201).json({
      message: 'Leak reported successfully!',
      ticket: formatTicketResponse(createdTicket, nowVirtual)
    });
  } catch (err) {
    console.error('Error reporting leak:', err);
    res.status(500).json({ error: 'Failed to report leak. Please try again.' });
  }
});

// POST /api/tickets/:id/still-leaking
// User taps "Still leaking" on existing open ticket
router.post('/:id/still-leaking', (req, res) => {
  try {
    const ticket = db.prepare(`
      SELECT t.*, l.name AS location_name, l.block 
      FROM tickets t
      JOIN locations l ON t.location_id = l.id
      WHERE t.id = ?
    `).get(req.params.id);

    if (!ticket) {
      return res.status(404).json({ error: 'Ticket not found.' });
    }

    const now = getNowISO();

    // Notify assigned plumber
    if (ticket.assigned_plumber_id) {
      db.prepare(`
        INSERT INTO notifications (user_id, title, message, type, related_ticket_id, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(
        ticket.assigned_plumber_id,
        'Urgent: Campus user reported STILL LEAKING',
        `A user confirmed that the leak at ${ticket.location_name} (${ticket.block}, #${ticket.ticket_number}) is still actively leaking.`,
        'still_leaking',
        ticket.id,
        now
      );
    }

    // Notify all admins
    const admins = db.prepare("SELECT id FROM users WHERE role = 'admin'").all();
    for (const adm of admins) {
      db.prepare(`
        INSERT INTO notifications (user_id, title, message, type, related_ticket_id, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(
        adm.id,
        'User Alert: Leak Still Active',
        `User reported that ticket #${ticket.ticket_number} at ${ticket.location_name} is still leaking.`,
        'still_leaking',
        ticket.id,
        now
      );
    }

    res.json({
      message: 'Thank you! We have alerted the plumber and estate management that this leak is still active.'
    });
  } catch (err) {
    console.error('Error handling still-leaking:', err);
    res.status(500).json({ error: 'Failed to submit alert.' });
  }
});

// GET /api/tickets/track/:ticketNumber
// Public track status by ticket number
router.get('/track/:ticketNumber', (req, res) => {
  const cleanNumber = req.params.ticketNumber.trim().toUpperCase();

  const ticket = db.prepare(`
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
    WHERE UPPER(t.ticket_number) = ?
  `).get(cleanNumber);

  if (!ticket) {
    return res.status(404).json({ error: `No ticket found with number "${cleanNumber}". Please double-check your ticket code.` });
  }

  res.json({ ticket: formatTicketResponse(ticket) });
});

// POST /api/tickets/:id/verify-fix
// User verification: "Is it fixed? Yes / No"
router.post('/:id/verify-fix', (req, res) => {
  const { isFixed, feedbackNote } = req.body;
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

  const now = getNowISO();

  if (isFixed === true) {
    // Rule: Closing needs both the after-photo and the user's "Yes".
    if (!ticket.after_photo_url) {
      return res.status(400).json({
        error: 'Cannot close ticket yet: Plumber has not uploaded the after-repair photo.'
      });
    }

    // Mark Closed
    db.prepare(`
      UPDATE tickets 
      SET status = 'closed',
          closed_at = ?
      WHERE id = ?
    `).run(now, ticketId);

    // Notify Plumber
    if (ticket.assigned_plumber_id) {
      db.prepare(`
        INSERT INTO notifications (user_id, title, message, type, related_ticket_id, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(
        ticket.assigned_plumber_id,
        'Ticket Verified & Closed',
        `User confirmed the leak is fixed at ${ticket.location_name} (#${ticket.ticket_number}). Ticket closed!`,
        'ticket_closed',
        ticketId,
        now
      );
    }

    return res.json({
      message: 'Thank you! The fix has been verified and ticket closed.',
      status: 'closed',
      closed_at: now
    });
  } else {
    // User answered "No" -> Reopen and alert admin
    const newReopenCount = (ticket.reopen_count || 0) + 1;

    db.prepare(`
      UPDATE tickets 
      SET status = 'assigned',
          reopened_at = ?,
          reopen_count = ?,
          admin_alerted = 1
      WHERE id = ?
    `).run(now, newReopenCount, ticketId);

    // Alert all admins
    const admins = db.prepare("SELECT id FROM users WHERE role = 'admin'").all();
    for (const adm of admins) {
      db.prepare(`
        INSERT INTO notifications (user_id, title, message, type, related_ticket_id, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(
        adm.id,
        'URGENT: User Rejected Fix - Ticket Reopened',
        `User reported leak at ${ticket.location_name} (#${ticket.ticket_number}) is NOT fixed after plumber marked it done! Reopen count: ${newReopenCount}.`,
        'reopened_alert',
        ticketId,
        now
      );
    }

    // Alert plumber
    if (ticket.assigned_plumber_id) {
      db.prepare(`
        INSERT INTO notifications (user_id, title, message, type, related_ticket_id, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(
        ticket.assigned_plumber_id,
        'Ticket Reopened: Still Leaking',
        `User tested ${ticket.location_name} and marked it NOT fixed. Please return to investigate immediately.`,
        'ticket_reopened',
        ticketId,
        now
      );
    }

    return res.json({
      message: 'Ticket has been reopened. Campus management and the plumber have been alerted with high priority.',
      status: 'assigned',
      reopened_at: now,
      reopen_count: newReopenCount
    });
  }
});

module.exports = router;


const express = require('express');
const router = express.Router();
const db = require('../db/database');
const { authenticateToken, requireRole } = require('../middleware/auth');
const { getNow, getNowISO } = require('../utils/time');
const { calculateWaterWasted, isRepeatLeak } = require('../utils/ticketHelper');

// Admin only routes
router.use(authenticateToken);
router.use(requireRole('admin'));

// Helper to format ticket
function formatAdminTicket(ticket, nowVirtual = getNow()) {
  const isOverdue = 
    nowVirtual.getTime() > new Date(ticket.deadline_at).getTime() &&
    ticket.status !== 'fixed' &&
    ticket.status !== 'closed';

  const waterWasted = calculateWaterWasted(ticket, nowVirtual);
  const repeatInfo = isRepeatLeak(ticket.location_id, ticket.id, nowVirtual);

  return {
    ...ticket,
    is_overdue: isOverdue,
    water_wasted: waterWasted,
    is_repeat_leak: repeatInfo.isRepeat,
    past_ticket_count: repeatInfo.pastTicketCount
  };
}

// GET /api/admin/dashboard - High-level metrics
router.get('/dashboard', (req, res) => {
  try {
    const nowVirtual = getNow();
    const nowISO = nowVirtual.toISOString();
    const currentMonth = `${nowVirtual.getFullYear()}-${String(nowVirtual.getMonth() + 1).padStart(2, '0')}`;

    // 1. Open Leaks (reported, assigned, in_progress)
    const openLeaksCount = db.prepare(`
      SELECT COUNT(*) as count 
      FROM tickets 
      WHERE status IN ('reported', 'assigned', 'in_progress')
    `).get().count;

    // 2. Overdue Leaks (past deadline and not fixed/closed)
    const overdueCount = db.prepare(`
      SELECT COUNT(*) as count 
      FROM tickets 
      WHERE deadline_at < ? 
        AND status NOT IN ('fixed', 'closed')
    `).all(nowISO)[0].count;

    // 3. Fixed this month
    const fixedThisMonthCount = db.prepare(`
      SELECT COUNT(*) as count 
      FROM tickets 
      WHERE status IN ('fixed', 'closed')
        AND (marked_fixed_at LIKE ? OR closed_at LIKE ?)
    `).get(`${currentMonth}%`, `${currentMonth}%`).count;

    // 4. Average Fix Time in Hours
    const fixedTickets = db.prepare(`
      SELECT reported_at, marked_fixed_at, closed_at 
      FROM tickets 
      WHERE status IN ('fixed', 'closed') 
        AND (marked_fixed_at IS NOT NULL OR closed_at IS NOT NULL)
    `).all();

    let avgFixTimeHours = 0;
    if (fixedTickets.length > 0) {
      const totalHours = fixedTickets.reduce((acc, t) => {
        const start = new Date(t.reported_at).getTime();
        const end = new Date(t.marked_fixed_at || t.closed_at).getTime();
        const diffHours = Math.max(0, (end - start) / (1000 * 60 * 60));
        return acc + diffHours;
      }, 0);
      avgFixTimeHours = Math.round((totalHours / fixedTickets.length) * 10) / 10;
    }

    // 5. Total Estimated Water Wasted (approximate across all tickets)
    const allTickets = db.prepare('SELECT * FROM tickets').all();
    let totalWaterWastedLitres = 0;
    allTickets.forEach(ticket => {
      const waste = calculateWaterWasted(ticket, nowVirtual);
      totalWaterWastedLitres += waste.litres;
    });

    res.json({
      metrics: {
        openLeaks: openLeaksCount,
        overdueCount,
        fixedThisMonth: fixedThisMonthCount,
        averageFixTimeHours: fixedTickets.length > 0 ? avgFixTimeHours : null,
        totalWaterWastedLitres,
        waterWastedLabel: 'approximate',
        currentMonth
      }
    });
  } catch (err) {
    console.error('Error fetching admin dashboard metrics:', err);
    res.status(500).json({ error: 'Failed to fetch dashboard metrics.' });
  }
});

// GET /api/admin/tickets - Table of all leaks with filters
router.get('/tickets', (req, res) => {
  try {
    const { status, severity, block, plumberId, overdue, search } = req.query;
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
      WHERE 1=1
    `;
    const params = [];

    if (status && status !== 'all') {
      query += ' AND t.status = ?';
      params.push(status);
    }

    if (severity && severity !== 'all') {
      query += ' AND t.severity = ?';
      params.push(severity);
    }

    if (block && block !== 'all') {
      query += ' AND l.block = ?';
      params.push(block);
    }

    if (plumberId && plumberId !== 'all') {
      query += ' AND t.assigned_plumber_id = ?';
      params.push(plumberId);
    }

    if (overdue === 'true') {
      query += " AND t.deadline_at < ? AND t.status NOT IN ('fixed', 'closed')";
      params.push(nowISO);
    }

    if (search && search.trim()) {
      const term = `%${search.trim()}%`;
      query += ' AND (t.ticket_number LIKE ? OR l.name LIKE ? OR t.user_note LIKE ?)';
      params.push(term, term, term);
    }

    query += ' ORDER BY t.id DESC';

    const rawTickets = db.prepare(query).all(...params);
    const tickets = rawTickets.map(t => formatAdminTicket(t, nowVirtual));

    res.json({ tickets });
  } catch (err) {
    console.error('Error fetching admin tickets:', err);
    res.status(500).json({ error: 'Failed to fetch tickets.' });
  }
});

// POST /api/admin/tickets/:id/reassign - Reassign plumber on any ticket
router.post('/tickets/:id/reassign', (req, res) => {
  try {
    const { plumber_id } = req.body;
    const ticketId = req.params.id;

    if (!plumber_id) {
      return res.status(400).json({ error: 'Please choose a plumber to assign.' });
    }

    const plumber = db.prepare("SELECT id, name, phone FROM users WHERE id = ? AND role = 'plumber'").get(plumber_id);
    if (!plumber) {
      return res.status(404).json({ error: 'Plumber not found.' });
    }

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

    // If status was reported, update to assigned
    const newStatus = ticket.status === 'reported' ? 'assigned' : ticket.status;

    db.prepare(`
      UPDATE tickets
      SET assigned_plumber_id = ?,
          status = ?
      WHERE id = ?
    `).run(plumber.id, newStatus, ticketId);

    // Notify newly assigned plumber
    db.prepare(`
      INSERT INTO notifications (user_id, title, message, type, related_ticket_id, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      plumber.id,
      'Ticket Reassigned to You',
      `Admin Anita Sharma reassigned ticket #${ticket.ticket_number} at ${ticket.location_name} (${ticket.block}) to you.`,
      'ticket_reassigned',
      ticketId,
      now
    );

    res.json({
      message: `Ticket successfully reassigned to ${plumber.name}!`,
      assigned_plumber_id: plumber.id,
      plumber_name: plumber.name,
      status: newStatus
    });
  } catch (err) {
    console.error('Error reassigning plumber:', err);
    res.status(500).json({ error: 'Failed to reassign plumber.' });
  }
});

// GET /api/admin/reports/monthly - Monthly summary with block and severity breakdowns
router.get('/reports/monthly', (req, res) => {
  try {
    const nowVirtual = getNow();
    const currentMonth = req.query.month || `${nowVirtual.getFullYear()}-${String(nowVirtual.getMonth() + 1).padStart(2, '0')}`;

    // All tickets reported in this month
    const monthTickets = db.prepare(`
      SELECT 
        t.*,
        l.name AS location_name,
        l.block,
        l.floor,
        l.type AS location_type,
        u.name AS plumber_name
      FROM tickets t
      JOIN locations l ON t.location_id = l.id
      LEFT JOIN users u ON t.assigned_plumber_id = u.id
      WHERE t.reported_at LIKE ?
      ORDER BY t.id DESC
    `).all(`${currentMonth}%`);

    const totalReported = monthTickets.length;
    const totalFixed = monthTickets.filter(t => ['fixed', 'closed'].includes(t.status)).length;
    const totalOpen = monthTickets.filter(t => ['reported', 'assigned', 'in_progress'].includes(t.status)).length;
    
    let totalWaterWasted = 0;
    const severityBreakdown = { drip: 0, steady: 0, burst: 0 };
    const blockBreakdown = {};

    monthTickets.forEach(t => {
      const waste = calculateWaterWasted(t, nowVirtual);
      totalWaterWasted += waste.litres;

      if (severityBreakdown[t.severity] !== undefined) {
        severityBreakdown[t.severity]++;
      }

      if (!blockBreakdown[t.block]) {
        blockBreakdown[t.block] = { reported: 0, fixed: 0, waterWastedLitres: 0 };
      }
      blockBreakdown[t.block].reported++;
      if (['fixed', 'closed'].includes(t.status)) {
        blockBreakdown[t.block].fixed++;
      }
      blockBreakdown[t.block].waterWastedLitres += waste.litres;
    });

    res.json({
      month: currentMonth,
      summary: {
        totalReported,
        totalFixed,
        totalOpen,
        fixRatePercentage: totalReported > 0 ? Math.round((totalFixed / totalReported) * 100) : 0,
        totalWaterWastedLitres: totalWaterWasted,
        waterWastedLabel: 'approximate'
      },
      severityBreakdown,
      blockBreakdown,
      tickets: monthTickets.map(t => formatAdminTicket(t, nowVirtual))
    });
  } catch (err) {
    console.error('Error generating monthly report:', err);
    res.status(500).json({ error: 'Failed to generate monthly report.' });
  }
});

module.exports = router;


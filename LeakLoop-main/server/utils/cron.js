const cron = require('node-cron');
const db = require('../db/database');
const { getNow, getNowISO } = require('./time');
const { ensureMonthlyInspections, checkInspectionReminders } = require('./inspectionHelper');

function checkOverdueTickets() {
  try {
    const currentVirtualTime = getNowISO();

    // Find tickets past deadline, not fixed or closed, and not yet alerted
    const overdueTickets = db.prepare(`
      SELECT 
        t.id,
        t.ticket_number,
        t.severity,
        t.deadline_at,
        t.assigned_plumber_id,
        l.name AS location_name,
        l.block,
        u.name AS plumber_name
      FROM tickets t
      JOIN locations l ON t.location_id = l.id
      LEFT JOIN users u ON t.assigned_plumber_id = u.id
      WHERE t.status NOT IN ('fixed', 'closed')
        AND t.deadline_at < ?
        AND t.admin_alerted = 0
    `).all(currentVirtualTime);

    if (overdueTickets.length === 0) return;

    console.log(`[CRON] Found ${overdueTickets.length} overdue ticket(s). Alerting admins...`);

    const admins = db.prepare("SELECT id FROM users WHERE role = 'admin'").all();
    const markAlerted = db.prepare('UPDATE tickets SET admin_alerted = 1 WHERE id = ?');
    const insertNotif = db.prepare(`
      INSERT INTO notifications (user_id, title, message, type, related_ticket_id, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    for (const ticket of overdueTickets) {
      markAlerted.run(ticket.id);

      for (const admin of admins) {
        insertNotif.run(
          admin.id,
          `⚠️ OVERDUE LEAK: #${ticket.ticket_number}`,
          `The ${ticket.severity.toUpperCase()} leak at ${ticket.location_name} (${ticket.block}) assigned to ${ticket.plumber_name || 'unassigned'} has exceeded its fix deadline!`,
          'overdue_alert',
          ticket.id,
          currentVirtualTime
        );
      }
    }
  } catch (err) {
    console.error('[CRON Error] Failed checking overdue tickets:', err);
  }
}

function runWatchdog() {
  const now = getNow();
  checkOverdueTickets();
  ensureMonthlyInspections(now);
  checkInspectionReminders(now);
}

let cronTask = null;

function startCron() {
  if (cronTask) return;
  // Run once immediately on start
  runWatchdog();

  // Run every minute
  cronTask = cron.schedule('* * * * *', () => {
    runWatchdog();
  });
  console.log('✓ Overdue & monthly inspection watchdog active (runs every minute)');
}

function stopCron() {
  if (cronTask) {
    cronTask.stop();
    cronTask = null;
  }
}

module.exports = {
  checkOverdueTickets,
  runWatchdog,
  startCron,
  stopCron
};

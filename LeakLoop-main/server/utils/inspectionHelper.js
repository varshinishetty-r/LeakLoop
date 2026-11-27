const db = require('../db/database');
const { getNow, getNowISO } = require('./time');

/**
 * Ensure monthly inspection tasks are created for the active month for all campus locations.
 * Automatically runs on the 1st of the month (and on system startup / time changes).
 */
function ensureMonthlyInspections(virtualTime = getNow()) {
  const year = virtualTime.getFullYear();
  const month = String(virtualTime.getMonth() + 1).padStart(2, '0');
  const currentMonthStr = `${year}-${month}`;

  // Due date: 25th of the current month at 18:00
  const dueDate = new Date(year, virtualTime.getMonth(), 25, 18, 0, 0).toISOString();
  const nowISO = virtualTime.toISOString();

  const locations = db.prepare('SELECT id, name, block, assigned_plumber_id FROM locations').all();

  const findInspection = db.prepare(`
    SELECT id FROM inspections WHERE location_id = ? AND month = ?
  `);

  const insertInspection = db.prepare(`
    INSERT INTO inspections (
      location_id,
      month,
      due_date,
      assigned_plumber_id,
      status,
      created_at
    ) VALUES (?, ?, ?, ?, 'pending', ?)
  `);

  let createdCount = 0;
  for (const loc of locations) {
    const existing = findInspection.get(loc.id, currentMonthStr);
    if (!existing) {
      insertInspection.run(
        loc.id,
        currentMonthStr,
        dueDate,
        loc.assigned_plumber_id || null,
        nowISO
      );
      createdCount++;
    }
  }

  // Update any pending inspections whose due date has passed to 'overdue'
  db.prepare(`
    UPDATE inspections 
    SET status = 'overdue' 
    WHERE status = 'pending' AND due_date < ?
  `).run(nowISO);

  if (createdCount > 0) {
    console.log(`✓ Auto-created ${createdCount} monthly inspection tasks for ${currentMonthStr}`);
  }

  return { month: currentMonthStr, createdCount };
}

/**
 * Check inspection reminders (3 days before due date and on due date)
 */
function checkInspectionReminders(virtualTime = getNow()) {
  const nowISO = virtualTime.toISOString();
  const nowMs = virtualTime.getTime();

  const pendingInspections = db.prepare(`
    SELECT 
      i.*,
      l.name AS location_name,
      l.block
    FROM inspections i
    JOIN locations l ON i.location_id = l.id
    WHERE i.status IN ('pending', 'overdue')
  `).all();

  const insertNotif = db.prepare(`
    INSERT INTO notifications (user_id, title, message, type, related_ticket_id, created_at)
    VALUES (?, ?, ?, ?, NULL, ?)
  `);

  const existingNotifs = db.prepare(`
    SELECT message FROM notifications WHERE type = ? AND created_at LIKE ?
  `);

  for (const insp of pendingInspections) {
    if (!insp.assigned_plumber_id) continue;

    const dueMs = new Date(insp.due_date).getTime();
    const diffHours = (dueMs - nowMs) / (1000 * 60 * 60);

    // 1. Reminders 3 days before (between 48h and 72h before due)
    if (diffHours > 0 && diffHours <= 72 && diffHours > 48) {
      const alreadySent = db.prepare(`
        SELECT id FROM notifications 
        WHERE user_id = ? AND type = 'inspection_reminder_3d' AND message LIKE ?
      `).get(insp.assigned_plumber_id, `%${insp.location_name}%`);

      if (!alreadySent) {
        insertNotif.run(
          insp.assigned_plumber_id,
          'Inspection Reminder: Due in 3 days',
          `Your monthly water maintenance check for ${insp.location_name} (${insp.block}) is due in 3 days.`,
          'inspection_reminder_3d',
          nowISO
        );
      }
    }

    // 2. Reminder on due date (within 24 hours of due or due today)
    if (diffHours >= 0 && diffHours <= 24) {
      const alreadySent = db.prepare(`
        SELECT id FROM notifications 
        WHERE user_id = ? AND type = 'inspection_reminder_due' AND message LIKE ?
      `).get(insp.assigned_plumber_id, `%${insp.location_name}%`);

      if (!alreadySent) {
        insertNotif.run(
          insp.assigned_plumber_id,
          '⚠️ Inspection DUE TODAY',
          `Monthly check for ${insp.location_name} (${insp.block}) is due TODAY by 6:00 PM. Please complete checklist.`,
          'inspection_reminder_due',
          nowISO
        );
      }
    }

    // 3. Mark Overdue if past due date
    if (diffHours < 0 && insp.status === 'pending') {
      db.prepare("UPDATE inspections SET status = 'overdue' WHERE id = ?").run(insp.id);

      // Alert plumber
      insertNotif.run(
        insp.assigned_plumber_id,
        'OVERDUE: Monthly Inspection',
        `Monthly check for ${insp.location_name} is now OVERDUE. Please complete immediately.`,
        'inspection_overdue',
        nowISO
      );
    }
  }
}

module.exports = {
  ensureMonthlyInspections,
  checkInspectionReminders
};


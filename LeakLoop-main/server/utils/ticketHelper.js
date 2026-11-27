const db = require('../db/database');
const { getNow, getNowISO } = require('./time');

function getSettingValue(key, defaultValue) {
  try {
    const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
    return row ? parseFloat(row.value) : defaultValue;
  } catch (err) {
    return defaultValue;
  }
}

/**
 * Calculate expected deadline based on severity
 */
function calculateDeadline(severity, startDate = getNow()) {
  const burstHours = getSettingValue('deadline_burst_hours', 2);
  const steadyHours = getSettingValue('deadline_steady_hours', 24);
  const dripHours = getSettingValue('deadline_drip_hours', 72);

  let hoursToAdd = steadyHours;
  if (severity === 'burst') hoursToAdd = burstHours;
  else if (severity === 'drip') hoursToAdd = dripHours;

  const deadline = new Date(startDate.getTime() + hoursToAdd * 60 * 60 * 1000);
  return deadline.toISOString();
}

/**
 * Calculate approximate water wasted in Litres
 * Water wasted = hours open x rate (drip 5, steady 60, burst 500 L/hr), labelled "approximate".
 */
function calculateWaterWasted(ticket, currentVirtualTime = getNow()) {
  const dripRate = getSettingValue('rate_drip_lph', 5);
  const steadyRate = getSettingValue('rate_steady_lph', 60);
  const burstRate = getSettingValue('rate_burst_lph', 500);

  let rate = steadyRate;
  if (ticket.severity === 'burst') rate = burstRate;
  else if (ticket.severity === 'drip') rate = dripRate;

  const startTime = new Date(ticket.reported_at).getTime();
  
  // Stop water loss clock when ticket is marked fixed or closed
  let endTime = currentVirtualTime.getTime();
  if (ticket.marked_fixed_at) {
    endTime = new Date(ticket.marked_fixed_at).getTime();
  } else if (ticket.closed_at) {
    endTime = new Date(ticket.closed_at).getTime();
  }

  const durationMs = Math.max(0, endTime - startTime);
  const hoursOpen = durationMs / (1000 * 60 * 60);
  const litresWasted = Math.round(hoursOpen * rate);

  return {
    litres: litresWasted,
    hoursOpen: Math.round(hoursOpen * 10) / 10,
    rateLph: rate,
    label: 'approximate'
  };
}

/**
 * Check if location has 3+ past tickets in the last 60 days
 * (counting past tickets only)
 */
function isRepeatLeak(locationId, excludeTicketId = null, currentVirtualTime = getNow()) {
  const sixtyDaysAgo = new Date(currentVirtualTime.getTime() - 60 * 24 * 60 * 60 * 1000).toISOString();

  let query = `
    SELECT COUNT(*) as count 
    FROM tickets 
    WHERE location_id = ? 
      AND reported_at >= ?
  `;
  const params = [locationId, sixtyDaysAgo];

  if (excludeTicketId) {
    query += ' AND id != ?';
    params.push(excludeTicketId);
  }

  const result = db.prepare(query).get(...params);
  const count = result ? result.count : 0;
  return {
    isRepeat: count >= 3,
    pastTicketCount: count
  };
}

/**
 * Generate sequential ticket number: LL-YYYYMM-XXXX
 */
function generateTicketNumber(virtualTime = getNow()) {
  const year = virtualTime.getFullYear();
  const month = String(virtualTime.getMonth() + 1).padStart(2, '0');
  const prefix = `LL-${year}${month}-`;

  const lastTicket = db.prepare(`
    SELECT ticket_number 
    FROM tickets 
    WHERE ticket_number LIKE ? 
    ORDER BY id DESC 
    LIMIT 1
  `).get(`${prefix}%`);

  let nextSeq = 1;
  if (lastTicket && lastTicket.ticket_number) {
    const parts = lastTicket.ticket_number.split('-');
    if (parts.length === 3) {
      const lastSeq = parseInt(parts[2], 10);
      if (!isNaN(lastSeq)) nextSeq = lastSeq + 1;
    }
  }

  return `${prefix}${String(nextSeq).padStart(4, '0')}`;
}

module.exports = {
  calculateDeadline,
  calculateWaterWasted,
  isRepeatLeak,
  generateTicketNumber
};


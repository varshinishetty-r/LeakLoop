const db = require('../db/database');

let cachedOffset = null;

function loadOffset() {
  try {
    const row = db.prepare('SELECT value FROM settings WHERE key = ?').get('time_offset_ms');
    cachedOffset = row ? parseInt(row.value, 10) : 0;
    if (isNaN(cachedOffset)) cachedOffset = 0;
  } catch (err) {
    cachedOffset = 0;
  }
  return cachedOffset;
}

function getOffsetMs() {
  if (cachedOffset === null) {
    loadOffset();
  }
  return cachedOffset;
}

function setOffsetMs(ms) {
  cachedOffset = ms;
  db.prepare(`
    INSERT INTO settings (key, value) VALUES ('time_offset_ms', ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value
  `).run(ms.toString());
  return cachedOffset;
}

function addOffsetMs(deltaMs) {
  const current = getOffsetMs();
  return setOffsetMs(current + deltaMs);
}

function getNow() {
  const offset = getOffsetMs();
  return new Date(Date.now() + offset);
}

function getNowISO() {
  return getNow().toISOString();
}

function resetOffset() {
  return setOffsetMs(0);
}

module.exports = {
  getNow,
  getNowISO,
  getOffsetMs,
  setOffsetMs,
  addOffsetMs,
  resetOffset,
  loadOffset
};


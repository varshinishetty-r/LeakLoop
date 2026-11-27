const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const dbPath = path.join(__dirname, 'leakloop.db');
const dbDir = path.dirname(dbPath);
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

const db = new Database(dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// Initialize schema
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('admin', 'plumber')),
    phone TEXT,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS locations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    block TEXT NOT NULL,
    floor TEXT NOT NULL,
    type TEXT NOT NULL,
    assigned_plumber_id INTEGER,
    created_at TEXT NOT NULL,
    FOREIGN KEY(assigned_plumber_id) REFERENCES users(id) ON DELETE SET NULL
  );

  CREATE TABLE IF NOT EXISTS tickets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ticket_number TEXT UNIQUE NOT NULL,
    location_id INTEGER NOT NULL,
    severity TEXT NOT NULL CHECK(severity IN ('drip', 'steady', 'burst')),
    status TEXT NOT NULL CHECK(status IN ('reported', 'assigned', 'in_progress', 'fixed', 'closed')),
    reported_at TEXT NOT NULL,
    deadline_at TEXT NOT NULL,
    assigned_plumber_id INTEGER,
    work_started_at TEXT,
    marked_fixed_at TEXT,
    closed_at TEXT,
    reopened_at TEXT,
    reopen_count INTEGER DEFAULT 0,
    user_note TEXT,
    before_photo_url TEXT,
    after_photo_url TEXT,
    plumber_note TEXT,
    admin_alerted INTEGER DEFAULT 0,
    FOREIGN KEY(location_id) REFERENCES locations(id) ON DELETE CASCADE,
    FOREIGN KEY(assigned_plumber_id) REFERENCES users(id) ON DELETE SET NULL
  );

  CREATE TABLE IF NOT EXISTS inspections (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    location_id INTEGER NOT NULL,
    month TEXT NOT NULL,
    due_date TEXT NOT NULL,
    assigned_plumber_id INTEGER,
    status TEXT NOT NULL CHECK(status IN ('pending', 'done', 'overdue')),
    completed_at TEXT,
    is_leak_found INTEGER DEFAULT 0,
    checklist_data TEXT,
    photo_url TEXT,
    notes TEXT,
    created_ticket_id INTEGER,
    created_at TEXT NOT NULL,
    FOREIGN KEY(location_id) REFERENCES locations(id) ON DELETE CASCADE,
    FOREIGN KEY(assigned_plumber_id) REFERENCES users(id) ON DELETE SET NULL,
    FOREIGN KEY(created_ticket_id) REFERENCES tickets(id) ON DELETE SET NULL
  );

  CREATE TABLE IF NOT EXISTS notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    type TEXT NOT NULL,
    related_ticket_id INTEGER,
    is_read INTEGER DEFAULT 0,
    created_at TEXT NOT NULL,
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY(related_ticket_id) REFERENCES tickets(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
`);

module.exports = db;


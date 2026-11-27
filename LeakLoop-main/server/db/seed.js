const bcrypt = require('bcryptjs');
const db = require('./database');
const { getNowISO } = require('../utils/time');

async function seed() {
  console.log('--- Seeding LeakLoop Database ---');

  // Clear existing data cleanly
  db.prepare('DELETE FROM notifications').run();
  db.prepare('DELETE FROM inspections').run();
  db.prepare('DELETE FROM tickets').run();
  db.prepare('DELETE FROM locations').run();
  db.prepare('DELETE FROM users').run();
  db.prepare('DELETE FROM settings').run();

  const now = getNowISO();

  // 1. Create 1 Admin and 2 Plumbers
  const adminPasswordHash = bcrypt.hashSync('admin123', 10);
  const plumberPasswordHash = bcrypt.hashSync('plumber123', 10);

  const insertUser = db.prepare(`
    INSERT INTO users (name, email, password_hash, role, phone, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const adminResult = insertUser.run(
    'Anita Sharma (Campus Admin)',
    'admin@leakloop.campus',
    adminPasswordHash,
    'admin',
    '+91 98765 43200',
    now
  );
  const adminId = adminResult.lastInsertRowid;

  const plumber1Result = insertUser.run(
    'Ramesh Kumar (Plumber)',
    'plumber1@leakloop.campus',
    plumberPasswordHash,
    'plumber',
    '+91 98765 43210',
    now
  );
  const plumber1Id = plumber1Result.lastInsertRowid;

  const plumber2Result = insertUser.run(
    'Suresh Patel (Plumber)',
    'plumber2@leakloop.campus',
    plumberPasswordHash,
    'plumber',
    '+91 98765 43211',
    now
  );
  const plumber2Id = plumber2Result.lastInsertRowid;

  console.log(`✓ Created 1 Admin (ID: ${adminId}) and 2 Plumbers (IDs: ${plumber1Id}, ${plumber2Id})`);

  // 2. Create 12 Locations across 4 Blocks
  const locationsData = [
    // Block 1: Engineering Block
    {
      name: "Ground Floor Men's Washroom",
      block: 'Engineering Block',
      floor: 'Ground Floor',
      type: 'Washroom',
      plumberId: plumber1Id
    },
    {
      name: "1st Floor Women's Washroom",
      block: 'Engineering Block',
      floor: '1st Floor',
      type: 'Washroom',
      plumberId: plumber1Id
    },
    {
      name: '2nd Floor Drinking Water Station',
      block: 'Engineering Block',
      floor: '2nd Floor',
      type: 'Drinking Tap',
      plumberId: plumber1Id
    },

    // Block 2: Science Block
    {
      name: 'Chemistry Lab Washbasin Area',
      block: 'Science Block',
      floor: 'Ground Floor',
      type: 'Washroom',
      plumberId: plumber1Id
    },
    {
      name: 'Main Foyer Drinking Water Cooler',
      block: 'Science Block',
      floor: 'Ground Floor',
      type: 'Drinking Tap',
      plumberId: plumber1Id
    },
    {
      name: 'Science Block Rooftop Overhead Tank',
      block: 'Science Block',
      floor: 'Rooftop',
      type: 'Overhead Tank',
      plumberId: plumber2Id
    },

    // Block 3: Hostel Block A
    {
      name: 'Ground Floor Common Washroom',
      block: 'Hostel Block A',
      floor: 'Ground Floor',
      type: 'Washroom',
      plumberId: plumber2Id
    },
    {
      name: '1st Floor Corridor Tap Station',
      block: 'Hostel Block A',
      floor: '1st Floor',
      type: 'Drinking Tap',
      plumberId: plumber2Id
    },
    {
      name: 'Hostel Block A Rooftop Overhead Tank',
      block: 'Hostel Block A',
      floor: 'Rooftop',
      type: 'Overhead Tank',
      plumberId: plumber2Id
    },

    // Block 4: Admin & Utility Block
    {
      name: 'Central Campus Pump Room',
      block: 'Admin & Utility Block',
      floor: 'Basement',
      type: 'Pump Room',
      plumberId: plumber2Id
    },
    {
      name: 'Faculty Pantry Taps',
      block: 'Admin & Utility Block',
      floor: '1st Floor',
      type: 'Drinking Tap',
      plumberId: plumber1Id
    },
    {
      name: 'Visitor Restroom Ground Floor',
      block: 'Admin & Utility Block',
      floor: 'Ground Floor',
      type: 'Washroom',
      plumberId: plumber2Id
    }
  ];

  const insertLocation = db.prepare(`
    INSERT INTO locations (name, block, floor, type, assigned_plumber_id, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  locationsData.forEach(loc => {
    insertLocation.run(loc.name, loc.block, loc.floor, loc.type, loc.plumberId, now);
  });

  console.log(`✓ Created ${locationsData.length} locations across 4 blocks`);

  // 3. Default System Settings
  const insertSetting = db.prepare(`
    INSERT INTO settings (key, value) VALUES (?, ?)
  `);

  insertSetting.run('time_offset_ms', '0');
  insertSetting.run('deadline_burst_hours', '2');
  insertSetting.run('deadline_steady_hours', '24');
  insertSetting.run('deadline_drip_hours', '72');
  insertSetting.run('rate_drip_lph', '5');
  insertSetting.run('rate_steady_lph', '60');
  insertSetting.run('rate_burst_lph', '500');

  console.log('✓ Initialized default settings & time offset');

  // Verify zero tickets / reports / inspections
  const ticketCount = db.prepare('SELECT COUNT(*) as count FROM tickets').get().count;
  const inspectionCount = db.prepare('SELECT COUNT(*) as count FROM inspections').get().count;
  const notificationCount = db.prepare('SELECT COUNT(*) as count FROM notifications').get().count;

  console.log(`✓ Zero verification -> Tickets: ${ticketCount}, Inspections: ${inspectionCount}, Notifications: ${notificationCount}`);
  console.log('--- Seeding Complete Successfully! ---');
}

if (require.main === module) {
  seed();
}

module.exports = seed;


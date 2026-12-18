/**
 * ไฟล์: db.js
 * หน้าที่: จัดการฐานข้อมูล SQLite สำหรับระบบลงทะเบียนการเข้าอบรมและประชุม
 * โดยใช้ไลบรารีมาตรฐาน node:sqlite ของ Node.js
 */

const { DatabaseSync } = require('node:sqlite');
const path = require('node:path');
const fs = require('node:fs');

// กำหนดตำแหน่งไฟล์ฐานข้อมูล
const dbPath = path.join(__dirname, 'data', 'database.sqlite');

// ตรวจสอบและสร้างโฟลเดอร์ data หากยังไม่มี
const dataDir = path.dirname(dbPath);
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

// เปิดการเชื่อมต่อฐานข้อมูล
const db = new DatabaseSync(dbPath);

// สร้างตารางข้อมูลเริ่มต้น
function initDatabase() {
  // 1. ตารางกิจกรรม/การอบรม/การประชุม (events)
  db.exec(`
    CREATE TABLE IF NOT EXISTS events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT UNIQUE NOT NULL,
      title TEXT NOT NULL,
      description TEXT,
      event_type TEXT DEFAULT 'training',
      start_date TEXT,
      start_time TEXT,
      end_date TEXT,
      end_time TEXT,
      location TEXT,
      max_seats INTEGER DEFAULT 0,
      is_active INTEGER DEFAULT 1,
      banner_color TEXT DEFAULT 'indigo',
      fields_config TEXT NOT NULL,
      created_by TEXT DEFAULT 'admin',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // ตรวจสอบคอลัมน์ created_by ใน events สำหรับฐานข้อมูลเดิม
  try {
    db.exec(`ALTER TABLE events ADD COLUMN created_by TEXT DEFAULT 'admin'`);
  } catch (e) {
    // Column already exists
  }

  // ตรวจสอบคอลัมน์ banner_image ใน events
  try {
    db.exec(`ALTER TABLE events ADD COLUMN banner_image TEXT`);
  } catch (e) {
    // Column already exists
  }

  // ตรวจสอบคอลัมน์ระบบเกียรติบัตรออนไลน์ใน events
  try {
    db.exec(`ALTER TABLE events ADD COLUMN cert_enabled INTEGER DEFAULT 0`);
  } catch (e) {
    // Column already exists
  }
  try {
    db.exec(`ALTER TABLE events ADD COLUMN cert_config TEXT`);
  } catch (e) {
    // Column already exists
  }

  // 5. ตารางลายเซ็นผู้ลงนามเกียรติบัตร (signatories)
  db.exec(`
    CREATE TABLE IF NOT EXISTS signatories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      position TEXT NOT NULL,
      signature_image TEXT,
      is_active INTEGER DEFAULT 1,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // 2. ตารางผู้ลงทะเบียน (registrations)
  db.exec(`
    CREATE TABLE IF NOT EXISTS registrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_id INTEGER NOT NULL,
      registration_code TEXT UNIQUE NOT NULL,
      full_name TEXT NOT NULL,
      email TEXT,
      phone TEXT,
      department TEXT,
      position TEXT,
      form_data TEXT,
      checked_in INTEGER DEFAULT 0,
      checked_in_at TEXT,
      notes TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (event_id) REFERENCES events (id) ON DELETE CASCADE
    );
  `);

  // 3. ตารางผู้ใช้งานและสิทธิ์ (users)
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      name TEXT NOT NULL,
      role TEXT DEFAULT 'staff',
      is_active INTEGER DEFAULT 1,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // 4. ตารางเซสชันของผู้ใช้งาน (sessions)
  db.exec(`
    CREATE TABLE IF NOT EXISTS admin_sessions (
      token TEXT PRIMARY KEY,
      user_id INTEGER,
      username TEXT,
      role TEXT,
      name TEXT,
      created_at INTEGER NOT NULL
    );
  `);

  // อัปเดตคอลัมน์ใน admin_sessions สำหรับฐานข้อมูลเดิม
  try { db.exec(`ALTER TABLE admin_sessions ADD COLUMN user_id INTEGER`); } catch(e) {}
  try { db.exec(`ALTER TABLE admin_sessions ADD COLUMN username TEXT`); } catch(e) {}
  try { db.exec(`ALTER TABLE admin_sessions ADD COLUMN role TEXT`); } catch(e) {}
  try { db.exec(`ALTER TABLE admin_sessions ADD COLUMN name TEXT`); } catch(e) {}

  // เพิ่มบัญชีผู้ดูแลระบบเริ่มต้นหากยังไม่มีผู้ใช้งาน
  const userCount = db.prepare('SELECT COUNT(*) as count FROM users').get();
  if (userCount.count === 0) {
    db.prepare(`
      INSERT INTO users (username, password, name, role, is_active)
      VALUES (?, ?, ?, ?, ?)
    `).run('admin', 'toon3954', 'ผู้ดูแลระบบ (Admin)', 'admin', 1);
  }

  // ตรวจสอบว่ามีข้อมูลกิจกรรมเริ่มต้นหรือยัง หากยังไม่มีให้สร้างข้อมูลตัวอย่าง
  const countStmt = db.prepare('SELECT COUNT(*) as count FROM events');
  const countResult = countStmt.get();

  if (countResult.count === 0) {
    createInitialSampleData();
  }
}

// สร้างข้อมูลกิจกรรมตัวอย่างสำหรับการเริ่มต้นใช้งาน
function createInitialSampleData() {
  // โครงสร้างฟิลด์มาตรฐานตัวอย่าง
  const sampleFields1 = JSON.stringify([
    {
      id: "f_title",
      label: "คำนำหน้าชื่อ",
      name: "prefix",
      type: "select",
      required: true,
      options: ["นาย", "นาง", "นางสาว", "ดร.", "อื่นๆ"],
      placeholder: "เลือกคำนำหน้า"
    },
    {
      id: "f_name",
      label: "ชื่อ - นามสกุล",
      name: "full_name",
      type: "text",
      required: true,
      placeholder: "เช่น สมชาย ใจดี"
    },
    {
      id: "f_email",
      label: "อีเมล",
      name: "email",
      type: "email",
      required: true,
      placeholder: "example@mail.com"
    },
    {
      id: "f_phone",
      label: "เบอร์โทรศัพท์",
      name: "phone",
      type: "tel",
      required: true,
      placeholder: "08X-XXX-XXXX"
    },
    {
      id: "f_dept",
      label: "หน่วยงาน / คณะ / ฝ่าย",
      name: "department",
      type: "select",
      required: true,
      options: [
        "ฝ่ายเทคโนโลยีสารสนเทศ",
        "ฝ่ายทรัพยากรบุคคล",
        "ฝ่ายการเงินและบัญชี",
        "ฝ่ายบริหารทั่วไป",
        "ฝ่ายวางแผนและยุทธศาสตร์",
        "บุคคลภายนอก"
      ]
    },
    {
      id: "f_pos",
      label: "ตำแหน่ง",
      name: "position",
      type: "text",
      required: false,
      placeholder: "เช่น นักวิชาการคอมพิวเตอร์"
    },
    {
      id: "f_food",
      label: "ประเภทอาหารที่ต้องการ",
      name: "food_pref",
      type: "radio",
      required: true,
      options: ["ทั่วไป", "มังสวิรัติ", "อิสลาม / ฮาลาล", "เจ"]
    },
    {
      id: "f_allergy",
      label: "อาหารที่แพ้ หรือข้อจำกัดเพิ่มเติม",
      name: "allergy",
      type: "text",
      required: false,
      placeholder: "เช่น แพ้อาหารทะเล, นมวัว (หากไม่มีให้เว้นว่าง)"
    }
  ]);

  // ตัวอย่างกิจกรรมที่ 1: การอบรม
  const insertEvent1 = db.prepare(`
    INSERT INTO events (
      slug, title, description, event_type, start_date, start_time,
      end_date, end_time, location, max_seats, is_active, banner_color, fields_config
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const event1Result = insertEvent1.run(
    'ai-workshop-2026',
    'โครงการฝึกอบรมเชิงปฏิบัติการ: การประยุกต์ใช้ Generative AI ในการเพิ่มประสิทธิภาพการทำงาน',
    'เรียนรู้เครื่องมือ AI ล่าสุด เทคนิค Prompt Engineering และการสร้าง Automations สำหรับงานเอกสารและวิเคราะห์ข้อมูล พร้อมเวิร์กช็อปลงมือปฏิบัติจริงตลอดทั้งวัน',
    'training',
    '2026-12-05',
    '09:00',
    '2026-12-05',
    '16:30',
    'ห้องอบรมคอมพิวเตอร์ 401 ชั้น 4 อาคารนวัตกรรมสารสนเทศ หรือผ่านระบบ Zoom Meeting',
    60,
    1,
    'indigo',
    sampleFields1
  );

  const event1Id = event1Result.lastInsertRowid;

  // เพิ่มข้อมูลผู้ลงทะเบียนตัวอย่างสำหรับกิจกรรมที่ 1
  const insertReg = db.prepare(`
    INSERT INTO registrations (
      event_id, registration_code, full_name, email, phone, department, position,
      form_data, checked_in, checked_in_at, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const sampleRegistrants = [
    {
      code: 'REG-2601-001',
      name: 'นายกิตติศักดิ์ พรหมมินทร์',
      email: 'kittisak@example.com',
      phone: '081-234-5678',
      dept: 'ฝ่ายเทคโนโลยีสารสนเทศ',
      pos: 'นักวิชาการคอมพิวเตอร์ปฏิบัติการ',
      checked: 1,
      checkedAt: '2026-11-20 08:45:00',
      createdAt: '2026-11-15 10:15:00',
      food: 'ทั่วไป',
      allergy: '-'
    },
    {
      code: 'REG-2601-002',
      name: 'นางสาวพิมพ์นภัส วงศ์สุวรรณ',
      email: 'pimnaphat@example.com',
      phone: '089-876-5432',
      dept: 'ฝ่ายทรัพยากรบุคคล',
      pos: 'เจ้าหน้าที่บริหารงานทั่วไป',
      checked: 1,
      checkedAt: '2026-11-20 08:52:00',
      createdAt: '2026-11-16 11:30:00',
      food: 'มังสวิรัติ',
      allergy: '-'
    },
    {
      code: 'REG-2601-003',
      name: 'นายธนกร รัตนโกสินทร์',
      email: 'thanakorn@example.com',
      phone: '086-555-1234',
      dept: 'ฝ่ายการเงินและบัญชี',
      pos: 'นักวิชาการเงินและบัญชี',
      checked: 0,
      checkedAt: null,
      createdAt: '2026-11-17 09:20:00',
      food: 'ทั่วไป',
      allergy: 'แพ้อาหารทะเล'
    },
    {
      code: 'REG-2601-004',
      name: 'ดร.วรรณภา ศรีสวัสดิ์',
      email: 'wannapa@example.com',
      phone: '082-333-7890',
      dept: 'ฝ่ายวางแผนและยุทธศาสตร์',
      pos: 'หัวหน้ากลุ่มงานยุทธศาสตร์',
      checked: 1,
      checkedAt: '2026-11-20 08:30:00',
      createdAt: '2026-11-17 14:05:00',
      food: 'อิสลาม / ฮาลาล',
      allergy: '-'
    },
    {
      code: 'REG-2601-005',
      name: 'นายอัครเดช รุ่งเรืองกิจ',
      email: 'akkaradech@example.com',
      phone: '084-111-2233',
      dept: 'ฝ่ายบริหารทั่วไป',
      pos: 'นิติกร',
      checked: 0,
      checkedAt: null,
      createdAt: '2026-11-18 16:40:00',
      food: 'ทั่วไป',
      allergy: '-'
    }
  ];

  sampleRegistrants.forEach((reg) => {
    const formData = JSON.stringify({
      prefix: reg.name.split(' ')[0],
      full_name: reg.name,
      email: reg.email,
      phone: reg.phone,
      department: reg.dept,
      position: reg.pos,
      food_pref: reg.food,
      allergy: reg.allergy
    });

    insertReg.run(
      event1Id,
      reg.code,
      reg.name,
      reg.email,
      reg.phone,
      reg.dept,
      reg.pos,
      formData,
      reg.checked,
      reg.checkedAt,
      reg.createdAt
    );
  });

  // ตัวอย่างกิจกรรมที่ 2: การประชุม
  const sampleFields2 = JSON.stringify([
    {
      id: "f_title",
      label: "คำนำหน้า",
      name: "prefix",
      type: "select",
      required: true,
      options: ["นาย", "นาง", "นางสาว"],
      placeholder: "เลือกคำนำหน้า"
    },
    {
      id: "f_name",
      label: "ชื่อ - นามสกุล",
      name: "full_name",
      type: "text",
      required: true,
      placeholder: "ชื่อ-นามสกุล"
    },
    {
      id: "f_email",
      label: "อีเมลติดต่อ",
      name: "email",
      type: "email",
      required: true,
      placeholder: "email@agency.go.th"
    },
    {
      id: "f_phone",
      label: "เบอร์โทรศัพท์",
      name: "phone",
      type: "tel",
      required: true,
      placeholder: "08X-XXX-XXXX"
    },
    {
      id: "f_dept",
      label: "หน่วยงานต้นสังกัด",
      name: "department",
      type: "text",
      required: true,
      placeholder: "ระบุชื่อหน่วยงาน/กอง/ฝ่าย"
    },
    {
      id: "f_pos",
      label: "ตำแหน่งในการประชุม",
      name: "position",
      type: "select",
      required: true,
      options: ["ประธาน", "กรรมการ", "ผู้แทนหน่วยงาน", "เลขานุการ", "ผู้สังเกตการณ์"]
    },
    {
      id: "f_doc",
      label: "รูปแบบเอกสารที่ต้องการรับ",
      name: "doc_format",
      type: "radio",
      required: true,
      options: ["ไฟล์ดิจิทัล (PDF/QR Code)", "เอกสารรูปเล่มพิมพ์"]
    }
  ]);

  insertEvent1.run(
    'annual-meeting-2026',
    'การประชุมคณะกรรมการบริหารและติดตามผลการดำเนินงาน ประจำปีงบประมาณ 2026',
    'การประชุมเพื่อรับฟังรายงานผลสัมฤทธิ์ ปัญหาอุปสรรค และพิจารณาจัดสรรกรอบงบประมาณพัฒนาประจำปี',
    'meeting',
    '2026-12-15',
    '13:30',
    '2026-12-15',
    '16:30',
    'ห้องประชุมรวงผึ้ง ชั้น 5 อาคารอำนวยการ',
    40,
    1,
    'emerald',
    sampleFields2
  );
}

// ฟังก์ชันดึงรายการกิจกรรม (กรองตามสิทธิ์: Staff เห็นเฉพาะกิจกรรมตนเอง, Admin เห็นทั้งหมด)
function getAllEvents(filterUser) {
  if (filterUser && filterUser.role === 'staff') {
    const query = db.prepare(`
      SELECT 
        e.*, 
        (SELECT COUNT(*) FROM registrations r WHERE r.event_id = e.id) AS registered_count,
        (SELECT COUNT(*) FROM registrations r WHERE r.event_id = e.id AND r.checked_in = 1) AS checked_in_count
      FROM events e 
      WHERE e.created_by = ?
      ORDER BY e.created_at DESC
    `);
    return query.all(filterUser.username);
  }

  const query = db.prepare(`
    SELECT 
      e.*, 
      (SELECT COUNT(*) FROM registrations r WHERE r.event_id = e.id) AS registered_count,
      (SELECT COUNT(*) FROM registrations r WHERE r.event_id = e.id AND r.checked_in = 1) AS checked_in_count
    FROM events e 
    ORDER BY e.created_at DESC
  `);
  return query.all();
}

// ฟังก์ชันดึงข้อมูลกิจกรรมตาม ID
function getEventById(id) {
  const query = db.prepare('SELECT * FROM events WHERE id = ?');
  return query.get(id);
}

// ฟังก์ชันดึงข้อมูลกิจกรรมตาม Slug (สำหรับหน้าลงทะเบียนของผู้ใช้)
function getEventBySlug(slug) {
  const query = db.prepare(`
    SELECT 
      e.*,
      (SELECT COUNT(*) FROM registrations r WHERE r.event_id = e.id) AS registered_count
    FROM events e 
    WHERE e.slug = ?
  `);
  return query.get(slug);
}

// ฟังก์ชันสร้างกิจกรรมใหม่
function createEvent(eventData, creatorUsername) {
  const stmt = db.prepare(`
    INSERT INTO events (
      slug, title, description, event_type, start_date, start_time,
      end_date, end_time, location, max_seats, is_active, banner_color, banner_image,
      cert_enabled, cert_config, fields_config, created_by
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const certConfigStr = eventData.cert_config
    ? (typeof eventData.cert_config === 'string' ? eventData.cert_config : JSON.stringify(eventData.cert_config))
    : null;

  const result = stmt.run(
    eventData.slug,
    eventData.title,
    eventData.description || '',
    eventData.event_type || 'training',
    eventData.start_date || '',
    eventData.start_time || '',
    eventData.end_date || '',
    eventData.end_time || '',
    eventData.location || '',
    parseInt(eventData.max_seats, 10) || 0,
    eventData.is_active !== undefined ? (eventData.is_active ? 1 : 0) : 1,
    eventData.banner_color || 'indigo',
    eventData.banner_image || '',
    eventData.cert_enabled ? 1 : 0,
    certConfigStr,
    typeof eventData.fields_config === 'string' ? eventData.fields_config : JSON.stringify(eventData.fields_config),
    creatorUsername || 'admin'
  );

  return result.lastInsertRowid;
}

// ฟังก์ชันแก้ไขข้อมูลกิจกรรม
function updateEvent(id, eventData) {
  const stmt = db.prepare(`
    UPDATE events SET
      slug = ?,
      title = ?,
      description = ?,
      event_type = ?,
      start_date = ?,
      start_time = ?,
      end_date = ?,
      end_time = ?,
      location = ?,
      max_seats = ?,
      is_active = ?,
      banner_color = ?,
      banner_image = ?,
      cert_enabled = ?,
      cert_config = ?,
      fields_config = ?,
      updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `);

  const certConfigStr = eventData.cert_config
    ? (typeof eventData.cert_config === 'string' ? eventData.cert_config : JSON.stringify(eventData.cert_config))
    : null;

  stmt.run(
    eventData.slug,
    eventData.title,
    eventData.description || '',
    eventData.event_type || 'training',
    eventData.start_date || '',
    eventData.start_time || '',
    eventData.end_date || '',
    eventData.end_time || '',
    eventData.location || '',
    parseInt(eventData.max_seats, 10) || 0,
    eventData.is_active ? 1 : 0,
    eventData.banner_color || 'indigo',
    eventData.banner_image !== undefined ? eventData.banner_image : '',
    eventData.cert_enabled ? 1 : 0,
    certConfigStr,
    typeof eventData.fields_config === 'string' ? eventData.fields_config : JSON.stringify(eventData.fields_config),
    id
  );
}

// ฟังก์ชันลบกิจกรรมและข้อมูลการลงทะเบียนทั้งหมดของกิจกรรมนั้น
function deleteEvent(id) {
  // ลบข้อมูลการลงทะเบียนก่อน
  const deleteRegs = db.prepare('DELETE FROM registrations WHERE event_id = ?');
  deleteRegs.run(id);

  // ลบกิจกรรม
  const deleteEv = db.prepare('DELETE FROM events WHERE id = ?');
  return deleteEv.run(id);
}

// ฟังก์ชันสร้างรหัสการลงทะเบียนอัตโนมัติ (เช่น REG-2601-XXXX)
function generateRegistrationCode(eventId) {
  const currentYear = new Date().getFullYear().toString().slice(-2);
  const randomSuffix = Math.floor(1000 + Math.random() * 9000);
  return `REG-${currentYear}${String(eventId).padStart(2, '0')}-${randomSuffix}`;
}

// ฟังก์ชันลงทะเบียนเข้าร่วม
function createRegistration(eventId, regData) {
  const code = generateRegistrationCode(eventId);

  const stmt = db.prepare(`
    INSERT INTO registrations (
      event_id, registration_code, full_name, email, phone, department, position,
      form_data, notes, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
  `);

  const result = stmt.run(
    eventId,
    code,
    regData.full_name || 'ไม่ระบุชื่อ',
    regData.email || '',
    regData.phone || '',
    regData.department || '',
    regData.position || '',
    typeof regData.form_data === 'string' ? regData.form_data : JSON.stringify(regData.form_data || {}),
    regData.notes || ''
  );

  return {
    id: result.lastInsertRowid,
    registration_code: code
  };
}

// ฟังก์ชันดึงข้อมูลผู้ลงทะเบียนตามรหัสลงทะเบียน (สำหรับแสดงบัตร E-ticket และเกียรติบัตร)
function getRegistrationByCode(code) {
  const query = db.prepare(`
    SELECT r.*, e.title as event_title, e.start_date, e.start_time, e.end_date, e.end_time,
           e.location, e.event_type, e.cert_enabled, e.cert_config
    FROM registrations r
    JOIN events e ON r.event_id = e.id
    WHERE r.registration_code = ?
  `);
  return query.get(code);
}

// ฟังก์ชันดึงรายชื่อผู้ลงทะเบียนทั้งหมดของกิจกรรม
function getRegistrationsByEventId(eventId) {
  const query = db.prepare(`
    SELECT * FROM registrations 
    WHERE event_id = ? 
    ORDER BY created_at DESC
  `);
  return query.all(eventId);
}

// ฟังก์ชันอัปเดตสถานะการเช็คชื่อ
function toggleCheckIn(registrationId, status) {
  const checkedInAt = status ? new Date().toISOString().replace('T', ' ').substring(0, 19) : null;
  const stmt = db.prepare(`
    UPDATE registrations 
    SET checked_in = ?, checked_in_at = ?
    WHERE id = ?
  `);
  return stmt.run(status ? 1 : 0, checkedInAt, registrationId);
}

// ฟังก์ชันลบข้อมูลผู้ลงทะเบียน
function deleteRegistration(id) {
  const stmt = db.prepare('DELETE FROM registrations WHERE id = ?');
  return stmt.run(id);
}

// ฟังก์ชันจัดการผู้ใช้งาน (Users)
function getUserByUsername(username) {
  const stmt = db.prepare('SELECT * FROM users WHERE LOWER(username) = LOWER(?)');
  return stmt.get(username);
}

function getUserById(id) {
  const stmt = db.prepare('SELECT * FROM users WHERE id = ?');
  return stmt.get(id);
}

function getAllUsers() {
  const stmt = db.prepare(`
    SELECT 
      u.id, u.username, u.name, u.role, u.is_active, u.created_at,
      (SELECT COUNT(*) FROM events e WHERE e.created_by = u.username) AS event_count
    FROM users u
    ORDER BY u.created_at ASC
  `);
  return stmt.all();
}

function createUser(userData) {
  const stmt = db.prepare(`
    INSERT INTO users (username, password, name, role, is_active)
    VALUES (?, ?, ?, ?, ?)
  `);
  const result = stmt.run(
    userData.username.trim().toLowerCase(),
    userData.password.trim(),
    userData.name || userData.username,
    userData.role || 'staff',
    userData.is_active !== undefined ? (userData.is_active ? 1 : 0) : 1
  );
  return result.lastInsertRowid;
}

function updateUser(id, userData) {
  if (userData.password && userData.password.trim()) {
    const stmt = db.prepare(`
      UPDATE users SET
        name = ?,
        role = ?,
        is_active = ?,
        password = ?
      WHERE id = ?
    `);
    return stmt.run(
      userData.name,
      userData.role,
      userData.is_active ? 1 : 0,
      userData.password.trim(),
      id
    );
  } else {
    const stmt = db.prepare(`
      UPDATE users SET
        name = ?,
        role = ?,
        is_active = ?
      WHERE id = ?
    `);
    return stmt.run(
      userData.name,
      userData.role,
      userData.is_active ? 1 : 0,
      id
    );
  }
}

function deleteUser(id) {
  const stmt = db.prepare('DELETE FROM users WHERE id = ?');
  return stmt.run(id);
}

// ฟังก์ชันจัดการ Session
function createSession(token, user) {
  const stmt = db.prepare(`
    INSERT INTO admin_sessions (token, user_id, username, role, name, created_at) 
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  stmt.run(
    token, 
    user ? user.id : 1, 
    user ? user.username : 'admin', 
    user ? user.role : 'admin', 
    user ? user.name : 'ผู้ดูแลระบบ', 
    Date.now()
  );
}

function verifySession(token) {
  if (!token) return null;
  const stmt = db.prepare('SELECT * FROM admin_sessions WHERE token = ?');
  const session = stmt.get(token);
  if (!session) return null;
  // ตรวจสอบอายุเซสชัน (24 ชั่วโมง)
  const expireTime = 24 * 60 * 60 * 1000;
  if (Date.now() - session.created_at > expireTime) {
    db.prepare('DELETE FROM admin_sessions WHERE token = ?').run(token);
    return null;
  }
  return session;
}

function removeSession(token) {
  const stmt = db.prepare('DELETE FROM admin_sessions WHERE token = ?');
  stmt.run(token);
}

// ฟังก์ชันจัดการลายเซ็นผู้ลงนาม (Signatories)
function getSignatories(onlyActive = false) {
  const sql = onlyActive
    ? 'SELECT * FROM signatories WHERE is_active = 1 ORDER BY id DESC'
    : 'SELECT * FROM signatories ORDER BY id DESC';
  return db.prepare(sql).all();
}

function getSignatoryById(id) {
  return db.prepare('SELECT * FROM signatories WHERE id = ?').get(id);
}

function createSignatory(data) {
  const stmt = db.prepare(`
    INSERT INTO signatories (name, position, signature_image, is_active)
    VALUES (?, ?, ?, ?)
  `);
  const result = stmt.run(
    data.name.trim(),
    data.position.trim(),
    data.signature_image || '',
    data.is_active !== undefined ? (data.is_active ? 1 : 0) : 1
  );
  return result.lastInsertRowid;
}

function updateSignatory(id, data) {
  const stmt = db.prepare(`
    UPDATE signatories SET name = ?, position = ?, signature_image = ?, is_active = ?
    WHERE id = ?
  `);
  return stmt.run(
    data.name.trim(),
    data.position.trim(),
    data.signature_image !== undefined ? data.signature_image : '',
    data.is_active ? 1 : 0,
    id
  );
}

function deleteSignatory(id) {
  return db.prepare('DELETE FROM signatories WHERE id = ?').run(id);
}

// เริ่มต้นฐานข้อมูล
initDatabase();

module.exports = {
  db,
  getAllEvents,
  getEventById,
  getEventBySlug,
  createEvent,
  updateEvent,
  deleteEvent,
  createRegistration,
  getRegistrationByCode,
  getRegistrationsByEventId,
  toggleCheckIn,
  deleteRegistration,
  getUserByUsername,
  getUserById,
  getAllUsers,
  createUser,
  updateUser,
  deleteUser,
  createSession,
  verifySession,
  removeSession,
  getSignatories,
  getSignatoryById,
  createSignatory,
  updateSignatory,
  deleteSignatory
};

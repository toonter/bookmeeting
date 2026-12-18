/**
 * ไฟล์: server.js
 * หน้าที่: เว็บเซิร์ฟเวอร์หลัก (Express Server) ให้บริการ REST API และหน้าเว็บ
 * สำหรับระบบลงทะเบียนการเข้าอบรมและประชุม
 */

const express = require('express');
const cors = require('cors');
const path = require('node:path');
const crypto = require('node:crypto');
const db = require('./db.js');

const app = express();
const PORT = process.env.PORT || 3000;

// กำหนดข้อมูลการเข้าสู่ระบบของผู้ดูแลระบบ
const ADMIN_USER = 'admin';
const ADMIN_PASS = 'toon3954';

// มิดเดิลแวร์พื้นฐาน
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// มิดเดิลแวร์ตรวจสอบการเข้าสู่ระบบ (Authentication Middleware)
function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  const token = authHeader && authHeader.startsWith('Bearer ') 
    ? authHeader.substring(7) 
    : req.query.token;

  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'กรุณาเข้าสู่ระบบก่อนทำรายการ'
    });
  }

  const session = db.verifySession(token);
  if (!session) {
    return res.status(401).json({
      success: false,
      message: 'เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่อีกครั้ง'
    });
  }

  req.user = session;
  next();
}

// มิดเดิลแวร์สำหรับ Admin เท่านั้น
function requireAdmin(req, res, next) {
  requireAuth(req, res, () => {
    if (req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'คุณไม่มีสิทธิ์เข้าถึงส่วนนี้ เฉพาะ Admin เท่านั้น'
      });
    }
    next();
  });
}

// --------------------------------------------------------------------------
// 1. ระบบยืนยันตัวตน (Authentication APIs)
// --------------------------------------------------------------------------

// เข้าสู่ระบบ (รองรับทั้ง Admin และ Staff)
app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body;

  const user = db.getUserByUsername(username);
  if (user && user.password === password) {
    if (user.is_active === 0) {
      return res.status(403).json({
        success: false,
        message: 'บัญชีผู้ใช้งานนี้ถูกระงับการใช้งานชั่วคราว กรุณาติดต่อผู้ดูแลระบบ'
      });
    }

    const token = crypto.randomBytes(32).toString('hex');
    db.createSession(token, user);

    return res.json({
      success: true,
      message: 'เข้าสู่ระบบสำเร็จ',
      token: token,
      user: {
        id: user.id,
        username: user.username,
        name: user.name,
        role: user.role
      }
    });
  }

  return res.status(401).json({
    success: false,
    message: 'ชื่อผู้ใช้งานหรือรหัสผ่านไม่ถูกต้อง'
  });
});

// ตรวจสอบความถูกต้องของ Token
app.get('/api/auth/verify', (req, res) => {
  const authHeader = req.headers.authorization;
  const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.substring(7) : null;
  const session = token ? db.verifySession(token) : null;

  if (session) {
    return res.json({
      success: true,
      valid: true,
      user: {
        id: session.user_id,
        username: session.username,
        name: session.name,
        role: session.role
      }
    });
  }

  return res.json({ success: false, valid: false });
});

// ออกจากระบบ
app.post('/api/auth/logout', (req, res) => {
  const authHeader = req.headers.authorization;
  const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.substring(7) : null;
  if (token) {
    db.removeSession(token);
  }
  return res.json({ success: true, message: 'ออกจากระบบเรียบร้อยแล้ว' });
});

// --------------------------------------------------------------------------
// 2. ระบบจัดการกิจกรรมและแบบฟอร์ม (Admin Event & Form Builder APIs)
// --------------------------------------------------------------------------

// ดึงรายการกิจกรรม (กรองตามสิทธิ์: Staff เห็นเฉพาะกิจกรรมตนเอง, Admin เห็นทั้งหมด)
app.get('/api/admin/events', requireAuth, (req, res) => {
  try {
    const events = db.getAllEvents(req.user);
    return res.json({ success: true, events });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาดในการโหลดรายการ: ' + error.message });
  }
});

// ดึงข้อมูลกิจกรรมตาม ID
app.get('/api/admin/events/:id', requireAuth, (req, res) => {
  try {
    const event = db.getEventById(req.params.id);
    if (!event) {
      return res.status(404).json({ success: false, message: 'ไม่พบข้อมูลกิจกรรม' });
    }

    // หากเป็น Staff ต้องเป็นผู้สร้างกิจกรรมนี้เท่านั้น
    if (req.user.role === 'staff' && event.created_by !== req.user.username) {
      return res.status(403).json({ success: false, message: 'คุณไม่มีสิทธิ์เข้าถึงกิจกรรมนี้' });
    }

    // แปลง fields_config และ cert_config เป็น JSON Object
    if (typeof event.fields_config === 'string') {
      try {
        event.fields_config = JSON.parse(event.fields_config);
      } catch (e) {
        event.fields_config = [];
      }
    }
    if (typeof event.cert_config === 'string') {
      try {
        event.cert_config = JSON.parse(event.cert_config);
      } catch (e) {
        event.cert_config = null;
      }
    }
    event.cert_enabled = event.cert_enabled === 1 || event.cert_enabled === true;
    return res.json({ success: true, event });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาด: ' + error.message });
  }
});

// สร้างกิจกรรมใหม่พร้อมกำหนดแบบฟอร์ม (Form Builder)
app.post('/api/admin/events', requireAuth, (req, res) => {
  try {
    const {
      title,
      slug,
      description,
      event_type,
      start_date,
      start_time,
      end_date,
      end_time,
      location,
      max_seats,
      is_active,
      banner_color,
      banner_image,
      cert_enabled,
      cert_config,
      fields_config
    } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({ success: false, message: 'กรุณากรอกชื่อหัวข้อการอบรมหรือประชุม' });
    }

    // จัดการ Slug ให้เป็น URL-friendly
    let eventSlug = slug ? slug.trim().toLowerCase().replace(/[^a-z0-9\u0E00-\u0E7F-_]+/g, '-') : '';
    if (!eventSlug) {
      eventSlug = 'event-' + Date.now();
    }

    // ตรวจสอบว่า Slug ซ้ำหรือไม่
    const existing = db.getEventBySlug(eventSlug);
    if (existing) {
      eventSlug = `${eventSlug}-${Math.floor(100 + Math.random() * 900)}`;
    }

    const newId = db.createEvent({
      slug: eventSlug,
      title: title.trim(),
      description: description || '',
      event_type: event_type || 'training',
      start_date: start_date || '',
      start_time: start_time || '',
      end_date: end_date || '',
      end_time: end_time || '',
      location: location || '',
      max_seats: parseInt(max_seats, 10) || 0,
      is_active: is_active !== undefined ? is_active : 1,
      banner_color: banner_color || 'indigo',
      banner_image: banner_image || '',
      cert_enabled: !!cert_enabled,
      cert_config: cert_config || null,
      fields_config: fields_config || []
    }, req.user.username);

    return res.json({
      success: true,
      message: 'สร้างกิจกรรมและแบบฟอร์มลงทะเบียนเรียบร้อยแล้ว',
      eventId: newId,
      slug: eventSlug
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาดในการสร้าง: ' + error.message });
  }
});

// แก้ไขข้อมูลกิจกรรมและแบบฟอร์ม
app.put('/api/admin/events/:id', requireAuth, (req, res) => {
  try {
    const eventId = req.params.id;
    const existing = db.getEventById(eventId);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'ไม่พบกิจกรรมที่ต้องการแก้ไข' });
    }

    // Staff แก้ไขได้เฉพาะกิจกรรมที่ตนเองสร้าง
    if (req.user.role === 'staff' && existing.created_by !== req.user.username) {
      return res.status(403).json({ success: false, message: 'คุณไม่มีสิทธิ์แก้ไขกิจกรรมนี้ เนื่องจากไม่ใช่ผู้สร้าง' });
    }

    const {
      title,
      slug,
      description,
      event_type,
      start_date,
      start_time,
      end_date,
      end_time,
      location,
      max_seats,
      is_active,
      banner_color,
      banner_image,
      cert_enabled,
      cert_config,
      fields_config
    } = req.body;

    let eventSlug = slug ? slug.trim().toLowerCase().replace(/[^a-z0-9\u0E00-\u0E7F-_]+/g, '-') : existing.slug;

    db.updateEvent(eventId, {
      slug: eventSlug,
      title: title || existing.title,
      description: description !== undefined ? description : existing.description,
      event_type: event_type || existing.event_type,
      start_date: start_date !== undefined ? start_date : existing.start_date,
      start_time: start_time !== undefined ? start_time : existing.start_time,
      end_date: end_date !== undefined ? end_date : existing.end_date,
      end_time: end_time !== undefined ? end_time : existing.end_time,
      location: location !== undefined ? location : existing.location,
      max_seats: max_seats !== undefined ? parseInt(max_seats, 10) : existing.max_seats,
      is_active: is_active !== undefined ? is_active : existing.is_active,
      banner_color: banner_color || existing.banner_color,
      banner_image: banner_image !== undefined ? banner_image : existing.banner_image,
      cert_enabled: cert_enabled !== undefined ? !!cert_enabled : existing.cert_enabled === 1,
      cert_config: cert_config !== undefined ? cert_config : existing.cert_config,
      fields_config: fields_config !== undefined ? fields_config : existing.fields_config
    });

    return res.json({ success: true, message: 'อัปเดตข้อมูลกิจกรรมเรียบร้อยแล้ว', slug: eventSlug });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาดในการแก้ไข: ' + error.message });
  }
});

// ลบกิจกรรม
app.delete('/api/admin/events/:id', requireAuth, (req, res) => {
  try {
    const eventId = req.params.id;
    const existing = db.getEventById(eventId);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'ไม่พบกิจกรรมที่ต้องการลบ' });
    }

    // Staff ลบได้เฉพาะกิจกรรมที่ตนเองสร้าง
    if (req.user.role === 'staff' && existing.created_by !== req.user.username) {
      return res.status(403).json({ success: false, message: 'คุณไม่มีสิทธิ์ลบกิจกรรมนี้ เนื่องจากไม่ใช่ผู้สร้าง' });
    }

    db.deleteEvent(eventId);
    return res.json({ success: true, message: 'ลบกิจกรรมและข้อมูลการลงทะเบียนเรียบร้อยแล้ว' });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาดในการลบ: ' + error.message });
  }
});

// --------------------------------------------------------------------------
// 3. ระบบจัดการผู้ใช้งาน (User Management APIs) - Admin เท่านั้น
// --------------------------------------------------------------------------

// ดึงรายชื่อผู้ใช้งานทั้งหมด
app.get('/api/admin/users', requireAdmin, (req, res) => {
  try {
    const users = db.getAllUsers();
    return res.json({ success: true, users });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาดในการดึงข้อมูลผู้ใช้: ' + error.message });
  }
});

// เพิ่มผู้ใช้งานใหม่
app.post('/api/admin/users', requireAdmin, (req, res) => {
  try {
    const { username, password, name, role, is_active } = req.body;
    if (!username || !username.trim()) {
      return res.status(400).json({ success: false, message: 'กรุณากรอกชื่อผู้ใช้งาน (Username)' });
    }
    if (!password || !password.trim()) {
      return res.status(400).json({ success: false, message: 'กรุณากำหนดรหัสผ่าน (Password)' });
    }

    const existing = db.getUserByUsername(username);
    if (existing) {
      return res.status(400).json({ success: false, message: 'ชื่อผู้ใช้งานนี้มีอยู่ในระบบแล้ว' });
    }

    const userId = db.createUser({
      username,
      password,
      name,
      role: role || 'staff',
      is_active: is_active !== undefined ? is_active : 1
    });

    return res.json({ success: true, message: 'สร้างผู้ใช้งานเรียบร้อยแล้ว', userId });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาดในการสร้างผู้ใช้งาน: ' + error.message });
  }
});

// แก้ไขผู้ใช้งาน
app.put('/api/admin/users/:id', requireAdmin, (req, res) => {
  try {
    const userId = req.params.id;
    const target = db.getUserById(userId);
    if (!target) {
      return res.status(404).json({ success: false, message: 'ไม่พบผู้ใช้งาน' });
    }

    const { name, role, is_active, password } = req.body;

    // ห้ามลดสิทธิ์หรือระงับ admin หลัก
    if (target.username === 'admin' && (role !== 'admin' || is_active === false || is_active === 0)) {
      return res.status(400).json({ success: false, message: 'ไม่สามารถลดสิทธิ์หรือระงับบัญชีผู้ดูแลระบบหลัก (admin) ได้' });
    }

    db.updateUser(userId, {
      name: name || target.name,
      role: role || target.role,
      is_active: is_active !== undefined ? is_active : target.is_active,
      password
    });

    return res.json({ success: true, message: 'อัปเดตข้อมูลผู้ใช้งานเรียบร้อยแล้ว' });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาดในการแก้ไขผู้ใช้งาน: ' + error.message });
  }
});

// ลบผู้ใช้งาน
app.delete('/api/admin/users/:id', requireAdmin, (req, res) => {
  try {
    const userId = req.params.id;
    const target = db.getUserById(userId);
    if (!target) {
      return res.status(404).json({ success: false, message: 'ไม่พบผู้ใช้งาน' });
    }

    if (target.username === 'admin') {
      return res.status(400).json({ success: false, message: 'ไม่สามารถลบบัญชีผู้ดูแลระบบหลัก (admin) ได้' });
    }

    db.deleteUser(userId);
    return res.json({ success: true, message: `ลบผู้ใช้งาน "${target.username}" เรียบร้อยแล้ว` });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาดในการลบผู้ใช้งาน: ' + error.message });
  }
});

// --------------------------------------------------------------------------
// 2.6 ระบบจัดการลายเซ็นผู้ลงนามเกียรติบัตร (Signatories - Admin Only สำหรับเพิ่ม/แก้ไข/ลบ)
// --------------------------------------------------------------------------

// ดึงรายชื่อผู้ลงนาม (Staff เห็นเฉพาะที่เปิดใช้งานเพื่อเลือกใส่ในกิจกรรม, Admin เห็นทั้งหมด)
app.get('/api/admin/signatories', requireAuth, (req, res) => {
  try {
    const onlyActive = req.user.role !== 'admin';
    const list = db.getSignatories(onlyActive).map(s => ({
      ...s,
      is_active: s.is_active === 1
    }));
    return res.json({ success: true, signatories: list });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาดในการดึงข้อมูลผู้ลงนาม: ' + error.message });
  }
});

// เพิ่มผู้ลงนาม (Admin เท่านั้น)
app.post('/api/admin/signatories', requireAdmin, (req, res) => {
  try {
    const { name, position, signature_image, is_active } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: 'กรุณากรอกชื่อ-นามสกุลผู้ลงนาม' });
    }
    if (!position || !position.trim()) {
      return res.status(400).json({ success: false, message: 'กรุณากรอกตำแหน่งผู้ลงนาม' });
    }
    const id = db.createSignatory({ name, position, signature_image: signature_image || '', is_active });
    const created = db.getSignatoryById(id);
    return res.json({
      success: true,
      message: 'เพิ่มลายเซ็นผู้ลงนามเรียบร้อยแล้ว',
      signatory: { ...created, is_active: created.is_active === 1 }
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาดในการเพิ่มผู้ลงนาม: ' + error.message });
  }
});

// แก้ไขผู้ลงนาม (Admin เท่านั้น)
app.put('/api/admin/signatories/:id', requireAdmin, (req, res) => {
  try {
    const existing = db.getSignatoryById(req.params.id);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'ไม่พบข้อมูลผู้ลงนาม' });
    }
    const { name, position, signature_image, is_active } = req.body;
    if (!name || !name.trim() || !position || !position.trim()) {
      return res.status(400).json({ success: false, message: 'กรุณากรอกชื่อและตำแหน่งผู้ลงนามให้ครบถ้วน' });
    }
    db.updateSignatory(req.params.id, {
      name,
      position,
      signature_image: signature_image !== undefined ? signature_image : existing.signature_image,
      is_active: is_active !== undefined ? !!is_active : existing.is_active === 1
    });
    const updated = db.getSignatoryById(req.params.id);
    return res.json({
      success: true,
      message: 'อัปเดตข้อมูลผู้ลงนามเรียบร้อยแล้ว',
      signatory: { ...updated, is_active: updated.is_active === 1 }
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาดในการแก้ไขผู้ลงนาม: ' + error.message });
  }
});

// ลบผู้ลงนาม (Admin เท่านั้น)
app.delete('/api/admin/signatories/:id', requireAdmin, (req, res) => {
  try {
    const existing = db.getSignatoryById(req.params.id);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'ไม่พบข้อมูลผู้ลงนาม' });
    }
    db.deleteSignatory(req.params.id);
    return res.json({ success: true, message: 'ลบลายเซ็นผู้ลงนามเรียบร้อยแล้ว' });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาดในการลบผู้ลงนาม: ' + error.message });
  }
});

// --------------------------------------------------------------------------
// 3. หน้ารายงานชีต และ แดชบอร์ดสถิติ (Sheet Report & Analytics APIs)
// --------------------------------------------------------------------------

// ดึงรายชื่อผู้ลงทะเบียนทั้งหมดในรูปแบบชีต
app.get('/api/admin/events/:id/registrations', requireAdmin, (req, res) => {
  try {
    const eventId = req.params.id;
    const event = db.getEventById(eventId);
    if (!event) {
      return res.status(404).json({ success: false, message: 'ไม่พบกิจกรรม' });
    }

    const registrations = db.getRegistrationsByEventId(eventId);

    // ถอดรหัส JSON ของ form_data ในแต่ละรายการ
    const formatted = registrations.map(reg => {
      let parsedForm = {};
      try {
        parsedForm = typeof reg.form_data === 'string' ? JSON.parse(reg.form_data) : (reg.form_data || {});
      } catch (e) {
        parsedForm = {};
      }
      return {
        ...reg,
        form_data_parsed: parsedForm
      };
    });

    return res.json({
      success: true,
      event: event,
      registrations: formatted
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาด: ' + error.message });
  }
});

// เช็คชื่อเข้าอบรม/ประชุม (Check-in status toggle)
app.put('/api/admin/registrations/:id/check-in', requireAdmin, (req, res) => {
  try {
    const regId = req.params.id;
    const { status } = req.body; // true = เช็คชื่อแล้ว, false = ยกเลิกการเช็คชื่อ
    db.toggleCheckIn(regId, status);
    return res.json({
      success: true,
      message: status ? 'บันทึกการเข้าร่วม (เช็คชื่อ) สำเร็จ' : 'ยกเลิกการเช็คชื่อเรียบร้อย',
      checked_in: status ? 1 : 0
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาด: ' + error.message });
  }
});

// ลบข้อมูลผู้ลงทะเบียน
app.delete('/api/admin/registrations/:id', requireAdmin, (req, res) => {
  try {
    db.deleteRegistration(req.params.id);
    return res.json({ success: true, message: 'ลบข้อมูลผู้ลงทะเบียนเรียบร้อยแล้ว' });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาด: ' + error.message });
  }
});

// ดึงข้อมูลสถิติสำหรับหน้าแดชบอร์ด (Analytics Dashboard)
app.get('/api/admin/events/:id/dashboard', requireAdmin, (req, res) => {
  try {
    const eventId = req.params.id;
    const event = db.getEventById(eventId);
    if (!event) {
      return res.status(404).json({ success: false, message: 'ไม่พบกิจกรรม' });
    }

    const registrations = db.getRegistrationsByEventId(eventId);
    const totalRegistrations = registrations.length;
    const checkedInCount = registrations.filter(r => r.checked_in === 1).length;
    const maxSeats = event.max_seats || 0;
    const remainingSeats = maxSeats > 0 ? Math.max(0, maxSeats - totalRegistrations) : 'ไม่จำกัด';
    const capacityPercent = maxSeats > 0 ? Math.min(100, Math.round((totalRegistrations / maxSeats) * 100)) : 100;
    const attendancePercent = totalRegistrations > 0 ? Math.round((checkedInCount / totalRegistrations) * 100) : 0;

    // จำแนกตามหน่วยงาน/ฝ่าย
    const deptStats = {};
    // จำแนกแนวโน้มการลงทะเบียนตามวัน
    const timelineStats = {};
    // จำแนกตัวเลือกเพิ่มเติม เช่น อาหาร หรือ ตำแหน่ง
    const customStats = {};

    registrations.forEach(r => {
      // 1. หน่วยงาน
      const dept = r.department || 'ไม่ระบุหน่วยงาน';
      deptStats[dept] = (deptStats[dept] || 0) + 1;

      // 2. วันที่ลงทะเบียน
      const dateKey = r.created_at ? r.created_at.substring(0, 10) : 'ก่อนหน้านี้';
      timelineStats[dateKey] = (timelineStats[dateKey] || 0) + 1;

      // 3. ข้อมูล form_data
      let formData = {};
      try {
        formData = typeof r.form_data === 'string' ? JSON.parse(r.form_data) : (r.form_data || {});
      } catch (e) {}

      // สำรวจค่าฟิลด์ประเภทอาหารหรือตัวเลือกอื่นๆ
      for (const [key, val] of Object.entries(formData)) {
        if (typeof val === 'string' && val.length < 50 && !['full_name', 'email', 'phone'].includes(key)) {
          if (!customStats[key]) customStats[key] = {};
          customStats[key][val] = (customStats[key][val] || 0) + 1;
        }
      }
    });

    return res.json({
      success: true,
      event: {
        id: event.id,
        title: event.title,
        slug: event.slug,
        event_type: event.event_type,
        start_date: event.start_date,
        start_time: event.start_time,
        location: event.location,
        max_seats: maxSeats,
        is_active: event.is_active
      },
      summary: {
        total_registered: totalRegistrations,
        checked_in: checkedInCount,
        not_checked_in: totalRegistrations - checkedInCount,
        max_seats: maxSeats,
        remaining_seats: remainingSeats,
        capacity_percent: capacityPercent,
        attendance_percent: attendancePercent
      },
      dept_stats: deptStats,
      timeline_stats: timelineStats,
      custom_stats: customStats
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาดในการประมวลผลสถิติ: ' + error.message });
  }
});

// --------------------------------------------------------------------------
// 4. หน้าบ้านสำหรับผู้ลงทะเบียนทั่วไป (Public Registration & E-Ticket APIs)
// --------------------------------------------------------------------------

// ดึงข้อมูลกิจกรรมและโครงสร้างแบบฟอร์มสำหรับผู้ลงทะเบียน
app.get('/api/public/events/:slug', (req, res) => {
  try {
    const slug = req.params.slug;
    const event = db.getEventBySlug(slug);

    if (!event) {
      return res.status(404).json({ success: false, message: 'ไม่พบกิจกรรมหรือลิงก์ลงทะเบียนนี้' });
    }

    // ถอดรหัสโครงสร้างฟิลด์
    let fields = [];
    try {
      fields = typeof event.fields_config === 'string' ? JSON.parse(event.fields_config) : (event.fields_config || []);
    } catch (e) {
      fields = [];
    }

    const isFull = event.max_seats > 0 && event.registered_count >= event.max_seats;
    const remainingSeats = event.max_seats > 0 ? Math.max(0, event.max_seats - event.registered_count) : null;

    return res.json({
      success: true,
      event: {
        id: event.id,
        slug: event.slug,
        title: event.title,
        description: event.description,
        event_type: event.event_type,
        start_date: event.start_date,
        start_time: event.start_time,
        end_date: event.end_date,
        end_time: event.end_time,
        location: event.location,
        max_seats: event.max_seats,
        registered_count: event.registered_count,
        remaining_seats: remainingSeats,
        is_full: isFull,
        is_active: event.is_active === 1,
        banner_color: event.banner_color || 'indigo',
        fields: fields
      }
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาด: ' + error.message });
  }
});

// ส่งข้อมูลลงทะเบียนเข้าร่วมกิจกรรม
app.post('/api/public/events/:slug/register', (req, res) => {
  try {
    const slug = req.params.slug;
    const event = db.getEventBySlug(slug);

    if (!event) {
      return res.status(404).json({ success: false, message: 'ไม่พบกิจกรรมที่ต้องการลงทะเบียน' });
    }

    if (event.is_active !== 1) {
      return res.status(400).json({ success: false, message: 'กิจกรรมนี้ปิดรับลงทะเบียนแล้ว' });
    }

    if (event.max_seats > 0 && event.registered_count >= event.max_seats) {
      return res.status(400).json({ success: false, message: 'ขออภัย ที่นั่งสำหรับการอบรม/ประชุมนี้เต็มแล้ว' });
    }

    const { formData } = req.body;
    if (!formData || typeof formData !== 'object') {
      return res.status(400).json({ success: false, message: 'กรุณากรอกข้อมูลให้ครบถ้วน' });
    }

    // ถอดรหัสฟิลด์เพื่อตรวจสอบ Validation
    let fields = [];
    try {
      fields = typeof event.fields_config === 'string' ? JSON.parse(event.fields_config) : (event.fields_config || []);
    } catch (e) {
      fields = [];
    }

    // ตรวจสอบฟิลด์ที่บังคับกรอก (Required)
    for (const field of fields) {
      if (field.required) {
        const val = formData[field.name];
        if (val === undefined || val === null || String(val).trim() === '') {
          return res.status(400).json({
            success: false,
            message: `กรุณากรอกข้อมูลในช่อง "${field.label}"`
          });
        }
      }
    }

    // สกัดข้อมูลหลักสำหรับตาราง registrations
    let fullName = formData.full_name || '';
    if (!fullName && (formData.first_name || formData.last_name)) {
      fullName = `${formData.first_name || ''} ${formData.last_name || ''}`.trim();
    }
    if (formData.prefix && fullName && !fullName.startsWith(formData.prefix)) {
      fullName = `${formData.prefix} ${fullName}`;
    }

    const email = formData.email || '';
    const phone = formData.phone || formData.tel || '';
    const department = formData.school || formData.internal_group || formData.department || formData.dept || formData.organization || '';
    const position = formData.position || formData.job_title || '';

    // บันทึกลงทะเบียน
    const regResult = db.createRegistration(event.id, {
      full_name: fullName || 'ไม่ระบุชื่อ',
      email: email,
      phone: phone,
      department: department,
      position: position,
      form_data: formData,
      notes: ''
    });

    return res.json({
      success: true,
      message: 'ลงทะเบียนสำเร็จเรียบร้อยแล้ว',
      registration_code: regResult.registration_code
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาดในการลงทะเบียน: ' + error.message });
  }
});

// ข้อมูลบัตรยืนยันการลงทะเบียน (E-Ticket)
app.get('/api/public/ticket/:code', (req, res) => {
  try {
    const code = req.params.code;
    const ticket = db.getRegistrationByCode(code);

    if (!ticket) {
      return res.status(404).json({ success: false, message: 'ไม่พบบัตรลงทะเบียนรหัสนี้' });
    }

    let parsedForm = {};
    try {
      parsedForm = typeof ticket.form_data === 'string' ? JSON.parse(ticket.form_data) : (ticket.form_data || {});
    } catch (e) {
      parsedForm = {};
    }

    return res.json({
      success: true,
      ticket: {
        registration_code: ticket.registration_code,
        full_name: ticket.full_name,
        email: ticket.email,
        phone: ticket.phone,
        department: ticket.department,
        position: ticket.position,
        event_title: ticket.event_title,
        event_type: ticket.event_type,
        start_date: ticket.start_date,
        start_time: ticket.start_time,
        location: ticket.location,
        checked_in: ticket.checked_in === 1,
        checked_in_at: ticket.checked_in_at,
        created_at: ticket.created_at,
        cert_enabled: ticket.cert_enabled === 1,
        form_details: parsedForm
      }
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาด: ' + error.message });
  }
});

// ข้อมูลสำหรับออกเกียรติบัตรออนไลน์ (Public Certificate API)
app.get('/api/public/certificate/:code', (req, res) => {
  try {
    const code = req.params.code;
    const reg = db.getRegistrationByCode(code);
    if (!reg) {
      return res.status(404).json({ success: false, message: 'ไม่พบข้อมูลการลงทะเบียนรหัสนี้' });
    }
    if (reg.cert_enabled !== 1) {
      return res.status(400).json({ success: false, message: 'กิจกรรมนี้ยังไม่ได้เปิดใช้งานระบบเกียรติบัตรออนไลน์' });
    }

    let certConfig = {};
    if (reg.cert_config) {
      try {
        certConfig = typeof reg.cert_config === 'string' ? JSON.parse(reg.cert_config) : reg.cert_config;
      } catch (e) {
        certConfig = {};
      }
    }

    const sigIds = Array.isArray(certConfig.signatory_ids) ? certConfig.signatory_ids : [];
    const activeSigs = db.getSignatories(true);
    const selectedSigs = sigIds
      .map(id => activeSigs.find(s => String(s.id) === String(id)))
      .filter(Boolean);

    return res.json({
      success: true,
      certificate: {
        registration_code: reg.registration_code,
        full_name: reg.full_name,
        department: reg.department || '',
        position: reg.position || '',
        checked_in: reg.checked_in === 1,
        created_at: reg.created_at,
        event_id: reg.event_id,
        event_title: reg.event_title,
        event_type: reg.event_type || 'training',
        start_date: reg.start_date || '',
        end_date: reg.end_date || '',
        location: reg.location || '',
        cert_config: certConfig,
        signatories: selectedSigs
      }
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'เกิดข้อผิดพลาด: ' + error.message });
  }
});

// --------------------------------------------------------------------------
// 5. ส่งไฟล์หน้าเว็บ (Frontend Page Routes)
// --------------------------------------------------------------------------

// หน้าหลัก และหน้าแอดมิน
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'admin.html'));
});

// หน้ารายงานชีตและแดชบอร์ด
app.get('/admin/report', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'report.html'));
});

// หน้าลงทะเบียนตามกิจกรรม
app.get('/register/:slug', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'register.html'));
});

// หน้าบัตรยืนยันการลงทะเบียน (E-Ticket)
app.get('/ticket/:code', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'ticket.html'));
});

// หน้าเกียรติบัตรออนไลน์ (Certificate)
app.get('/cert/:code', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'cert.html'));
});

// หน้า 404 อื่นๆ ย้ายไปหน้าหลัก
app.use((req, res) => {
  res.redirect('/');
});

// เริ่มทำงานของเซิร์ฟเวอร์
const server = app.listen(PORT, () => {
  console.log(`=======================================================`);
  console.log(` ระบบลงทะเบียนการเข้าอบรมและประชุม ทำงานแล้วที่:`);
  console.log(` http://localhost:${PORT}`);
  console.log(` เข้าสู่ระบบ Admin: User: ${ADMIN_USER} | Password: ${ADMIN_PASS}`);
  console.log(`=======================================================`);
});

module.exports = app;

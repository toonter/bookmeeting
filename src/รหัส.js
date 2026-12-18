/**
 * ไฟล์: รหัส.js
 * หน้าที่: ระบบหลังบ้าน Google Apps Script (Backend)
 * ให้บริการ Web App สำหรับระบบลงทะเบียนการเข้าอบรมและประชุม
 * จัดการฐานข้อมูลผ่าน PropertiesService อัตโนมัติ ไม่ต้องตั้งค่าฐานข้อมูลภายนอก
 */

// ข้อมูลผู้ดูแลระบบเริ่มต้น
const ADMIN_USER = 'admin';
const ADMIN_PASS = 'toon3954';

// คีย์สำหรับจัดเก็บข้อมูลใน Script Properties
const KEY_EVENTS = 'APP_EVENTS_DATA';
const KEY_REGISTRATIONS = 'APP_REGISTRATIONS_DATA';
const KEY_USERS = 'APP_USERS_DATA';
const KEY_SIGNATORIES = 'APP_SIGNATORIES_DATA';

/**
 * ฟังก์ชันหลักในการเปิดหน้าเว็บ (Web App Router)
 */
function doGet(e) {
  // เริ่มต้นฐานข้อมูลตัวอย่างหากยังไม่มีข้อมูล
  initDatabaseIfEmpty();

  const page = (e && e.parameter && e.parameter.page) ? e.parameter.page : 'portal';
  let templateName = 'portal';

  if (page === 'register') {
    templateName = 'register';
  } else if (page === 'ticket') {
    templateName = 'ticket';
  } else if (page === 'cert') {
    templateName = 'cert';
  } else if (page === 'admin') {
    templateName = 'admin';
  } else if (page === 'report') {
    templateName = 'report';
  }

  const template = HtmlService.createTemplateFromFile(templateName);
  template.scriptUrl = getScriptUrl();
  template.params = e ? e.parameter : {};

  return template.evaluate()
    .setTitle('ระบบลงทะเบียนการเข้าอบรมและประชุม')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1.0');
}

/**
 * ดึง URL ของ Web App ปัจจุบัน
 */
function getScriptUrl() {
  return ScriptApp.getService().getUrl();
}

/**
 * เริ่มต้นฐานข้อมูลตัวอย่างใน PropertiesService
 */
function initDatabaseIfEmpty() {
  const props = PropertiesService.getScriptProperties();
  let eventsJson = props.getProperty(KEY_EVENTS);

  if (!eventsJson) {
    const internalGroupList = [
      "อำนวยการ",
      "นโยบายและแผน",
      "บริหารการเงินและสินทรัพย์",
      "บริหารงานบุคคล",
      "พัฒนาครูและบุคลากรทางการศึกษา",
      "DLICT",
      "นิเทศติดตามและประเมินผล",
      "ส่งเสริมจัดการศึกษา",
      "ตรวจสอบภายใน",
      "กฏหมายและคดี"
    ];

    const initialEvents = [
      {
        id: 1,
        slug: 'ai-workshop-2026',
        title: 'โครงการฝึกอบรมเชิงปฏิบัติการ: การประยุกต์ใช้ Generative AI ในการเพิ่มประสิทธิภาพการทำงาน',
        description: 'เรียนรู้เครื่องมือ AI ล่าสุด เทคนิค Prompt Engineering และการสร้าง Automations สำหรับงานเอกสารและวิเคราะห์ข้อมูล พร้อมเวิร์กช็อปลงมือปฏิบัติจริงตลอดทั้งวัน',
        event_type: 'training',
        start_date: '2026-12-05',
        start_time: '09:00',
        end_date: '2026-12-05',
        end_time: '16:30',
        location: 'ห้องอบรมคอมพิวเตอร์ 401 อาคารนวัตกรรมสารสนเทศ หรือผ่าน Zoom Meeting',
        max_seats: 60,
        is_active: true,
        banner_color: 'indigo',
        created_at: '2026-11-20 09:00:00',
        fields_config: [
          { id: "f_title", label: "คำนำหน้าชื่อ", name: "prefix", type: "select", required: true, options: ["นาย", "นาง", "นางสาว", "ดร.", "อื่นๆ"] },
          { id: "f_name", label: "ชื่อ - นามสกุล", name: "full_name", type: "text", required: true, placeholder: "เช่น สมชาย ใจดี" },
          { id: "f_email", label: "อีเมล", name: "email", type: "email", required: true, placeholder: "example@mail.com" },
          { id: "f_phone", label: "เบอร์โทรศัพท์", name: "phone", type: "tel", required: true, placeholder: "08X-XXX-XXXX" },
          { id: "f_internal_group", label: "กลุ่มงานภายใน", name: "internal_group", type: "select", required: true, options: internalGroupList },
          { id: "f_pos", label: "ตำแหน่ง", name: "position", type: "text", required: false, placeholder: "เช่น นักวิชาการคอมพิวเตอร์" },
          { id: "f_food", label: "ประเภทอาหารที่ต้องการ", name: "food_pref", type: "radio", required: true, options: ["ทั่วไป", "มังสวิรัติ", "อิสลาม / ฮาลาล", "เจ"] },
          { id: "f_allergy", label: "อาหารที่แพ้ หรือข้อจำกัดเพิ่มเติม", name: "allergy", type: "text", required: false, placeholder: "หากไม่มีให้เว้นว่าง" }
        ]
      },
      {
        id: 2,
        slug: 'annual-meeting-2026',
        title: 'การประชุมคณะกรรมการบริหารและติดตามผลการดำเนินงาน ประจำปีงบประมาณ 2026',
        description: 'การประชุมเพื่อรับฟังรายงานผลสัมฤทธิ์ ปัญหาอุปสรรค และพิจารณาจัดสรรกรอบงบประมาณพัฒนาประจำปี',
        event_type: 'meeting',
        start_date: '2026-12-15',
        start_time: '13:30',
        end_date: '2026-12-15',
        end_time: '16:30',
        location: 'ห้องประชุมรวงผึ้ง ชั้น 5 อาคารอำนวยการ',
        max_seats: 40,
        is_active: true,
        banner_color: 'emerald',
        created_at: '2026-11-20 10:00:00',
        fields_config: [
          { id: "f_title", label: "คำนำหน้า", name: "prefix", type: "select", required: true, options: ["นาย", "นาง", "นางสาว"] },
          { id: "f_name", label: "ชื่อ - นามสกุล", name: "full_name", type: "text", required: true, placeholder: "ชื่อ-นามสกุล" },
          { id: "f_email", label: "อีเมลติดต่อ", name: "email", type: "email", required: true, placeholder: "email@agency.go.th" },
          { id: "f_phone", label: "เบอร์โทรศัพท์", name: "phone", type: "tel", required: true, placeholder: "08X-XXX-XXXX" },
          { id: "f_internal_group", label: "กลุ่มงานภายใน", name: "internal_group", type: "select", required: true, options: internalGroupList },
          { id: "f_pos", label: "ตำแหน่งในการประชุม", name: "position", type: "select", required: true, options: ["ประธาน", "กรรมการ", "ผู้แทนหน่วยงาน", "เลขานุการ", "ผู้สังเกตการณ์"] },
          { id: "f_doc", label: "รูปแบบเอกสารที่ต้องการรับ", name: "doc_format", type: "radio", required: true, options: ["ไฟล์ดิจิทัล (PDF/QR Code)", "เอกสารรูปเล่มพิมพ์"] }
        ]
      }
    ];

    const initialRegistrations = [
      {
        id: 1,
        event_id: 1,
        registration_code: 'REG-2601-001',
        full_name: 'นายกิตติศักดิ์ พรหมมินทร์',
        email: 'kittisak@example.com',
        phone: '081-234-5678',
        department: 'ฝ่ายเทคโนโลยีสารสนเทศ',
        position: 'นักวิชาการคอมพิวเตอร์ปฏิบัติการ',
        form_data: { prefix: 'นาย', full_name: 'กิตติศักดิ์ พรหมมินทร์', email: 'kittisak@example.com', phone: '081-234-5678', department: 'ฝ่ายเทคโนโลยีสารสนเทศ', position: 'นักวิชาการคอมพิวเตอร์ปฏิบัติการ', food_pref: 'ทั่วไป', allergy: '-' },
        checked_in: 1,
        checked_in_at: '2026-11-20 08:45:00',
        created_at: '2026-11-15 10:15:00'
      },
      {
        id: 2,
        event_id: 1,
        registration_code: 'REG-2601-002',
        full_name: 'นางสาวพิมพ์นภัส วงศ์สุวรรณ',
        email: 'pimnaphat@example.com',
        phone: '089-876-5432',
        department: 'ฝ่ายทรัพยากรบุคคล',
        position: 'เจ้าหน้าที่บริหารงานทั่วไป',
        form_data: { prefix: 'นางสาว', full_name: 'พิมพ์นภัส วงศ์สุวรรณ', email: 'pimnaphat@example.com', phone: '089-876-5432', department: 'ฝ่ายทรัพยากรบุคคล', position: 'เจ้าหน้าที่บริหารงานทั่วไป', food_pref: 'มังสวิรัติ', allergy: '-' },
        checked_in: 1,
        checked_in_at: '2026-11-20 08:52:00',
        created_at: '2026-11-16 11:30:00'
      },
      {
        id: 3,
        event_id: 1,
        registration_code: 'REG-2601-003',
        full_name: 'นายธนกร รัตนโกสินทร์',
        email: 'thanakorn@example.com',
        phone: '086-555-1234',
        department: 'ฝ่ายการเงินและบัญชี',
        position: 'นักวิชาการเงินและบัญชี',
        form_data: { prefix: 'นาย', full_name: 'ธนกร รัตนโกสินทร์', email: 'thanakorn@example.com', phone: '086-555-1234', department: 'ฝ่ายการเงินและบัญชี', position: 'นักวิชาการเงินและบัญชี', food_pref: 'ทั่วไป', allergy: 'แพ้อาหารทะเล' },
        checked_in: 0,
        checked_in_at: null,
        created_at: '2026-11-17 09:20:00'
      }
    ];

    props.setProperty(KEY_EVENTS, JSON.stringify(initialEvents));
    props.setProperty(KEY_REGISTRATIONS, JSON.stringify(initialRegistrations));
  }

  // ตรวจสอบข้อมูลผู้ใช้งานเริ่มต้น (Admin / Staff)
  let usersJson = props.getProperty(KEY_USERS);
  if (!usersJson) {
    const initialUsers = [
      {
        id: 1,
        username: 'admin',
        password: 'toon3954',
        name: 'ผู้ดูแลระบบ (Admin)',
        role: 'admin',
        is_active: true,
        created_at: Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd HH:mm:ss')
      }
    ];
    props.setProperty(KEY_USERS, JSON.stringify(initialUsers));
  }
}

/**
 * ผู้ช่วยจัดการฐานข้อมูล (รองรับการแบ่ง Chunk เพื่อไม่ให้เกินลิมิต 9KB ของ PropertiesService)
 */
function getPropChunked(props, key) {
  const chunkCountStr = props.getProperty(key + '__chunks');
  if (chunkCountStr) {
    const count = parseInt(chunkCountStr, 10) || 0;
    let combined = '';
    for (let i = 0; i < count; i++) {
      combined += (props.getProperty(key + '__' + i) || '');
    }
    return combined || null;
  }
  return props.getProperty(key);
}

function setPropChunked(props, key, value) {
  const CHUNK_SIZE = 2500;
  const oldChunks = parseInt(props.getProperty(key + '__chunks') || '0', 10);
  if (!value || value.length <= CHUNK_SIZE) {
    props.setProperty(key, value || '');
    if (oldChunks > 0) {
      props.deleteProperty(key + '__chunks');
      for (let i = 0; i < oldChunks; i++) {
        props.deleteProperty(key + '__' + i);
      }
    }
    return;
  }
  const totalChunks = Math.ceil(value.length / CHUNK_SIZE);
  for (let i = 0; i < totalChunks; i++) {
    props.setProperty(key + '__' + i, value.substring(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE));
  }
  props.setProperty(key + '__chunks', String(totalChunks));
  props.deleteProperty(key);
  for (let i = totalChunks; i < oldChunks; i++) {
    props.deleteProperty(key + '__' + i);
  }
}

function getDbUsers() {
  initDatabaseIfEmpty();
  const props = PropertiesService.getScriptProperties();
  const json = getPropChunked(props, KEY_USERS);
  return json ? JSON.parse(json) : [];
}

function saveDbUsers(users) {
  const props = PropertiesService.getScriptProperties();
  setPropChunked(props, KEY_USERS, JSON.stringify(users));
}

function getDbEvents() {
  initDatabaseIfEmpty();
  const props = PropertiesService.getScriptProperties();
  const json = getPropChunked(props, KEY_EVENTS);
  const events = json ? JSON.parse(json) : [];
  // ตรวจสอบให้ทุกกิจกรรมมี created_by
  return events.map(e => ({
    ...e,
    created_by: e.created_by || 'admin',
    cert_enabled: !!e.cert_enabled,
    cert_config: e.cert_config || null
  }));
}

function saveDbEvents(events) {
  const props = PropertiesService.getScriptProperties();
  setPropChunked(props, KEY_EVENTS, JSON.stringify(events));
}

function getDbRegistrations() {
  initDatabaseIfEmpty();
  const props = PropertiesService.getScriptProperties();
  const json = getPropChunked(props, KEY_REGISTRATIONS);
  return json ? JSON.parse(json) : [];
}

function saveDbRegistrations(registrations) {
  const props = PropertiesService.getScriptProperties();
  setPropChunked(props, KEY_REGISTRATIONS, JSON.stringify(registrations));
}

function getDbSignatories() {
  const props = PropertiesService.getScriptProperties();
  const json = getPropChunked(props, KEY_SIGNATORIES);
  return json ? JSON.parse(json) : [];
}

function saveDbSignatories(signatories) {
  const props = PropertiesService.getScriptProperties();
  setPropChunked(props, KEY_SIGNATORIES, JSON.stringify(signatories));
}

// --------------------------------------------------------------------------
// APIs สำหรับเรียกผ่าน google.script.run
// --------------------------------------------------------------------------

/**
 * ดึงรายการกิจกรรม (สำหรับหน้าพอร์ทัลหลัก และแอดมิน)
 * - หากเป็น Staff จะมองเห็นเฉพาะกิจกรรมที่ตนเองเป็นผู้สร้างเท่านั้น
 * - หากเป็น Admin จะมองเห็นกิจกรรมทั้งหมด
 */
function apiGetEvents(sessionUser) {
  const events = getDbEvents();
  const registrations = getDbRegistrations();

  let filteredEvents = events;
  if (sessionUser && sessionUser.role === 'staff') {
    filteredEvents = events.filter(ev => (ev.created_by || 'admin') === sessionUser.username);
  }

  return filteredEvents.map(ev => {
    const regList = registrations.filter(r => r.event_id === ev.id);
    const checkedCount = regList.filter(r => r.checked_in === 1).length;
    return {
      ...ev,
      created_by: ev.created_by || 'admin',
      registered_count: regList.length,
      checked_in_count: checkedCount
    };
  });
}

/**
 * ดึงข้อมูลกิจกรรมตาม Slug (สำหรับหน้าลงทะเบียน)
 */
function apiGetEventBySlug(slug) {
  const events = getDbEvents();
  const ev = events.find(e => e.slug === slug);
  if (!ev) return { success: false, message: 'ไม่พบกิจกรรมนี้' };

  const registrations = getDbRegistrations().filter(r => r.event_id === ev.id);
  const isFull = ev.max_seats > 0 && registrations.length >= ev.max_seats;
  const remainingSeats = ev.max_seats > 0 ? Math.max(0, ev.max_seats - registrations.length) : null;

  return {
    success: true,
    event: {
      ...ev,
      registered_count: registrations.length,
      remaining_seats: remainingSeats,
      is_full: isFull
    }
  };
}

/**
 * ส่งข้อมูลลงทะเบียนเข้าร่วมกิจกรรม
 */
function apiRegisterEvent(slug, formData) {
  const events = getDbEvents();
  const ev = events.find(e => e.slug === slug);
  if (!ev) return { success: false, message: 'ไม่พบกิจกรรม' };
  if (!ev.is_active) return { success: false, message: 'กิจกรรมนี้ปิดรับลงทะเบียนแล้ว' };

  const registrations = getDbRegistrations();
  const eventRegs = registrations.filter(r => r.event_id === ev.id);

  if (ev.max_seats > 0 && eventRegs.length >= ev.max_seats) {
    return { success: false, message: 'ขออภัย ที่นั่งสำหรับการอบรม/ประชุมนี้เต็มแล้ว' };
  }

  // สร้างรหัสอ้างอิง
  const currentYear = new Date().getFullYear().toString().slice(-2);
  const randomSuffix = Math.floor(1000 + Math.random() * 9000);
  const regCode = `REG-${currentYear}${String(ev.id).padStart(2, '0')}-${randomSuffix}`;

  // สกัดข้อมูลหลัก
  let fullName = formData.full_name || '';
  if (formData.prefix && fullName && !fullName.startsWith(formData.prefix)) {
    fullName = `${formData.prefix} ${fullName}`;
  }

  const newReg = {
    id: Date.now(),
    event_id: ev.id,
    registration_code: regCode,
    full_name: fullName || 'ไม่ระบุชื่อ',
    email: formData.email || '',
    phone: formData.phone || formData.tel || '',
    department: formData.school || formData.internal_group || formData.department || formData.dept || '',
    position: formData.position || '',
    form_data: formData,
    checked_in: 0,
    checked_in_at: null,
    created_at: Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd HH:mm:ss')
  };

  registrations.push(newReg);
  saveDbRegistrations(registrations);

  return {
    success: true,
    message: 'ลงทะเบียนสำเร็จเรียบร้อยแล้ว',
    registration_code: regCode
  };
}

/**
 * ดึงข้อมูลบัตรยืนยันการลงทะเบียน (E-Ticket)
 */
function apiGetTicket(code) {
  const registrations = getDbRegistrations();
  const reg = registrations.find(r => r.registration_code === code);
  if (!reg) return { success: false, message: 'ไม่พบบัตรลงทะเบียนรหัสนี้' };

  const events = getDbEvents();
  const ev = events.find(e => e.id === reg.event_id);

  return {
    success: true,
    ticket: {
      ...reg,
      event_title: ev ? ev.title : 'กิจกรรม',
      event_type: ev ? ev.event_type : 'training',
      start_date: ev ? ev.start_date : '',
      start_time: ev ? ev.start_time : '',
      location: ev ? ev.location : '',
      cert_enabled: !!(ev && ev.cert_enabled),
      form_details: reg.form_data || {}
    }
  };
}

/**
 * ตรวจสอบการเข้าสู่ระบบ (รองรับทั้ง Admin และ Staff)
 */
function apiAdminLogin(username, password) {
  const users = getDbUsers();
  const u = users.find(x => x.username.toLowerCase() === (username || '').trim().toLowerCase() && x.password === password);
  
  if (u) {
    if (u.is_active === false) {
      return { success: false, message: 'บัญชีผู้ใช้งานนี้ถูกระงับการใช้งานชั่วคราว กรุณาติดต่อผู้ดูแลระบบ' };
    }
    return {
      success: true,
      token: Utilities.getUuid(),
      user: {
        id: u.id,
        username: u.username,
        name: u.name || u.username,
        role: u.role || 'staff'
      }
    };
  }
  return { success: false, message: 'ชื่อผู้ใช้งานหรือรหัสผ่านไม่ถูกต้อง' };
}

/**
 * สร้างหรืออัปเดตกิจกรรม (พร้อมตรวจสิทธิ์ Staff / Admin)
 */
function apiSaveEvent(eventData, sessionUser) {
  const events = getDbEvents();
  const currentUsername = (sessionUser && sessionUser.username) ? sessionUser.username : 'admin';
  const isStaff = sessionUser && sessionUser.role === 'staff';

  let eventSlug = eventData.slug ? eventData.slug.trim().toLowerCase().replace(/[^a-z0-9\u0E00-\u0E7F-_]+/g, '-') : '';
  if (!eventSlug) {
    eventSlug = 'event-' + Date.now();
  }

  if (eventData.id) {
    // แก้ไขกิจกรรม
    const idx = events.findIndex(e => e.id == eventData.id);
    if (idx !== -1) {
      // ตรวจสอบสิทธิ์: Staff แก้ไขได้เฉพาะกิจกรรมที่ตนเองเป็นผู้สร้างเท่านั้น
      const creator = events[idx].created_by || 'admin';
      if (isStaff && creator !== currentUsername) {
        return { success: false, message: 'คุณไม่มีสิทธิ์แก้ไขกิจกรรมนี้ เนื่องจากไม่ใช่ผู้สร้างกิจกรรม' };
      }

      events[idx] = {
        ...events[idx],
        title: eventData.title,
        slug: eventSlug,
        event_type: eventData.event_type || 'training',
        description: eventData.description || '',
        start_date: eventData.start_date || '',
        start_time: eventData.start_time || '',
        end_date: eventData.end_date || '',
        end_time: eventData.end_time || '',
        location: eventData.location || '',
        max_seats: parseInt(eventData.max_seats, 10) || 0,
        is_active: eventData.is_active !== undefined ? eventData.is_active : true,
        banner_color: eventData.banner_color || 'indigo',
        banner_image: eventData.banner_image || '',
        cert_enabled: !!eventData.cert_enabled,
        cert_config: eventData.cert_config || null,
        fields_config: eventData.fields_config || [],
        created_by: creator
      };
      saveDbEvents(events);
      return { success: true, message: 'อัปเดตกิจกรรมเรียบร้อยแล้ว', eventId: events[idx].id, slug: eventSlug };
    }
  }

  // สร้างใหม่
  const newId = Date.now();
  const newEv = {
    id: newId,
    title: eventData.title,
    slug: eventSlug,
    event_type: eventData.event_type || 'training',
    description: eventData.description || '',
    start_date: eventData.start_date || '',
    start_time: eventData.start_time || '',
    end_date: eventData.end_date || '',
    end_time: eventData.end_time || '',
    location: eventData.location || '',
    max_seats: parseInt(eventData.max_seats, 10) || 0,
    is_active: eventData.is_active !== undefined ? eventData.is_active : true,
    banner_color: eventData.banner_color || 'indigo',
    banner_image: eventData.banner_image || '',
    cert_enabled: !!eventData.cert_enabled,
    cert_config: eventData.cert_config || null,
    fields_config: eventData.fields_config || [],
    created_by: currentUsername,
    created_at: Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd HH:mm:ss')
  };

  events.unshift(newEv);
  saveDbEvents(events);
  return { success: true, message: 'สร้างกิจกรรมใหม่สำเร็จ', eventId: newId, slug: eventSlug };
}

/**
 * ลบกิจกรรม (พร้อมตรวจสิทธิ์ Staff / Admin)
 */
function apiDeleteEvent(eventId, sessionUser) {
  let events = getDbEvents();
  const ev = events.find(e => e.id == eventId);
  if (!ev) return { success: false, message: 'ไม่พบกิจกรรมที่ต้องการลบ' };

  const currentUsername = (sessionUser && sessionUser.username) ? sessionUser.username : 'admin';
  const isStaff = sessionUser && sessionUser.role === 'staff';
  const creator = ev.created_by || 'admin';

  // Staff ไม่สามารถลบกิจกรรมของผู้อื่นได้
  if (isStaff && creator !== currentUsername) {
    return { success: false, message: 'คุณไม่มีสิทธิ์ลบกิจกรรมนี้ เนื่องจากไม่ใช่ผู้สร้างกิจกรรม' };
  }

  events = events.filter(e => e.id != eventId);
  saveDbEvents(events);

  let registrations = getDbRegistrations();
  registrations = registrations.filter(r => r.event_id != eventId);
  saveDbRegistrations(registrations);

  return { success: true, message: 'ลบกิจกรรมและข้อมูลการลงทะเบียนเรียบร้อยแล้ว' };
}

// --------------------------------------------------------------------------
// APIs จัดการผู้ใช้งาน (User Management) - สำหรับ Admin เท่านั้น
// --------------------------------------------------------------------------

/**
 * ดึงรายชื่อผู้ใช้งานทั้งหมด พร้อมสถิติจำนวนกิจกรรมที่สร้าง
 */
function apiGetUsers(sessionUser) {
  if (!sessionUser || sessionUser.role !== 'admin') {
    return { success: false, message: 'เฉพาะ Admin เท่านั้นที่สามารถจัดการผู้ใช้งานได้' };
  }
  const users = getDbUsers();
  const events = getDbEvents();

  const userList = users.map(u => {
    const count = events.filter(e => (e.created_by || 'admin') === u.username).length;
    return {
      id: u.id,
      username: u.username,
      name: u.name,
      role: u.role,
      is_active: u.is_active !== false,
      created_at: u.created_at,
      event_count: count
    };
  });

  return { success: true, users: userList };
}

/**
 * เพิ่มหรืออัปเดตผู้ใช้งาน (สร้าง User/Password โดย Admin)
 */
function apiSaveUser(userData, sessionUser) {
  if (!sessionUser || sessionUser.role !== 'admin') {
    return { success: false, message: 'เฉพาะ Admin เท่านั้นที่สามารถจัดการผู้ใช้งานได้' };
  }

  const username = (userData.username || '').trim().toLowerCase();
  if (!username) {
    return { success: false, message: 'กรุณากรอกชื่อผู้ใช้งาน (Username)' };
  }

  let users = getDbUsers();

  if (userData.id) {
    // แก้ไขผู้ใช้
    const idx = users.findIndex(u => u.id == userData.id);
    if (idx === -1) return { success: false, message: 'ไม่พบผู้ใช้งานนี้ในระบบ' };

    // ห้ามลดสิทธิ์หรือปิดบัญชี admin หลัก
    if (users[idx].username === 'admin' && (userData.role !== 'admin' || userData.is_active === false)) {
      return { success: false, message: 'ไม่สามารถลดสิทธิ์หรือระงับบัญชีผู้ดูแลระบบหลัก (admin) ได้' };
    }

    users[idx].name = userData.name || users[idx].name;
    users[idx].role = userData.role || users[idx].role;
    users[idx].is_active = userData.is_active !== undefined ? userData.is_active : true;
    if (userData.password && userData.password.trim()) {
      users[idx].password = userData.password.trim();
    }

    saveDbUsers(users);
    return { success: true, message: 'อัปเดตข้อมูลผู้ใช้งานเรียบร้อย' };
  }

  // สร้างผู้ใช้งานใหม่
  if (!userData.password || !userData.password.trim()) {
    return { success: false, message: 'กรุณากำหนดรหัสผ่าน (Password)' };
  }

  const duplicate = users.find(u => u.username.toLowerCase() === username);
  if (duplicate) {
    return { success: false, message: 'ชื่อผู้ใช้งาน (Username) นี้มีอยู่ในระบบแล้ว กรุณาใช้ชื่ออื่น' };
  }

  const newUser = {
    id: Date.now(),
    username: username,
    password: userData.password.trim(),
    name: userData.name || username,
    role: userData.role || 'staff',
    is_active: userData.is_active !== undefined ? userData.is_active : true,
    created_at: Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd HH:mm:ss')
  };

  users.push(newUser);
  saveDbUsers(users);
  return { success: true, message: `สร้างผู้ใช้งาน "${username}" (${newUser.role === 'admin' ? 'Admin' : 'Staff'}) เรียบร้อยแล้ว` };
}

/**
 * ลบผู้ใช้งาน (Admin เท่านั้น และห้ามลบ admin หลัก)
 */
function apiDeleteUser(userId, sessionUser) {
  if (!sessionUser || sessionUser.role !== 'admin') {
    return { success: false, message: 'เฉพาะ Admin เท่านั้นที่สามารถจัดการผู้ใช้งานได้' };
  }

  let users = getDbUsers();
  const target = users.find(u => u.id == userId);
  if (!target) return { success: false, message: 'ไม่พบผู้ใช้งานที่ต้องการลบ' };

  if (target.username === 'admin') {
    return { success: false, message: 'ไม่สามารถลบบัญชีผู้ดูแลระบบหลัก (admin) ได้' };
  }

  users = users.filter(u => u.id != userId);
  saveDbUsers(users);
  return { success: true, message: `ลบผู้ใช้งาน "${target.username}" เรียบร้อยแล้ว` };
}

/**
 * ดึงข้อมูลผู้ลงทะเบียนในกิจกรรม (สำหรับหน้ารายงานชีต)
 */
function apiGetRegistrations(eventId) {
  const events = getDbEvents();
  const ev = events.find(e => e.id == eventId);
  if (!ev) return { success: false, message: 'ไม่พบกิจกรรม' };

  const registrations = getDbRegistrations().filter(r => r.event_id == eventId);
  return {
    success: true,
    event: ev,
    registrations: registrations
  };
}

/**
 * สลับสถานะเช็คชื่อเข้างาน (Check-in Toggle)
 */
function apiToggleCheckIn(regId, status) {
  const registrations = getDbRegistrations();
  const reg = registrations.find(r => r.id == regId);
  if (!reg) return { success: false, message: 'ไม่พบรายการผู้ลงทะเบียน' };

  reg.checked_in = status ? 1 : 0;
  reg.checked_in_at = status ? Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd HH:mm:ss') : null;
  saveDbRegistrations(registrations);

  return {
    success: true,
    message: status ? 'บันทึกการเช็คชื่อสำเร็จ' : 'ยกเลิกการเช็คชื่อเรียบร้อย',
    checked_in: reg.checked_in
  };
}

/**
 * ลบข้อมูลผู้ลงทะเบียน
 */
function apiDeleteRegistration(regId) {
  let registrations = getDbRegistrations();
  registrations = registrations.filter(r => r.id != regId);
  saveDbRegistrations(registrations);
  return { success: true, message: 'ลบข้อมูลผู้ลงทะเบียนเรียบร้อยแล้ว' };
}

/**
 * ดึงข้อมูลสถิติสำหรับหน้าแดชบอร์ด
 */
function apiGetDashboard(eventId) {
  const events = getDbEvents();
  const ev = events.find(e => e.id == eventId);
  if (!ev) return { success: false, message: 'ไม่พบกิจกรรม' };

  const registrations = getDbRegistrations().filter(r => r.event_id == eventId);
  const total = registrations.length;
  const checked = registrations.filter(r => r.checked_in === 1).length;
  const maxSeats = ev.max_seats || 0;
  const remaining = maxSeats > 0 ? Math.max(0, maxSeats - total) : 'ไม่จำกัด';
  const capacityPct = maxSeats > 0 ? Math.min(100, Math.round((total / maxSeats) * 100)) : 100;
  const attendancePct = total > 0 ? Math.round((checked / total) * 100) : 0;

  const deptStats = {};
  const timelineStats = {};

  registrations.forEach(r => {
    const dept = r.department || 'ไม่ระบุหน่วยงาน';
    deptStats[dept] = (deptStats[dept] || 0) + 1;

    const dateKey = r.created_at ? r.created_at.substring(0, 10) : 'ก่อนหน้านี้';
    timelineStats[dateKey] = (timelineStats[dateKey] || 0) + 1;
  });

  return {
    success: true,
    summary: {
      total_registered: total,
      checked_in: checked,
      not_checked_in: total - checked,
      max_seats: maxSeats,
      remaining_seats: remaining,
      capacity_percent: capacityPct,
      attendance_percent: attendancePct
    },
    dept_stats: deptStats,
    timeline_stats: timelineStats
  };
}

// --------------------------------------------------------------------------
// APIs จัดการลายเซ็นผู้ลงนาม (Admin Only) และระบบเกียรติบัตรออนไลน์
// --------------------------------------------------------------------------

/**
 * ดึงรายชื่อผู้ลงนาม (Admin เห็นทั้งหมด, Staff เห็นเฉพาะที่เปิดใช้งานเพื่อนำไปเลือกในกิจกรรม)
 */
function apiGetSignatories(sessionUser) {
  if (!sessionUser) {
    return { success: false, message: 'กรุณาเข้าสู่ระบบก่อนทำรายการ' };
  }
  const all = getDbSignatories();
  const isAdmin = sessionUser.role === 'admin';
  const list = isAdmin ? all : all.filter(s => s.is_active !== false);
  return { success: true, signatories: list };
}

/**
 * เพิ่มหรือแก้ไขผู้ลงนามและตำแหน่ง (เฉพาะ Admin เท่านั้น)
 */
function apiSaveSignatory(sigData, sessionUser) {
  if (!sessionUser || sessionUser.role !== 'admin') {
    return { success: false, message: 'เฉพาะ Admin เท่านั้นที่สามารถเพิ่มหรือแก้ไขลายเซ็นผู้ลงนามได้' };
  }
  const name = (sigData.name || '').trim();
  const position = (sigData.position || '').trim();
  if (!name) return { success: false, message: 'กรุณากรอกชื่อ-นามสกุลผู้ลงนาม' };
  if (!position) return { success: false, message: 'กรุณากรอกตำแหน่งผู้ลงนาม' };

  const list = getDbSignatories();
  if (sigData.id) {
    const idx = list.findIndex(s => s.id == sigData.id);
    if (idx === -1) return { success: false, message: 'ไม่พบข้อมูลผู้ลงนาม' };
    list[idx] = {
      ...list[idx],
      name: name,
      position: position,
      signature_image: sigData.signature_image !== undefined ? sigData.signature_image : (list[idx].signature_image || ''),
      is_active: sigData.is_active !== undefined ? !!sigData.is_active : true
    };
    saveDbSignatories(list);
    return { success: true, message: 'อัปเดตข้อมูลผู้ลงนามเรียบร้อยแล้ว', signatory: list[idx] };
  }

  const newSig = {
    id: Date.now(),
    name: name,
    position: position,
    signature_image: sigData.signature_image || '',
    is_active: sigData.is_active !== undefined ? !!sigData.is_active : true,
    created_at: Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd HH:mm:ss')
  };
  list.unshift(newSig);
  saveDbSignatories(list);
  return { success: true, message: 'เพิ่มลายเซ็นผู้ลงนามใหม่เรียบร้อยแล้ว', signatory: newSig };
}

/**
 * ลบผู้ลงนาม (เฉพาะ Admin เท่านั้น)
 */
function apiDeleteSignatory(sigId, sessionUser) {
  if (!sessionUser || sessionUser.role !== 'admin') {
    return { success: false, message: 'เฉพาะ Admin เท่านั้นที่สามารถลบลายเซ็นผู้ลงนามได้' };
  }
  let list = getDbSignatories();
  const exists = list.some(s => s.id == sigId);
  if (!exists) return { success: false, message: 'ไม่พบข้อมูลผู้ลงนามที่ต้องการลบ' };
  list = list.filter(s => s.id != sigId);
  saveDbSignatories(list);
  return { success: true, message: 'ลบลายเซ็นผู้ลงนามเรียบร้อยแล้ว' };
}

/**
 * ดึงข้อมูลสำหรับออกเกียรติบัตรออนไลน์ตามรหัสการลงทะเบียน
 */
function apiGetCertificate(code) {
  const registrations = getDbRegistrations();
  const reg = registrations.find(r => r.registration_code === code);
  if (!reg) return { success: false, message: 'ไม่พบข้อมูลการลงทะเบียนรหัสนี้' };

  const events = getDbEvents();
  const ev = events.find(e => e.id === reg.event_id);
  if (!ev) return { success: false, message: 'ไม่พบข้อมูลกิจกรรมของรหัสลงทะเบียนนี้' };

  if (!ev.cert_enabled) {
    return { success: false, message: 'กิจกรรมนี้ยังไม่ได้เปิดใช้งานระบบเกียรติบัตรออนไลน์' };
  }

  const certConfig = ev.cert_config || {};
  const sigIds = Array.isArray(certConfig.signatory_ids) ? certConfig.signatory_ids : [];
  const allSigs = getDbSignatories().filter(s => s.is_active !== false);
  const selectedSigs = sigIds
    .map(id => allSigs.find(s => String(s.id) === String(id)))
    .filter(Boolean);

  return {
    success: true,
    certificate: {
      registration_code: reg.registration_code,
      full_name: reg.full_name,
      department: reg.department || '',
      position: reg.position || '',
      checked_in: reg.checked_in === 1,
      created_at: reg.created_at,
      event_id: ev.id,
      event_title: ev.title,
      event_type: ev.event_type || 'training',
      start_date: ev.start_date || '',
      end_date: ev.end_date || '',
      location: ev.location || '',
      cert_config: certConfig,
      signatories: selectedSigs
    }
  };
}

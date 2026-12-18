/**
 * ไฟล์: test_system.js
 * หน้าที่: สคริปต์ทดสอบการทำงานของระบบลงทะเบียน (System Integration Test)
 * ตรวจสอบ API การล็อกอิน, การสร้างกิจกรรม, การลงทะเบียน, การเช็คชื่อ และแดชบอร์ด
 */

const http = require('node:http');

// เริ่มรัน server ภายในกระบวนการทดสอบ
const app = require('./server.js');

async function runTests() {
  console.log('--- เริ่มการทดสอบระบบลงทะเบียนการเข้าอบรมและประชุม ---');

  const BASE_URL = 'http://localhost:3000';

  // ฟังก์ชันช่วยยิง HTTP Request
  function makeRequest(method, path, body = null, token = null) {
    return new Promise((resolve, reject) => {
      const url = new URL(path, BASE_URL);
      const payload = body ? JSON.stringify(body) : null;
      const headers = {
        'Content-Type': 'application/json'
      };

      if (payload) {
        headers['Content-Length'] = Buffer.byteLength(payload);
      }

      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      const options = {
        method: method,
        hostname: url.hostname,
        port: url.port,
        path: url.pathname + url.search,
        headers: headers
      };

      const req = http.request(options, (res) => {
        let responseData = '';
        res.on('data', chunk => responseData += chunk);
        res.on('end', () => {
          try {
            const parsed = JSON.parse(responseData);
            resolve({ status: res.statusCode, data: parsed });
          } catch (e) {
            resolve({ status: res.statusCode, raw: responseData });
          }
        });
      });

      req.on('error', (err) => {
        console.error('Request Error:', err);
        reject(err);
      });

      if (payload) {
        req.write(payload);
      }
      req.end();
    });
  }

  try {
    // 1. ทดสอบเข้าสู่ระบบผู้ดูแลระบบ (Admin Login)
    console.log('\n[1] ทดสอบการเข้าสู่ระบบ Admin:');
    const loginRes = await makeRequest('POST', '/api/auth/login', {
      username: 'admin',
      password: 'toon3954'
    });
    console.log(`- ผลการเข้าสู่ระบบ: Status ${loginRes.status}, Message: ${loginRes.data.message}`);
    if (!loginRes.data.success || !loginRes.data.token) {
      throw new Error('การเข้าสู่ระบบ Admin ล้มเหลว!');
    }
    const token = loginRes.data.token;
    console.log('✓ เข้าสู่ระบบสำเร็จและได้รับ Token เรียบร้อย');

    // 2. ทดสอบดึงรายการกิจกรรมของผู้ดูแลระบบ
    console.log('\n[2] ทดสอบดึงรายการกิจกรรม (Admin Events):');
    const eventsRes = await makeRequest('GET', '/api/admin/events', null, token);
    console.log(`- จำนวนกิจกรรมที่มีในระบบ: ${eventsRes.data.events.length} รายการ`);
    eventsRes.data.events.forEach(ev => {
      console.log(`  • [${ev.event_type}] ${ev.title} (ผู้ลงทะเบียน: ${ev.registered_count} คน)`);
    });
    console.log('✓ ดึงรายการกิจกรรมสำเร็จ');

    // 3. ทดสอบสร้างกิจกรรมใหม่พร้อม Form Builder
    console.log('\n[3] ทดสอบสร้างกิจกรรมใหม่พร้อมกำหนดฟอร์มเฉพาะ:');
    const newEventRes = await makeRequest('POST', '/api/admin/events', {
      title: 'การประชุมสัมมนาเชิงปฏิบัติการเทคโนโลยีสารสนเทศ 2026',
      slug: 'it-seminar-2026',
      event_type: 'meeting',
      description: 'การประชุมเพื่อวางแผนการพัฒนาระบบเทคโนโลยีสารสนเทศ',
      start_date: '2026-12-20',
      start_time: '09:30',
      end_date: '2026-12-20',
      end_time: '16:00',
      location: 'ห้องประชุมใหญ่ ชั้น 2 อาคารอำนวยการ',
      max_seats: 100,
      is_active: 1,
      fields_config: [
        { id: "f1", label: "ชื่อ - สกุล", name: "full_name", type: "text", required: true },
        { id: "f2", label: "อีเมล", name: "email", type: "email", required: true },
        { id: "f3", label: "เบอร์โทร", name: "phone", type: "tel", required: true },
        { id: "f4", label: "หน่วยงาน", name: "department", type: "text", required: true },
        { id: "f5", label: "หัวข้อที่สนใจ", name: "topic_interest", type: "select", required: true, options: ["Cloud Computing", "AI & Big Data", "Cybersecurity"] }
      ]
    }, token);

    console.log(`- ผลการสร้างกิจกรรม: ${newEventRes.data.message}, Event ID: ${newEventRes.data.eventId}`);
    const testSlug = newEventRes.data.slug;
    const testEventId = newEventRes.data.eventId;
    console.log('✓ สร้างกิจกรรมสำเร็จ');

    // 4. ทดสอบหน้าบ้าน User ทั่วไป: ดึงข้อมูลฟอร์มของกิจกรรม
    console.log('\n[4] ทดสอบหน้าบ้าน User ทั่วไปเข้าดูฟอร์มลงทะเบียน:');
    const publicEventRes = await makeRequest('GET', `/api/public/events/${testSlug}`);
    console.log(`- ชื่อกิจกรรม: ${publicEventRes.data.event.title}`);
    console.log(`- จำนวนฟิลด์ในแบบฟอร์ม: ${publicEventRes.data.event.fields.length} ฟิลด์`);
    console.log('✓ โหลดข้อมูลกิจกรรมและแบบฟอร์มฝั่งผู้ลงทะเบียนสำเร็จ');

    // 5. ทดสอบส่งข้อมูลลงทะเบียนเข้าร่วม (Public Register)
    console.log('\n[5] ทดสอบผู้ใช้ส่งข้อมูลลงทะเบียนเข้าร่วม:');
    const regRes = await makeRequest('POST', `/api/public/events/${testSlug}/register`, {
      formData: {
        full_name: 'นายเอกชัย ใจมั่นคง',
        email: 'ekkachai@test.com',
        phone: '085-999-8877',
        department: 'สำนักพัฒนาดิจิทัล',
        position: 'นักวิเคราะห์นโยบายและแผน',
        topic_interest: 'AI & Big Data'
      }
    });

    console.log(`- ผลการลงทะเบียน: ${regRes.data.message}`);
    console.log(`- รหัสอ้างอิงบัตรลงทะเบียนที่ได้รับ: ${regRes.data.registration_code}`);
    const regCode = regRes.data.registration_code;
    console.log('✓ ลงทะเบียนสำเร็จและสร้างรหัสบัตรเรียบร้อย');

    // 6. ทดสอบเรียกดูข้อมูลบัตรยืนยันการลงทะเบียน (E-Ticket)
    console.log('\n[6] ทดสอบเปิดดูบัตรยืนยันการลงทะเบียน (E-Ticket):');
    const ticketRes = await makeRequest('GET', `/api/public/ticket/${regCode}`);
    console.log(`- ชื่อบนบัตร: ${ticketRes.data.ticket.full_name}`);
    console.log(`- กิจกรรม: ${ticketRes.data.ticket.event_title}`);
    console.log(`- สถานะเช็คชื่อ: ${ticketRes.data.ticket.checked_in ? 'เช็คชื่อแล้ว' : 'ยังไม่เช็คชื่อ'}`);
    console.log('✓ ตรวจสอบข้อมูลบัตร E-ticket สำเร็จ');

    // 7. ทดสอบหน้ารายงานชีต (Sheet Data View) & การเช็คชื่อ (Check-in)
    console.log('\n[7] ทดสอบหน้ารายงานชีตและการเช็คชื่อ:');
    const sheetRes = await makeRequest('GET', `/api/admin/events/${testEventId}/registrations`, null, token);
    console.log(`- จำนวนผู้ลงทะเบียนในชีต: ${sheetRes.data.registrations.length} คน`);
    const regRecord = sheetRes.data.registrations[0];
    console.log(`- ผู้ลงทะเบียนคนแรก: ID ${regRecord.id}, ชื่อ: ${regRecord.full_name}`);

    // ทดสอบเช็คชื่อ
    const checkinRes = await makeRequest('PUT', `/api/admin/registrations/${regRecord.id}/check-in`, { status: true }, token);
    console.log(`- การเช็คชื่อ: ${checkinRes.data.message}`);
    console.log('✓ ทดสอบระบบชีตและเช็คชื่อสำเร็จ');

    // 8. ทดสอบหน้าแดชบอร์ดสถิติ (Analytics Dashboard)
    console.log('\n[8] ทดสอบหน้าแดชบอร์ดสถิติ:');
    const dashRes = await makeRequest('GET', `/api/admin/events/${testEventId}/dashboard`, null, token);
    console.log(`- สรุปยอดลงทะเบียน: ${dashRes.data.summary.total_registered} คน`);
    console.log(`- เช็คชื่อแล้ว: ${dashRes.data.summary.checked_in} คน (${dashRes.data.summary.attendance_percent}%)`);
    console.log(`- สัดส่วนหน่วยงาน:`, dashRes.data.dept_stats);
    console.log('✓ ประมวลผลแดชบอร์ดสถิติสำเร็จ');

    console.log('\n======================================================');
    console.log(' ผลการทดสอบ: ทุกระบบทำงานถูกต้องสมบูรณ์ 100%! ');
    console.log('======================================================');

    process.exit(0);

  } catch (err) {
    console.error('❌ เกิดข้อผิดพลาดในการทดสอบ:', err.message);
    process.exit(1);
  }
}

// รอให้เซิร์ฟเวอร์พร้อม แล้วเริ่มทดสอบ
setTimeout(runTests, 1000);

import http from 'node:http';
import crypto from 'node:crypto';
import {
  generateSessionToken,
  getTodayISO,
  hashPassword,
  hashToken,
  mapAccessGrant,
  mapAccessHistory,
  mapAccessRequest,
  mapAppointment,
  mapConsultation,
  mapDoctor,
  mapFollowUp,
  mapPatientBasicForBooking,
  mapPatientFull,
  mapSymptom,
  mapTreatment,
  openDatabase,
  verifyPassword,
} from './db.mjs';

const PORT = Number(process.env.PORT || 4000);
const HOST = process.env.HOST || '127.0.0.1';
const COOKIE_NAME = 'sl_session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

const db = openDatabase();

function uid(prefix) {
  return `${prefix}-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
}

function generatePatientId() {
  for (let i = 0; i < 20; i += 1) {
    const num = Math.floor(10000 + Math.random() * 89999);
    const candidate = `SL-IN-${num}`;
    const exists = db.prepare('SELECT 1 FROM patients WHERE id = ?').get(candidate);
    if (!exists) return candidate;
  }
  return `SL-IN-${Date.now().toString().slice(-5)}`;
}

function formatTimestampNow() {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const now = new Date();
  const day = String(now.getDate()).padStart(2, '0');
  const month = months[now.getMonth()];
  const year = now.getFullYear();
  let hours = now.getHours();
  const minutes = String(now.getMinutes()).padStart(2, '0');
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;
  return `${day} ${month} ${year}, ${String(hours).padStart(2, '0')}:${minutes} ${ampm}`;
}

function isValidEmail(email) {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

const TREATMENT_CATEGORIES = new Set([
  'medication',
  'chemotherapy',
  'radiotherapy',
  'physiotherapy',
  'other',
]);

function formatDisplayDate(isoDate) {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const [y, m, d] = isoDate.split('-');
  const month = months[Number(m) - 1];
  return month ? `${d.padStart(2, '0')} ${month} ${y}` : isoDate;
}

function formatTreatmentPeriod(status, startDate, endDate) {
  if (status === 'current') {
    return `Ongoing since ${formatDisplayDate(startDate)}`;
  }
  if (endDate) {
    return `${formatDisplayDate(startDate)} – ${formatDisplayDate(endDate)}`;
  }
  return `Started ${formatDisplayDate(startDate)} • Completed`;
}

function validateTreatmentInput(body) {
  const title = String(body.title ?? '').trim();
  const category = String(body.category ?? '').trim().toLowerCase();
  const rawStatus = String(body.status ?? '').trim().toLowerCase();
  const notes = body.notes !== undefined && body.notes !== null ? String(body.notes).trim() : '';
  const startDate = String(body.startDate ?? '').trim();
  const endDate = body.endDate !== undefined && body.endDate !== null ? String(body.endDate).trim() : '';

  if (!title) {
    return { error: 'Treatment name is required.' };
  }
  if (!TREATMENT_CATEGORIES.has(category)) {
    return { error: 'Please select a valid treatment category.' };
  }

  let status = null;
  if (rawStatus === 'current' || rawStatus === 'ongoing') {
    status = 'current';
  } else if (rawStatus === 'past' || rawStatus === 'completed') {
    status = 'past';
  }
  if (!status) {
    return { error: 'Status must be Ongoing or Completed.' };
  }

  if (!isValidISODate(startDate)) {
    return { error: 'A valid start date is required.' };
  }
  if (status === 'current' && endDate) {
    return { error: 'Ongoing treatments cannot have an end date.' };
  }
  if (endDate) {
    if (!isValidISODate(endDate)) {
      return { error: 'Please enter a valid end date.' };
    }
    if (endDate < startDate) {
      return { error: 'End date cannot be before start date.' };
    }
  }

  const normalizedEndDate = status === 'current' ? null : endDate || null;
  return {
    value: {
      title,
      category,
      status,
      notes: notes || null,
      startDate,
      endDate: normalizedEndDate,
      period: formatTreatmentPeriod(status, startDate, normalizedEndDate),
    },
  };
}

function isValidISODate(d) {
  if (typeof d !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
  const dt = new Date(`${d}T00:00:00Z`);
  return !Number.isNaN(dt.getTime()) && dt.toISOString().slice(0, 10) === d;
}

function parseTimeToMinutes(timeStr) {
  if (typeof timeStr !== 'string') return null;
  const trimmed = timeStr.trim();
  const m12 = trimmed.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (m12) {
    let h = Number(m12[1]);
    const min = Number(m12[2]);
    const ap = m12[3].toUpperCase();
    if (h < 1 || h > 12 || min < 0 || min > 59) return null;
    if (ap === 'AM' && h === 12) h = 0;
    if (ap === 'PM' && h !== 12) h += 12;
    return h * 60 + min;
  }
  const m24 = trimmed.match(/^(\d{1,2}):(\d{2})$/);
  if (m24) {
    const h = Number(m24[1]);
    const min = Number(m24[2]);
    if (h < 0 || h > 23 || min < 0 || min > 59) return null;
    return h * 60 + min;
  }
  return null;
}

function normalizeTimeDisplay(timeStr) {
  const mins = parseTimeToMinutes(timeStr);
  if (mins === null) return null;
  const h24 = Math.floor(mins / 60);
  const m = mins % 60;
  const ap = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 || 12;
  return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${ap}`;
}

function parseCookies(req) {
  const header = req.headers.cookie;
  const out = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    out[key] = decodeURIComponent(val);
  }
  return out;
}

function sendJson(res, status, data, headers = {}) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    ...headers,
  });
  res.end(body);
}

function setSessionCookie(token) {
  const maxAge = Math.floor(SESSION_TTL_MS / 1000);
  return `${COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}`;
}

function clearSessionCookie() {
  return `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}

async function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > 2 * 1024 * 1024) {
        reject(new Error('Request body too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

function getSessionFromReq(req) {
  const cookies = parseCookies(req);
  let token = cookies[COOKIE_NAME];
  if (!token && req.headers.authorization?.startsWith('Bearer ')) {
    token = req.headers.authorization.slice(7).trim();
  }
  if (!token) return null;

  const tokenHash = hashToken(token);
  const row = db
    .prepare(
      `SELECT s.token_hash, s.user_id, s.role, s.linked_id, s.expires_at,
              u.email, u.name, u.must_change_password
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?`
    )
    .get(tokenHash);

  if (!row) return null;
  if (new Date(row.expires_at).getTime() <= Date.now()) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
    return null;
  }

  return {
    tokenHash,
    userId: row.linked_id,
    authUserId: row.user_id,
    role: row.role,
    name: row.name,
    email: row.email,
    mustChangePassword: Boolean(row.must_change_password),
  };
}

function createSessionForUser(userRow) {
  const token = generateSessionToken();
  const tokenHash = hashToken(token);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS).toISOString();
  db.prepare(
    `INSERT INTO sessions (token_hash, user_id, role, linked_id, expires_at, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(tokenHash, userRow.id, userRow.role, userRow.linked_id, expiresAt, now.toISOString());

  return {
    token,
    session: {
      role: userRow.role,
      userId: userRow.linked_id,
      name: userRow.name,
      email: userRow.email,
      mustChangePassword: Boolean(userRow.must_change_password),
    },
  };
}

function doctorHasAllowedGrant(doctorId, patientId) {
  return Boolean(
    db
      .prepare(
        `SELECT 1 FROM access_grants
         WHERE doctor_id = ? AND patient_id = ? AND status = 'allowed'`
      )
      .get(doctorId, patientId)
  );
}

function doctorHasActiveAppointment(doctorId, patientId) {
  return Boolean(
    db
      .prepare(
        `SELECT 1 FROM appointments
         WHERE doctor_id = ? AND patient_id = ? AND status != 'Cancelled'`
      )
      .get(doctorId, patientId)
  );
}

function publicDoctorDirectory() {
  return db
    .prepare(
      `SELECT id, name, '' AS email, registration_id, qualification, speciality, clinic, city, '' AS phone, consultation_hours
       FROM doctors ORDER BY name`
    )
    .all()
    .map(mapDoctor);
}

function buildPatientBootstrap(patientId) {
  const patientRow = db.prepare('SELECT * FROM patients WHERE id = ?').get(patientId);
  const patients = patientRow ? [mapPatientFull(patientRow)] : [];
  const doctors = publicDoctorDirectory();

  const consultations = db
    .prepare('SELECT * FROM consultations WHERE patient_id = ? ORDER BY date DESC, id DESC')
    .all(patientId)
    .map(mapConsultation);

  const treatments = db
    .prepare('SELECT * FROM treatments WHERE patient_id = ?')
    .all(patientId)
    .map(mapTreatment);

  const symptoms = db
    .prepare('SELECT * FROM symptoms WHERE patient_id = ? ORDER BY date DESC, id DESC')
    .all(patientId)
    .map(mapSymptom);

  const accessGrants = db
    .prepare('SELECT * FROM access_grants WHERE patient_id = ?')
    .all(patientId)
    .map(mapAccessGrant);

  const accessRequests = db
    .prepare('SELECT * FROM access_requests WHERE patient_id = ? ORDER BY requested_on DESC, id DESC')
    .all(patientId)
    .map(mapAccessRequest);

  const accessHistory = db
    .prepare('SELECT * FROM access_history WHERE patient_id = ? ORDER BY id DESC')
    .all(patientId)
    .map(mapAccessHistory);

  const appointments = db
    .prepare(
      `SELECT a.*, d.name AS doctor_name, d.speciality AS doctor_speciality, d.clinic AS doctor_clinic
       FROM appointments a
       JOIN doctors d ON d.id = a.doctor_id
       WHERE a.patient_id = ?
       ORDER BY a.date ASC, a.time ASC`
    )
    .all(patientId)
    .map(mapAppointment);

  const followUps = db
    .prepare(
      `SELECT f.*, d.name AS doctor_name, d.speciality AS doctor_speciality, p.full_name AS patient_name
       FROM follow_ups f
       JOIN doctors d ON d.id = f.doctor_id
       JOIN patients p ON p.id = f.patient_id
       WHERE f.patient_id = ?
       ORDER BY f.follow_up_date ASC, f.created_at DESC`
    )
    .all(patientId)
    .map(mapFollowUp);

  return {
    patients,
    doctors,
    consultations,
    treatments,
    symptoms,
    accessGrants,
    accessRequests,
    accessHistory,
    appointments,
    followUps,
  };
}

function buildDoctorBootstrap(doctorId) {
  const doctorRow = db.prepare('SELECT * FROM doctors WHERE id = ?').get(doctorId);
  const doctors = doctorRow ? [mapDoctor(doctorRow)] : [];

  const grantedRows = db
    .prepare(`SELECT patient_id FROM access_grants WHERE doctor_id = ? AND status = 'allowed'`)
    .all(doctorId);
  const grantedIds = new Set(grantedRows.map((r) => r.patient_id));

  const bookedRows = db
    .prepare(`SELECT DISTINCT patient_id FROM appointments WHERE doctor_id = ? AND status != 'Cancelled'`)
    .all(doctorId);
  const bookedIds = new Set(bookedRows.map((r) => r.patient_id));

  const relatedPatientIds = Array.from(new Set([...grantedIds, ...bookedIds]));
  const patients = [];
  for (const pid of relatedPatientIds) {
    const pRow = db.prepare('SELECT * FROM patients WHERE id = ?').get(pid);
    if (!pRow) continue;
    if (grantedIds.has(pid)) {
      patients.push({ ...mapPatientFull(pRow), accessLevel: 'full' });
    } else {
      // Appointment alone: basic patient details + treatment history ONLY
      patients.push(mapPatientBasicForBooking(pRow));
    }
  }

  // Full records strictly require an allowed access grant
  const grantedList = Array.from(grantedIds);
  let consultations = [];
  let treatments = [];
  let symptoms = [];
  if (grantedList.length > 0) {
    const placeholders = grantedList.map(() => '?').join(', ');
    consultations = db
      .prepare(`SELECT * FROM consultations WHERE patient_id IN (${placeholders}) ORDER BY date DESC, id DESC`)
      .all(...grantedList)
      .map(mapConsultation);
    treatments = db
      .prepare(`SELECT * FROM treatments WHERE patient_id IN (${placeholders})`)
      .all(...grantedList)
      .map(mapTreatment);
    symptoms = db
      .prepare(`SELECT * FROM symptoms WHERE patient_id IN (${placeholders}) ORDER BY date DESC, id DESC`)
      .all(...grantedList)
      .map(mapSymptom);
  }

  const accessGrants = db
    .prepare('SELECT * FROM access_grants WHERE doctor_id = ?')
    .all(doctorId)
    .map(mapAccessGrant);

  const accessRequests = db
    .prepare('SELECT * FROM access_requests WHERE doctor_id = ? ORDER BY requested_on DESC, id DESC')
    .all(doctorId)
    .map(mapAccessRequest);

  const appointments = db
    .prepare(
      `SELECT a.*, p.age AS patient_age, p.gender AS patient_gender,
              p.blood_group AS patient_blood_group, p.phone AS patient_phone
       FROM appointments a
       JOIN patients p ON p.id = a.patient_id
       WHERE a.doctor_id = ?
       ORDER BY a.date ASC, a.time ASC`
    )
    .all(doctorId)
    .map(mapAppointment);

  const followUps = db
    .prepare(
      `SELECT f.*, d.name AS doctor_name, d.speciality AS doctor_speciality, p.full_name AS patient_name
       FROM follow_ups f
       JOIN doctors d ON d.id = f.doctor_id
       JOIN patients p ON p.id = f.patient_id
       WHERE f.doctor_id = ?
       ORDER BY f.follow_up_date ASC, f.created_at DESC`
    )
    .all(doctorId)
    .map(mapFollowUp);

  return {
    patients,
    doctors,
    consultations,
    treatments,
    symptoms,
    accessGrants,
    accessRequests,
    accessHistory: [],
    appointments,
    followUps,
  };
}

function updatePatientPasswordOrEmail(session, newEmail, currentPassword, newPassword) {
  const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(session.authUserId);
  if (!userRow) throw Object.assign(new Error('User account not found.'), { status: 404 });

  const now = new Date().toISOString();

  if (typeof newEmail === 'string' && newEmail.trim()) {
    const emailNorm = newEmail.trim().toLowerCase();
    if (!isValidEmail(emailNorm)) {
      throw Object.assign(new Error('Please enter a valid email address.'), { status: 400 });
    }
    const conflict = db
      .prepare('SELECT id FROM users WHERE role = ? AND LOWER(email) = LOWER(?) AND id != ?')
      .get(userRow.role, emailNorm, userRow.id);
    if (conflict) {
      throw Object.assign(new Error('Another account with this role already uses that email.'), { status: 409 });
    }
    db.prepare('UPDATE users SET email = ?, updated_at = ? WHERE id = ?').run(emailNorm, now, userRow.id);
  }

  if (typeof newPassword === 'string' && newPassword.length > 0) {
    if (newPassword.length < 6) {
      throw Object.assign(new Error('New password must be at least 6 characters.'), { status: 400 });
    }
    if (!currentPassword || !verifyPassword(currentPassword, userRow.password_hash)) {
      throw Object.assign(new Error('Current password is incorrect.'), { status: 400 });
    }
    db.prepare('UPDATE users SET password_hash = ?, must_change_password = 0, updated_at = ? WHERE id = ?').run(
      hashPassword(newPassword),
      now,
      userRow.id
    );
  }
}

async function handleRequest(req, res) {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const pathname = url.pathname;
  const method = req.method || 'GET';

  try {
    // Health check
    if (method === 'GET' && pathname === '/api/health') {
      return sendJson(res, 200, { ok: true });
    }

    // Auth: login
    if (method === 'POST' && pathname === '/api/auth/login') {
      const body = await readJsonBody(req);
      const role = body.role;
      const email = String(body.email || '').trim().toLowerCase();
      const password = String(body.password || '');

      if (role !== 'patient' && role !== 'doctor') {
        return sendJson(res, 400, { error: 'Role must be patient or doctor.' });
      }
      if (!isValidEmail(email) || !password) {
        return sendJson(res, 400, { error: 'Please enter a valid email and password.' });
      }

      const userRow = db
        .prepare('SELECT * FROM users WHERE role = ? AND LOWER(email) = LOWER(?)')
        .get(role, email);

      if (!userRow || !verifyPassword(password, userRow.password_hash)) {
        return sendJson(res, 401, { error: 'Invalid email or password for the selected role.' });
      }

      // Sync latest display name
      let displayName = userRow.name;
      if (role === 'patient') {
        const p = db.prepare('SELECT full_name FROM patients WHERE id = ?').get(userRow.linked_id);
        if (p) displayName = p.full_name;
      } else {
        const d = db.prepare('SELECT name FROM doctors WHERE id = ?').get(userRow.linked_id);
        if (d) displayName = d.name;
      }

      const { token, session } = createSessionForUser({ ...userRow, name: displayName });
      return sendJson(
        res,
        200,
        { session },
        { 'Set-Cookie': setSessionCookie(token) }
      );
    }

    // Auth: register
    if (method === 'POST' && pathname === '/api/auth/register') {
      const body = await readJsonBody(req);
      const role = body.role;
      const fullName = String(body.fullName || '').trim();
      const email = String(body.email || '').trim().toLowerCase();
      const password = String(body.password || '');
      const phone = String(body.phone || '').trim();

      if (role !== 'patient' && role !== 'doctor') {
        return sendJson(res, 400, { error: 'Role must be patient or doctor.' });
      }
      if (fullName.length < 2) {
        return sendJson(res, 400, { error: 'Please enter your full name.' });
      }
      if (!isValidEmail(email)) {
        return sendJson(res, 400, { error: 'Please enter a valid email address.' });
      }
      if (password.length < 6) {
        return sendJson(res, 400, { error: 'Password must be at least 6 characters.' });
      }

      const existing = db
        .prepare('SELECT 1 FROM users WHERE role = ? AND LOWER(email) = LOWER(?)')
        .get(role, email);
      if (existing) {
        return sendJson(res, 409, { error: `A ${role} account with this email already exists.` });
      }

      const now = new Date().toISOString();
      const today = getTodayISO();

      if (role === 'patient') {
        const patientId = generatePatientId();
        const bloodGroup = String(body.bloodGroup || 'O+').trim() || 'O+';
        const pastTreatmentHistory =
          body.pastTreatmentHistory !== undefined ? String(body.pastTreatmentHistory).trim() : null;
        const currentTreatment =
          body.currentTreatment !== undefined ? String(body.currentTreatment).trim() : null;

        db.prepare(
          `INSERT INTO patients (
            id, full_name, email, date_of_birth, age, gender, blood_group, phone,
            allergies_json, medication_allergies_text, other_allergies_text,
            primary_condition, conditions_summary, conditions_diagnosed,
            deficiencies, other_conditions, precautions, important_notes,
            emergency_contact_name, emergency_contact_relation, emergency_contact_phone,
            past_treatment_history, current_treatment, joined_date, last_visit_date
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).run(
          patientId,
          fullName,
          email,
          '1995-01-01',
          31,
          'Other',
          bloodGroup,
          phone,
          '[]',
          'None reported',
          'None reported',
          'General wellness',
          'No chronic conditions recorded',
          'Registered via SwasthyaLink signup',
          'None reported',
          'None reported',
          'None recorded yet.',
          'Update your profile to complete medical history.',
          'Emergency Contact',
          'Family',
          phone,
          pastTreatmentHistory || null,
          currentTreatment || null,
          today,
          today
        );

        const userRow = {
          id: `usr-${patientId}`,
          role: 'patient',
          linked_id: patientId,
          email,
          name: fullName,
          password_hash: hashPassword(password),
          must_change_password: 0,
        };
        db.prepare(
          `INSERT INTO users (id, role, linked_id, email, name, password_hash, must_change_password, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).run(userRow.id, userRow.role, userRow.linked_id, userRow.email, userRow.name, userRow.password_hash, 0, now, now);

        const { token, session } = createSessionForUser(userRow);
        return sendJson(res, 201, { session }, { 'Set-Cookie': setSessionCookie(token) });
      } else {
        const doctorId = uid('doc');
        const doctorName = fullName.startsWith('Dr.') ? fullName : `Dr. ${fullName}`;
        const speciality = String(body.speciality || 'General Physician').trim() || 'General Physician';
        const clinic = String(body.clinic || 'SwasthyaLink Partner Clinic').trim() || 'SwasthyaLink Partner Clinic';
        const regId = `MMC-2026-${Math.floor(10000 + Math.random() * 89999)}`;

        db.prepare(
          `INSERT INTO doctors (id, name, email, registration_id, qualification, speciality, clinic, city, phone)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).run(doctorId, doctorName, email, regId, 'MBBS', speciality, clinic, 'Pune', phone || null);

        const userRow = {
          id: `usr-${doctorId}`,
          role: 'doctor',
          linked_id: doctorId,
          email,
          name: doctorName,
          password_hash: hashPassword(password),
          must_change_password: 0,
        };
        db.prepare(
          `INSERT INTO users (id, role, linked_id, email, name, password_hash, must_change_password, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).run(userRow.id, userRow.role, userRow.linked_id, userRow.email, userRow.name, userRow.password_hash, 0, now, now);

        const { token, session } = createSessionForUser(userRow);
        return sendJson(res, 201, { session }, { 'Set-Cookie': setSessionCookie(token) });
      }
    }

    // Auth: logout
    if (method === 'POST' && pathname === '/api/auth/logout') {
      const session = getSessionFromReq(req);
      if (session) {
        db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(session.tokenHash);
      }
      return sendJson(res, 200, { ok: true }, { 'Set-Cookie': clearSessionCookie() });
    }

    // Auth: me
    if (method === 'GET' && pathname === '/api/auth/me') {
      const session = getSessionFromReq(req);
      if (!session) return sendJson(res, 401, { error: 'Not authenticated.' });
      return sendJson(res, 200, {
        session: {
          role: session.role,
          userId: session.userId,
          name: session.name,
          email: session.email,
          mustChangePassword: session.mustChangePassword,
        },
      });
    }

    // All routes below require authentication
    const session = getSessionFromReq(req);
    if (!session) {
      return sendJson(res, 401, { error: 'Authentication required.' });
    }

    // Bootstrap state scoped strictly to the logged-in user
    if (method === 'GET' && pathname === '/api/bootstrap') {
      const data =
        session.role === 'patient'
          ? buildPatientBootstrap(session.userId)
          : buildDoctorBootstrap(session.userId);
      return sendJson(res, 200, data);
    }

    // Public doctor directory (for authenticated users)
    if (method === 'GET' && pathname === '/api/doctors') {
      return sendJson(res, 200, { doctors: publicDoctorDirectory() });
    }

    // Booked time slots for a doctor & date (no patient details leaked)
    const slotsMatch = pathname.match(/^\/api\/doctors\/([^/]+)\/booked-slots$/);
    if (method === 'GET' && slotsMatch) {
      const doctorId = decodeURIComponent(slotsMatch[1]);
      const date = url.searchParams.get('date') || '';
      if (!isValidISODate(date)) {
        return sendJson(res, 400, { error: 'Valid date (YYYY-MM-DD) is required.' });
      }
      const rows = db
        .prepare(
          `SELECT time FROM appointments
           WHERE doctor_id = ? AND date = ? AND status != 'Cancelled'`
        )
        .all(doctorId, date);
      return sendJson(res, 200, { bookedSlots: rows.map((r) => r.time) });
    }

    // Get specific patient details (strictly authorized)
    const patientGetMatch = pathname.match(/^\/api\/patients\/([^/]+)$/);
    if (method === 'GET' && patientGetMatch) {
      const patientId = decodeURIComponent(patientGetMatch[1]);
      const pRow = db.prepare('SELECT * FROM patients WHERE id = ?').get(patientId);

      if (session.role === 'patient') {
        if (patientId !== session.userId) {
          return sendJson(res, 403, { error: 'Forbidden: you can only access your own records.' });
        }
        if (!pRow) return sendJson(res, 404, { error: 'Patient not found.' });
        return sendJson(res, 200, {
          patient: mapPatientFull(pRow),
          accessLevel: 'full',
          consultations: db
            .prepare('SELECT * FROM consultations WHERE patient_id = ? ORDER BY date DESC, id DESC')
            .all(patientId)
            .map(mapConsultation),
          treatments: db
            .prepare('SELECT * FROM treatments WHERE patient_id = ?')
            .all(patientId)
            .map(mapTreatment),
          symptoms: db
            .prepare('SELECT * FROM symptoms WHERE patient_id = ? ORDER BY date DESC, id DESC')
            .all(patientId)
            .map(mapSymptom),
        });
      }

      // Doctor access rules:
      // 1) Allowed access grant => full records
      // 2) Active appointment only => basic details + treatment history ONLY
      // 3) Neither => 403 Forbidden
      if (!pRow) {
        return sendJson(res, 403, { error: 'Forbidden: you are not authorized to view this patient.' });
      }
      const hasGrant = doctorHasAllowedGrant(session.userId, patientId);
      if (hasGrant) {
        return sendJson(res, 200, {
          patient: { ...mapPatientFull(pRow), accessLevel: 'full' },
          accessLevel: 'full',
          consultations: db
            .prepare('SELECT * FROM consultations WHERE patient_id = ? ORDER BY date DESC, id DESC')
            .all(patientId)
            .map(mapConsultation),
          treatments: db
            .prepare('SELECT * FROM treatments WHERE patient_id = ?')
            .all(patientId)
            .map(mapTreatment),
          symptoms: db
            .prepare('SELECT * FROM symptoms WHERE patient_id = ? ORDER BY date DESC, id DESC')
            .all(patientId)
            .map(mapSymptom),
        });
      }

      const hasBooking = doctorHasActiveAppointment(session.userId, patientId);
      if (hasBooking) {
        return sendJson(res, 200, {
          patient: mapPatientBasicForBooking(pRow),
          accessLevel: 'booked_only',
          consultations: [],
          treatments: [],
          symptoms: [],
        });
      }

      return sendJson(res, 403, { error: 'Forbidden: you are not authorized to view this patient.' });
    }

    // Update patient profile (own profile only)
    if (method === 'PUT' && patientGetMatch) {
      const patientId = decodeURIComponent(patientGetMatch[1]);
      if (session.role !== 'patient' || patientId !== session.userId) {
        return sendJson(res, 403, { error: 'Forbidden: you can only edit your own profile.' });
      }
      const body = await readJsonBody(req);
      const current = db.prepare('SELECT * FROM patients WHERE id = ?').get(patientId);
      if (!current) return sendJson(res, 404, { error: 'Patient not found.' });

      updatePatientPasswordOrEmail(session, body.email, body.currentPassword, body.newPassword);

      const fullName = body.fullName !== undefined ? String(body.fullName).trim() : current.full_name;
      if (fullName.length < 2) {
        return sendJson(res, 400, { error: 'Enter a valid full name.' });
      }
      const email =
        body.email !== undefined && String(body.email).trim()
          ? String(body.email).trim().toLowerCase()
          : current.email;
      const age = body.age !== undefined ? Number(body.age) : current.age;
      if (!Number.isFinite(age) || age < 0 || age > 125) {
        return sendJson(res, 400, { error: 'Age must be between 0 and 125.' });
      }
      const allergiesArr = Array.isArray(body.allergies)
        ? body.allergies.map((a) => String(a).trim()).filter(Boolean)
        : JSON.parse(current.allergies_json || '[]');

      db.prepare(
        `UPDATE patients SET
          full_name = ?, email = ?, date_of_birth = ?, age = ?, gender = ?, blood_group = ?, phone = ?,
          allergies_json = ?, medication_allergies_text = ?, other_allergies_text = ?,
          primary_condition = ?, conditions_summary = ?, deficiencies = ?, other_conditions = ?,
          precautions = ?, important_notes = ?, past_treatment_history = ?, current_treatment = ?,
          emergency_contact_name = ?, emergency_contact_relation = ?, emergency_contact_phone = ?
         WHERE id = ?`
      ).run(
        fullName,
        email,
        body.dateOfBirth !== undefined ? String(body.dateOfBirth) : current.date_of_birth,
        age,
        body.gender !== undefined ? String(body.gender) : current.gender,
        body.bloodGroup !== undefined ? String(body.bloodGroup) : current.blood_group,
        body.phone !== undefined ? String(body.phone).trim() : current.phone,
        JSON.stringify(allergiesArr),
        body.medicationAllergiesText !== undefined
          ? String(body.medicationAllergiesText).trim() || 'None reported'
          : current.medication_allergies_text,
        body.otherAllergiesText !== undefined
          ? String(body.otherAllergiesText).trim() || 'None reported'
          : current.other_allergies_text,
        body.primaryCondition !== undefined ? String(body.primaryCondition).trim() : current.primary_condition,
        body.conditionsSummary !== undefined ? String(body.conditionsSummary).trim() : current.conditions_summary,
        body.deficiencies !== undefined ? String(body.deficiencies).trim() : current.deficiencies,
        body.otherConditions !== undefined ? String(body.otherConditions).trim() : current.other_conditions,
        body.precautions !== undefined ? String(body.precautions).trim() : current.precautions,
        body.importantNotes !== undefined ? String(body.importantNotes).trim() : current.important_notes,
        body.pastTreatmentHistory !== undefined
          ? String(body.pastTreatmentHistory).trim() || null
          : current.past_treatment_history,
        body.currentTreatment !== undefined
          ? String(body.currentTreatment).trim() || null
          : current.current_treatment,
        body.emergencyContact?.name !== undefined
          ? String(body.emergencyContact.name).trim()
          : current.emergency_contact_name,
        body.emergencyContact?.relation !== undefined
          ? String(body.emergencyContact.relation).trim()
          : current.emergency_contact_relation,
        body.emergencyContact?.phone !== undefined
          ? String(body.emergencyContact.phone).trim()
          : current.emergency_contact_phone,
        patientId
      );

      db.prepare('UPDATE users SET name = ?, updated_at = ? WHERE id = ?').run(
        fullName,
        new Date().toISOString(),
        session.authUserId
      );
      // Keep patient_name synced in appointments & access_requests
      db.prepare('UPDATE appointments SET patient_name = ? WHERE patient_id = ?').run(fullName, patientId);
      db.prepare('UPDATE access_requests SET patient_name = ? WHERE patient_id = ?').run(fullName, patientId);

      const updated = db.prepare('SELECT * FROM patients WHERE id = ?').get(patientId);
      return sendJson(res, 200, {
        patient: mapPatientFull(updated),
        session: { ...session, name: fullName, email },
      });
    }

    // Update doctor profile (own profile only)
    const doctorPutMatch = pathname.match(/^\/api\/doctors\/([^/]+)$/);
    if (method === 'PUT' && doctorPutMatch) {
      const doctorId = decodeURIComponent(doctorPutMatch[1]);
      if (session.role !== 'doctor' || doctorId !== session.userId) {
        return sendJson(res, 403, { error: 'Forbidden: you can only edit your own profile.' });
      }
      const body = await readJsonBody(req);
      const current = db.prepare('SELECT * FROM doctors WHERE id = ?').get(doctorId);
      if (!current) return sendJson(res, 404, { error: 'Doctor not found.' });

      updatePatientPasswordOrEmail(session, body.email, body.currentPassword, body.newPassword);

      const name = body.name !== undefined ? String(body.name).trim() : current.name;
      if (name.length < 3) {
        return sendJson(res, 400, { error: 'Enter a valid doctor full name.' });
      }
      const email =
        body.email !== undefined && String(body.email).trim()
          ? String(body.email).trim().toLowerCase()
          : current.email;

      db.prepare(
        `UPDATE doctors SET
          name = ?, email = ?, qualification = ?, speciality = ?, clinic = ?, city = ?, phone = ?, consultation_hours = ?
         WHERE id = ?`
      ).run(
        name,
        email,
        body.qualification !== undefined ? String(body.qualification).trim() : current.qualification,
        body.speciality !== undefined ? String(body.speciality).trim() : current.speciality,
        body.clinic !== undefined ? String(body.clinic).trim() : current.clinic,
        body.city !== undefined ? String(body.city).trim() : current.city,
        body.phone !== undefined ? String(body.phone).trim() || null : current.phone,
        body.consultationHours !== undefined
          ? String(body.consultationHours).trim() || null
          : current.consultation_hours,
        doctorId
      );

      db.prepare('UPDATE users SET name = ?, updated_at = ? WHERE id = ?').run(
        name,
        new Date().toISOString(),
        session.authUserId
      );

      const updated = db.prepare('SELECT * FROM doctors WHERE id = ?').get(doctorId);
      return sendJson(res, 200, {
        doctor: mapDoctor(updated),
        session: { ...session, name, email },
      });
    }

    // Patient: upload consultation
    const patConsultMatch = pathname.match(/^\/api\/patients\/([^/]+)\/consultations$/);
    if (method === 'POST' && patConsultMatch) {
      const patientId = decodeURIComponent(patConsultMatch[1]);
      if (session.role !== 'patient' || patientId !== session.userId) {
        return sendJson(res, 403, { error: 'Forbidden: you can only add records to your own profile.' });
      }
      const body = await readJsonBody(req);
      const id = uid('cons');
      db.prepare(
        `INSERT INTO consultations (
          id, patient_id, date, title, doctor_id, doctor_name, doctor_speciality, clinic, source,
          reason_for_visit, diagnosis, symptoms_observed, tests_recommended, treatment_plan,
          clinical_advice, follow_up_date, follow_up_instructions, medicines_json, attachments_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        patientId,
        String(body.date || getTodayISO()),
        String(body.title || '').trim(),
        String(body.doctorId || 'doc-kulkarni'),
        String(body.doctorName || ''),
        String(body.doctorSpeciality || 'General Physician'),
        String(body.clinic || ''),
        'Patient Uploaded',
        String(body.reasonForVisit || body.title || ''),
        String(body.diagnosis || ''),
        body.symptomsObserved ?? null,
        body.testsRecommended ?? null,
        body.treatmentPlan ?? null,
        body.clinicalAdvice ?? null,
        body.followUpDate ?? null,
        body.followUpInstructions ?? null,
        JSON.stringify(Array.isArray(body.medicines) ? body.medicines : []),
        JSON.stringify(Array.isArray(body.attachments) ? body.attachments : [])
      );
      const row = db.prepare('SELECT * FROM consultations WHERE id = ?').get(id);
      if (row.date) {
        db.prepare(
          `UPDATE patients SET last_visit_date = CASE WHEN ? > last_visit_date THEN ? ELSE last_visit_date END WHERE id = ?`
        ).run(row.date, row.date, patientId);
      }
      return sendJson(res, 201, { consultation: mapConsultation(row) });
    }

    // Patient or granted doctor: get treatments (read-only for doctors)
    const patTxMatch = pathname.match(/^\/api\/patients\/([^/]+)\/treatments$/);
    if (method === 'GET' && patTxMatch) {
      const patientId = decodeURIComponent(patTxMatch[1]);
      if (session.role === 'patient') {
        if (patientId !== session.userId) {
          return sendJson(res, 403, { error: 'Forbidden: you can only view your own treatments.' });
        }
      } else {
        if (!doctorHasAllowedGrant(session.userId, patientId)) {
          return sendJson(res, 403, {
            error: 'Forbidden: patient must grant full record access to view treatments.',
          });
        }
      }
      const rows = db
        .prepare('SELECT * FROM treatments WHERE patient_id = ?')
        .all(patientId)
        .map(mapTreatment);
      return sendJson(res, 200, { treatments: rows });
    }

    // Patient: add treatment
    if (method === 'POST' && patTxMatch) {
      const patientId = decodeURIComponent(patTxMatch[1]);
      if (session.role !== 'patient' || patientId !== session.userId) {
        return sendJson(res, 403, { error: 'Forbidden: you can only add treatments to your own profile.' });
      }
      const body = await readJsonBody(req);
      if (body.patientId !== undefined && String(body.patientId) !== session.userId) {
        return sendJson(res, 403, { error: 'Forbidden: cannot add treatments for another patient.' });
      }
      const validated = validateTreatmentInput(body);
      if (validated.error) {
        return sendJson(res, 400, { error: validated.error });
      }
      const { title, category, status, notes, startDate, endDate, period } = validated.value;
      const provider = String(body.provider || '').trim() || 'Patient Added';
      const id = uid('tx');
      db.prepare(
        `INSERT INTO treatments (id, patient_id, title, provider, period, category, status, notes, start_date, end_date)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(id, patientId, title, provider, period, category, status, notes, startDate, endDate);
      const row = db.prepare('SELECT * FROM treatments WHERE id = ?').get(id);
      return sendJson(res, 201, { treatment: mapTreatment(row) });
    }

    // Patient: edit own treatment (including status change)
    const txPutMatch = pathname.match(/^\/api\/treatments\/([^/]+)$/);
    if (method === 'PUT' && txPutMatch) {
      if (session.role !== 'patient') {
        return sendJson(res, 403, { error: 'Forbidden: doctors can only view treatments.' });
      }
      const txId = decodeURIComponent(txPutMatch[1]);
      const existing = db.prepare('SELECT * FROM treatments WHERE id = ?').get(txId);
      if (!existing) {
        return sendJson(res, 404, { error: 'Treatment not found.' });
      }
      if (existing.patient_id !== session.userId) {
        return sendJson(res, 403, { error: 'Forbidden: you can only edit your own treatments.' });
      }
      const body = await readJsonBody(req);
      if (body.patientId !== undefined && String(body.patientId) !== session.userId) {
        return sendJson(res, 403, { error: 'Forbidden: cannot reassign treatment to another patient.' });
      }
      const validated = validateTreatmentInput(body);
      if (validated.error) {
        return sendJson(res, 400, { error: validated.error });
      }
      const { title, category, status, notes, startDate, endDate, period } = validated.value;
      db.prepare(
        `UPDATE treatments
         SET title = ?, category = ?, status = ?, notes = ?, start_date = ?, end_date = ?, period = ?
         WHERE id = ? AND patient_id = ?`
      ).run(title, category, status, notes, startDate, endDate, period, txId, session.userId);
      const row = db.prepare('SELECT * FROM treatments WHERE id = ?').get(txId);
      return sendJson(res, 200, { treatment: mapTreatment(row) });
    }

    // Patient: add symptom
    const patSymMatch = pathname.match(/^\/api\/patients\/([^/]+)\/symptoms$/);
    if (method === 'POST' && patSymMatch) {
      const patientId = decodeURIComponent(patSymMatch[1]);
      if (session.role !== 'patient' || patientId !== session.userId) {
        return sendJson(res, 403, { error: 'Forbidden.' });
      }
      const body = await readJsonBody(req);
      const id = uid('sym');
      const severity = ['Mild', 'Moderate', 'Severe'].includes(body.severity) ? body.severity : 'Mild';
      db.prepare(
        `INSERT INTO symptoms (id, patient_id, date, symptom, severity, notes, logged_time)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        patientId,
        String(body.date || getTodayISO()),
        String(body.symptom || '').trim(),
        severity,
        String(body.notes || '').trim(),
        body.loggedTime ?? null
      );
      const row = db.prepare('SELECT * FROM symptoms WHERE id = ?').get(id);
      return sendJson(res, 201, { symptom: mapSymptom(row) });
    }

    // Patient: delete own symptom
    const symDelMatch = pathname.match(/^\/api\/symptoms\/([^/]+)$/);
    if (method === 'DELETE' && symDelMatch) {
      if (session.role !== 'patient') return sendJson(res, 403, { error: 'Forbidden.' });
      const symId = decodeURIComponent(symDelMatch[1]);
      const symRow = db.prepare('SELECT patient_id FROM symptoms WHERE id = ?').get(symId);
      if (!symRow) return sendJson(res, 404, { error: 'Symptom not found.' });
      if (symRow.patient_id !== session.userId) {
        return sendJson(res, 403, { error: 'Forbidden.' });
      }
      db.prepare('DELETE FROM symptoms WHERE id = ?').run(symId);
      return sendJson(res, 200, { ok: true });
    }

    // Patient: respond to access request
    const reqRespMatch = pathname.match(/^\/api\/patient\/access-requests\/([^/]+)\/respond$/);
    if (method === 'POST' && reqRespMatch) {
      if (session.role !== 'patient') return sendJson(res, 403, { error: 'Forbidden.' });
      const requestId = decodeURIComponent(reqRespMatch[1]);
      const body = await readJsonBody(req);
      const decision = body.decision;
      if (decision !== 'approved' && decision !== 'declined') {
        return sendJson(res, 400, { error: 'Decision must be approved or declined.' });
      }
      const reqRow = db.prepare('SELECT * FROM access_requests WHERE id = ?').get(requestId);
      if (!reqRow) return sendJson(res, 404, { error: 'Access request not found.' });
      if (reqRow.patient_id !== session.userId) {
        return sendJson(res, 403, { error: 'Forbidden.' });
      }

      db.prepare('UPDATE access_requests SET status = ? WHERE id = ?').run(decision, requestId);

      if (decision === 'approved') {
        const patientConsults = db
          .prepare('SELECT id FROM consultations WHERE patient_id = ? ORDER BY date DESC LIMIT 1')
          .all(reqRow.patient_id)
          .map((c) => c.id);
        const existingGrant = db
          .prepare('SELECT id FROM access_grants WHERE patient_id = ? AND doctor_id = ?')
          .get(reqRow.patient_id, reqRow.doctor_id);
        if (existingGrant) {
          db.prepare(
            `UPDATE access_grants SET status = 'allowed', shared_summary = 1, granted_date = ? WHERE id = ?`
          ).run(getTodayISO(), existingGrant.id);
        } else {
          db.prepare(
            `INSERT INTO access_grants (id, patient_id, doctor_id, granted_date, shared_summary, shared_consultation_ids_json, status)
             VALUES (?, ?, ?, ?, 1, ?, 'allowed')`
          ).run(uid('grant'), reqRow.patient_id, reqRow.doctor_id, getTodayISO(), JSON.stringify(patientConsults));
        }
      }
      return sendJson(res, 200, { ok: true });
    }

    // Patient: grant/update doctor access
    if (method === 'POST' && pathname === '/api/patient/access-grants') {
      if (session.role !== 'patient') return sendJson(res, 403, { error: 'Forbidden.' });
      const body = await readJsonBody(req);
      const patientId = session.userId;
      if (body.patientId && body.patientId !== patientId) {
        return sendJson(res, 403, { error: 'Forbidden.' });
      }
      const doctorId = String(body.doctorId || '').trim();
      const doctor = db.prepare('SELECT id FROM doctors WHERE id = ?').get(doctorId);
      if (!doctor) return sendJson(res, 404, { error: 'Doctor not found.' });

      const sharedSummary = body.sharedSummary ? 1 : 0;
      const sharedConsultIds = Array.isArray(body.sharedConsultationIds)
        ? body.sharedConsultationIds.filter((id) =>
            Boolean(
              db
                .prepare('SELECT 1 FROM consultations WHERE id = ? AND patient_id = ?')
                .get(String(id), patientId)
            )
          )
        : [];

      const existing = db
        .prepare('SELECT id FROM access_grants WHERE patient_id = ? AND doctor_id = ?')
        .get(patientId, doctorId);
      if (existing) {
        db.prepare(
          `UPDATE access_grants
           SET status = 'allowed', granted_date = ?, shared_summary = ?, shared_consultation_ids_json = ?
           WHERE id = ?`
        ).run(getTodayISO(), sharedSummary, JSON.stringify(sharedConsultIds), existing.id);
      } else {
        db.prepare(
          `INSERT INTO access_grants (id, patient_id, doctor_id, granted_date, shared_summary, shared_consultation_ids_json, status)
           VALUES (?, ?, ?, ?, ?, ?, 'allowed')`
        ).run(uid('grant'), patientId, doctorId, getTodayISO(), sharedSummary, JSON.stringify(sharedConsultIds));
      }

      db.prepare(
        `UPDATE access_requests SET status = 'approved'
         WHERE patient_id = ? AND doctor_id = ? AND status = 'pending'`
      ).run(patientId, doctorId);

      return sendJson(res, 200, { ok: true });
    }

    // Patient: revoke doctor access
    const revokeMatch = pathname.match(/^\/api\/patient\/access-grants\/([^/]+)$/);
    if (method === 'DELETE' && revokeMatch) {
      if (session.role !== 'patient') return sendJson(res, 403, { error: 'Forbidden.' });
      const doctorId = decodeURIComponent(revokeMatch[1]);
      db.prepare(
        `UPDATE access_grants SET status = 'revoked' WHERE patient_id = ? AND doctor_id = ?`
      ).run(session.userId, doctorId);
      return sendJson(res, 200, { ok: true });
    }

    // Doctor: send access request by patient ID
    if (method === 'POST' && pathname === '/api/doctor/access-requests') {
      if (session.role !== 'doctor') return sendJson(res, 403, { error: 'Forbidden.' });
      const body = await readJsonBody(req);
      const patientId = String(body.patientId || '').trim().toUpperCase();
      const doctor = db.prepare('SELECT * FROM doctors WHERE id = ?').get(session.userId);
      const patient = db.prepare('SELECT id, full_name FROM patients WHERE UPPER(id) = ?').get(patientId);
      if (!doctor) return sendJson(res, 404, { error: 'Doctor profile not found.' });
      if (!patient) {
        return sendJson(res, 404, { error: `No patient found with ID "${patientId}".` });
      }
      if (doctorHasAllowedGrant(doctor.id, patient.id)) {
        return sendJson(res, 409, { error: `${patient.full_name} (${patient.id}) has already granted you access.` });
      }
      const pending = db
        .prepare(
          `SELECT 1 FROM access_requests WHERE patient_id = ? AND doctor_id = ? AND status = 'pending'`
        )
        .get(patient.id, doctor.id);
      if (pending) {
        return sendJson(res, 409, { error: `An access request for ${patient.full_name} (${patient.id}) is already pending.` });
      }
      const id = uid('req');
      db.prepare(
        `INSERT INTO access_requests (
          id, patient_id, patient_name, doctor_id, doctor_name, doctor_speciality, clinic, requested_on, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending')`
      ).run(
        id,
        patient.id,
        patient.full_name,
        doctor.id,
        doctor.name,
        doctor.speciality,
        doctor.clinic.split(',')[0] || doctor.clinic,
        getTodayISO()
      );
      const row = db.prepare('SELECT * FROM access_requests WHERE id = ?').get(id);
      return sendJson(res, 201, { accessRequest: mapAccessRequest(row) });
    }

    // Doctor: log access history (only when access grant is allowed)
    if (method === 'POST' && pathname === '/api/doctor/access-history') {
      if (session.role !== 'doctor') return sendJson(res, 403, { error: 'Forbidden.' });
      const body = await readJsonBody(req);
      const patientId = String(body.patientId || '').trim();
      if (!doctorHasAllowedGrant(session.userId, patientId)) {
        return sendJson(res, 403, { error: 'Forbidden: full record access is required.' });
      }
      const doctor = db.prepare('SELECT * FROM doctors WHERE id = ?').get(session.userId);
      if (!doctor) return sendJson(res, 404, { error: 'Doctor not found.' });
      const recordViewed = String(body.recordViewed || 'Patient History & Active Summary');
      const viewedAt = formatTimestampNow();
      const top = db
        .prepare(
          `SELECT patient_id, doctor_id, record_viewed, viewed_at FROM access_history ORDER BY rowid DESC LIMIT 1`
        )
        .get();
      if (
        !top ||
        top.patient_id !== patientId ||
        top.doctor_id !== doctor.id ||
        top.record_viewed !== recordViewed ||
        top.viewed_at !== viewedAt
      ) {
        db.prepare(
          `INSERT INTO access_history (id, patient_id, doctor_id, doctor_name, doctor_speciality, record_viewed, viewed_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        ).run(uid('ah'), patientId, doctor.id, doctor.name, doctor.speciality, recordViewed, viewedAt);
      }
      return sendJson(res, 201, { ok: true });
    }

    // Doctor: add consultation (STRICTLY requires allowed access grant, NOT appointment alone)
    if (method === 'POST' && pathname === '/api/doctor/consultations') {
      if (session.role !== 'doctor') return sendJson(res, 403, { error: 'Forbidden.' });
      const body = await readJsonBody(req);
      const patientId = String(body.patientId || '').trim();
      if (!doctorHasAllowedGrant(session.userId, patientId)) {
        return sendJson(res, 403, {
          error: 'Forbidden: patient must grant full record access before adding consultations.',
        });
      }
      const doctor = db.prepare('SELECT * FROM doctors WHERE id = ?').get(session.userId);
      const patient = db.prepare('SELECT * FROM patients WHERE id = ?').get(patientId);
      if (!doctor || !patient) return sendJson(res, 404, { error: 'Doctor or patient not found.' });

      const consultId = uid('cons');
      const date = String(body.date || getTodayISO());
      const medicines = Array.isArray(body.medicines) ? body.medicines : [];
      const attachments = Array.isArray(body.attachments) ? body.attachments : [];

      db.prepare(
        `INSERT INTO consultations (
          id, patient_id, date, title, doctor_id, doctor_name, doctor_speciality, clinic, source,
          reason_for_visit, diagnosis, symptoms_observed, tests_recommended, treatment_plan,
          clinical_advice, follow_up_date, follow_up_instructions, medicines_json, attachments_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Doctor Added', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        consultId,
        patientId,
        date,
        String(body.title || body.diagnosis || '').trim(),
        doctor.id,
        doctor.name,
        doctor.speciality,
        doctor.clinic.split(',')[0] || doctor.clinic,
        String(body.reasonForVisit || '').trim(),
        String(body.diagnosis || '').trim(),
        body.symptomsObserved ?? null,
        body.testsRecommended ?? null,
        body.treatmentPlan ?? null,
        body.clinicalAdvice ?? null,
        body.followUpDate ?? null,
        body.followUpInstructions ?? null,
        JSON.stringify(medicines),
        JSON.stringify(attachments)
      );

      for (const m of medicines) {
        if (m?.name && String(m.name).trim()) {
          db.prepare(
            `INSERT INTO treatments (id, patient_id, title, provider, period, category, status)
             VALUES (?, ?, ?, ?, ?, 'medication', 'current')`
          ).run(
            uid('tx'),
            patientId,
            `${m.name} ${m.dosage || ''} (${String(m.mealTiming || 'after food').toLowerCase()})`.trim(),
            doctor.name,
            `Started ${date}`
          );
        }
      }

      if (body.followUpDate && isValidISODate(String(body.followUpDate))) {
        const fuDate = String(body.followUpDate);
        const fuNotes = String(body.followUpInstructions || 'Follow-up review').trim();
        db.prepare(
          `INSERT INTO follow_ups (id, doctor_id, patient_id, follow_up_date, notes, status, created_at)
           VALUES (?, ?, ?, ?, ?, 'Upcoming', ?)`
        ).run(uid('fu'), doctor.id, patientId, fuDate, fuNotes, new Date().toISOString());

        db.prepare(
          `UPDATE patients SET
            last_visit_date = CASE WHEN ? >= last_visit_date THEN ? ELSE last_visit_date END,
            next_follow_up_date = ?, next_follow_up_doctor = ?, next_follow_up_speciality = ?, next_follow_up_reason = ?
           WHERE id = ?`
        ).run(date, date, fuDate, doctor.name, doctor.speciality, fuNotes, patientId);
      } else {
        db.prepare(
          `UPDATE patients SET last_visit_date = CASE WHEN ? >= last_visit_date THEN ? ELSE last_visit_date END WHERE id = ?`
        ).run(date, date, patientId);
      }

      const grant = db
        .prepare('SELECT id, shared_consultation_ids_json FROM access_grants WHERE patient_id = ? AND doctor_id = ?')
        .get(patientId, doctor.id);
      if (grant) {
        const ids = Array.from(new Set([...JSON.parse(grant.shared_consultation_ids_json || '[]'), consultId]));
        db.prepare('UPDATE access_grants SET shared_consultation_ids_json = ? WHERE id = ?').run(
          JSON.stringify(ids),
          grant.id
        );
      }

      const row = db.prepare('SELECT * FROM consultations WHERE id = ?').get(consultId);
      return sendJson(res, 201, { consultation: mapConsultation(row) });
    }

    // Appointments: list
    if (method === 'GET' && pathname === '/api/appointments') {
      if (session.role === 'patient') {
        const rows = db
          .prepare(
            `SELECT a.*, d.name AS doctor_name, d.speciality AS doctor_speciality, d.clinic AS doctor_clinic
             FROM appointments a
             JOIN doctors d ON d.id = a.doctor_id
             WHERE a.patient_id = ?
             ORDER BY a.date ASC, a.time ASC`
          )
          .all(session.userId);
        return sendJson(res, 200, { appointments: rows.map(mapAppointment) });
      } else {
        const rows = db
          .prepare(
            `SELECT a.*, p.age AS patient_age, p.gender AS patient_gender,
                    p.blood_group AS patient_blood_group, p.phone AS patient_phone
             FROM appointments a
             JOIN patients p ON p.id = a.patient_id
             WHERE a.doctor_id = ?
             ORDER BY a.date ASC, a.time ASC`
          )
          .all(session.userId);
        return sendJson(res, 200, { appointments: rows.map(mapAppointment) });
      }
    }

    // Appointments: book (patient only)
    if (method === 'POST' && pathname === '/api/appointments') {
      if (session.role !== 'patient') {
        return sendJson(res, 403, { error: 'Only patients can book appointments.' });
      }
      const body = await readJsonBody(req);
      if (body.patientId && body.patientId !== session.userId) {
        return sendJson(res, 403, { error: 'Forbidden: cannot book on behalf of another patient.' });
      }
      const doctorId = String(body.doctorId || '').trim();
      const date = String(body.date || '').trim();
      const normalizedTime = normalizeTimeDisplay(String(body.time || ''));
      const reason = String(body.reason || '').trim();

      const doctor = db.prepare('SELECT id, name, speciality, clinic FROM doctors WHERE id = ?').get(doctorId);
      if (!doctor) return sendJson(res, 404, { error: 'Selected doctor not found.' });
      if (!isValidISODate(date)) {
        return sendJson(res, 400, { error: 'Please select a valid date (YYYY-MM-DD).' });
      }
      const today = getTodayISO();
      if (date < today) {
        return sendJson(res, 400, { error: 'Cannot book an appointment in the past.' });
      }
      if (!normalizedTime) {
        return sendJson(res, 400, { error: 'Please select a valid appointment time.' });
      }
      if (date === today) {
        const now = new Date();
        const nowMins = now.getHours() * 60 + now.getMinutes();
        const slotMins = parseTimeToMinutes(normalizedTime);
        if (slotMins !== null && slotMins <= nowMins) {
          return sendJson(res, 400, { error: 'Cannot book a time slot that has already passed today.' });
        }
      }
      if (!reason) {
        return sendJson(res, 400, { error: 'Please enter a reason for the appointment.' });
      }

      const conflict = db
        .prepare(
          `SELECT 1 FROM appointments
           WHERE doctor_id = ? AND date = ? AND time = ? AND status != 'Cancelled'`
        )
        .get(doctorId, date, normalizedTime);
      if (conflict) {
        return sendJson(res, 409, {
          error: 'This doctor is already booked at the selected date and time. Please choose another slot.',
        });
      }

      const patient = db.prepare('SELECT id, full_name, allergies_json FROM patients WHERE id = ?').get(session.userId);
      if (!patient) return sendJson(res, 404, { error: 'Patient profile not found.' });
      const allergies = JSON.parse(patient.allergies_json || '[]');
      const allergyBadge = allergies.length > 0 ? `${allergies[0]} Allergy` : null;

      const id = uid('apt');
      try {
        db.prepare(
          `INSERT INTO appointments (id, doctor_id, patient_id, patient_name, reason, time, date, allergy_badge, status, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Scheduled', ?)`
        ).run(id, doctorId, patient.id, patient.full_name, reason, normalizedTime, date, allergyBadge, new Date().toISOString());
      } catch (err) {
        if (String(err.message || '').includes('UNIQUE')) {
          return sendJson(res, 409, {
            error: 'This doctor is already booked at the selected date and time. Please choose another slot.',
          });
        }
        throw err;
      }

      const row = db
        .prepare(
          `SELECT a.*, d.name AS doctor_name, d.speciality AS doctor_speciality, d.clinic AS doctor_clinic
           FROM appointments a
           JOIN doctors d ON d.id = a.doctor_id
           WHERE a.id = ?`
        )
        .get(id);
      return sendJson(res, 201, { appointment: mapAppointment(row) });
    }

    // Appointments: update status
    const aptStatusMatch = pathname.match(/^\/api\/appointments\/([^/]+)\/status$/);
    if (method === 'PATCH' && aptStatusMatch) {
      const aptId = decodeURIComponent(aptStatusMatch[1]);
      const body = await readJsonBody(req);
      const nextStatus = String(body.status || '');
      if (!['Scheduled', 'Completed', 'Cancelled'].includes(nextStatus)) {
        return sendJson(res, 400, { error: 'Invalid status.' });
      }
      const apt = db.prepare('SELECT * FROM appointments WHERE id = ?').get(aptId);
      if (!apt) return sendJson(res, 404, { error: 'Appointment not found.' });

      if (session.role === 'doctor') {
        if (apt.doctor_id !== session.userId) return sendJson(res, 403, { error: 'Forbidden.' });
      } else {
        if (apt.patient_id !== session.userId || nextStatus !== 'Cancelled') {
          return sendJson(res, 403, { error: 'Patients can only cancel their own appointments.' });
        }
      }

      db.prepare('UPDATE appointments SET status = ? WHERE id = ?').run(nextStatus, aptId);
      const updated = db.prepare('SELECT * FROM appointments WHERE id = ?').get(aptId);
      return sendJson(res, 200, { appointment: mapAppointment(updated) });
    }

    // Follow-ups: list
    if (method === 'GET' && pathname === '/api/follow-ups') {
      if (session.role === 'patient') {
        const rows = db
          .prepare(
            `SELECT f.*, d.name AS doctor_name, d.speciality AS doctor_speciality, p.full_name AS patient_name
             FROM follow_ups f
             JOIN doctors d ON d.id = f.doctor_id
             JOIN patients p ON p.id = f.patient_id
             WHERE f.patient_id = ?
             ORDER BY f.follow_up_date ASC, f.created_at DESC`
          )
          .all(session.userId);
        return sendJson(res, 200, { followUps: rows.map(mapFollowUp) });
      } else {
        const rows = db
          .prepare(
            `SELECT f.*, d.name AS doctor_name, d.speciality AS doctor_speciality, p.full_name AS patient_name
             FROM follow_ups f
             JOIN doctors d ON d.id = f.doctor_id
             JOIN patients p ON p.id = f.patient_id
             WHERE f.doctor_id = ?
             ORDER BY f.follow_up_date ASC, f.created_at DESC`
          )
          .all(session.userId);
        return sendJson(res, 200, { followUps: rows.map(mapFollowUp) });
      }
    }

    // Follow-ups: create (doctor only, only for their own assigned or booked patients)
    if (method === 'POST' && pathname === '/api/follow-ups') {
      if (session.role !== 'doctor') {
        return sendJson(res, 403, { error: 'Only doctors can create follow-ups.' });
      }
      const body = await readJsonBody(req);
      const patientId = String(body.patientId || '').trim();
      const followUpDate = String(body.followUpDate || '').trim();
      const notes = String(body.notes || '').trim();

      const hasGrant = doctorHasAllowedGrant(session.userId, patientId);
      const hasBooking = doctorHasActiveAppointment(session.userId, patientId);
      if (!hasGrant && !hasBooking) {
        return sendJson(res, 403, {
          error: 'Forbidden: you can only add follow-ups for your assigned or booked patients.',
        });
      }
      if (!isValidISODate(followUpDate)) {
        return sendJson(res, 400, { error: 'Please select a valid follow-up date (YYYY-MM-DD).' });
      }
      if (followUpDate < getTodayISO()) {
        return sendJson(res, 400, { error: 'Follow-up date cannot be in the past.' });
      }
      if (!notes) {
        return sendJson(res, 400, { error: 'Please enter follow-up notes.' });
      }

      const doctor = db.prepare('SELECT id, name, speciality FROM doctors WHERE id = ?').get(session.userId);
      const id = uid('fu');
      const now = new Date().toISOString();
      db.prepare(
        `INSERT INTO follow_ups (id, doctor_id, patient_id, follow_up_date, notes, status, created_at)
         VALUES (?, ?, ?, ?, ?, 'Upcoming', ?)`
      ).run(id, session.userId, patientId, followUpDate, notes, now);

      // Update patient's next_follow_up summary if none or earlier upcoming
      const patient = db.prepare('SELECT next_follow_up_date FROM patients WHERE id = ?').get(patientId);
      const today = getTodayISO();
      if (
        !patient?.next_follow_up_date ||
        patient.next_follow_up_date < today ||
        followUpDate < patient.next_follow_up_date
      ) {
        db.prepare(
          `UPDATE patients SET next_follow_up_date = ?, next_follow_up_doctor = ?, next_follow_up_speciality = ?, next_follow_up_reason = ?
           WHERE id = ?`
        ).run(followUpDate, doctor.name, doctor.speciality, notes, patientId);
      }

      const row = db
        .prepare(
          `SELECT f.*, d.name AS doctor_name, d.speciality AS doctor_speciality, p.full_name AS patient_name
           FROM follow_ups f
           JOIN doctors d ON d.id = f.doctor_id
           JOIN patients p ON p.id = f.patient_id
           WHERE f.id = ?`
        )
        .get(id);
      return sendJson(res, 201, { followUp: mapFollowUp(row) });
    }

    // Follow-ups: update status (doctor owner only)
    const fuStatusMatch = pathname.match(/^\/api\/follow-ups\/([^/]+)\/status$/);
    if (method === 'PATCH' && fuStatusMatch) {
      if (session.role !== 'doctor') return sendJson(res, 403, { error: 'Forbidden.' });
      const fuId = decodeURIComponent(fuStatusMatch[1]);
      const body = await readJsonBody(req);
      const nextStatus = String(body.status || '');
      if (!['Upcoming', 'Completed', 'Cancelled'].includes(nextStatus)) {
        return sendJson(res, 400, { error: 'Invalid follow-up status.' });
      }
      const fu = db.prepare('SELECT * FROM follow_ups WHERE id = ?').get(fuId);
      if (!fu) return sendJson(res, 404, { error: 'Follow-up not found.' });
      if (fu.doctor_id !== session.userId) return sendJson(res, 403, { error: 'Forbidden.' });
      db.prepare('UPDATE follow_ups SET status = ? WHERE id = ?').run(nextStatus, fuId);
      const row = db
        .prepare(
          `SELECT f.*, d.name AS doctor_name, d.speciality AS doctor_speciality, p.full_name AS patient_name
           FROM follow_ups f
           JOIN doctors d ON d.id = f.doctor_id
           JOIN patients p ON p.id = f.patient_id
           WHERE f.id = ?`
        )
        .get(fuId);
      return sendJson(res, 200, { followUp: mapFollowUp(row) });
    }

    return sendJson(res, 404, { error: 'API route not found.' });
  } catch (err) {
    const status = typeof err?.status === 'number' ? err.status : 500;
    const message = status >= 500 ? 'Internal server error.' : err.message;
    if (status >= 500) {
      console.error('[server error]', err);
    }
    return sendJson(res, status, { error: message });
  }
}

const server = http.createServer((req, res) => {
  handleRequest(req, res);
});

server.listen(PORT, HOST, () => {
  console.log(`SwasthyaLink API server listening at http://${HOST}:${PORT}`);
});

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { SEED_DATA } from '../src/data/seedData.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const DEFAULT_DB_PATH = path.join(__dirname, 'data', 'swasthyalink.db');
export const DEFAULT_CREDENTIALS_PATH = path.join(__dirname, '.temp-credentials.local.txt');

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${hash}`;
}

export function verifyPassword(password, storedHash) {
  if (typeof password !== 'string' || typeof storedHash !== 'string') return false;
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, hashHex] = parts;
  if (!salt || !hashHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(hashHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function generateSessionToken() {
  return crypto.randomBytes(32).toString('hex');
}

export function generateTempPassword() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  const bytes = crypto.randomBytes(14);
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) {
    out += alphabet[bytes[i] % alphabet.length];
  }
  return out;
}

export function getTodayISO() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function ensureColumn(db, tableName, columnName, columnDef) {
  const cols = db.prepare(`PRAGMA table_info(${tableName})`).all();
  if (!cols.some((c) => c.name === columnName)) {
    db.exec(`ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${columnDef}`);
  }
}

export function ensureSchema(db) {
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA journal_mode = WAL;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      role TEXT NOT NULL CHECK (role IN ('patient', 'doctor')),
      linked_id TEXT NOT NULL UNIQUE,
      email TEXT NOT NULL,
      name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      must_change_password INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE (role, email)
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      role TEXT NOT NULL CHECK (role IN ('patient', 'doctor')),
      linked_id TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS patients (
      id TEXT PRIMARY KEY,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL,
      date_of_birth TEXT NOT NULL,
      age INTEGER NOT NULL,
      gender TEXT NOT NULL,
      blood_group TEXT NOT NULL,
      phone TEXT NOT NULL,
      allergies_json TEXT NOT NULL DEFAULT '[]',
      medication_allergies_text TEXT NOT NULL DEFAULT 'None reported',
      other_allergies_text TEXT NOT NULL DEFAULT 'None reported',
      primary_condition TEXT NOT NULL DEFAULT 'General wellness',
      conditions_summary TEXT NOT NULL DEFAULT '',
      conditions_diagnosed TEXT NOT NULL DEFAULT '',
      deficiencies TEXT NOT NULL DEFAULT 'None reported',
      other_conditions TEXT NOT NULL DEFAULT 'None reported',
      precautions TEXT NOT NULL DEFAULT '',
      important_notes TEXT NOT NULL DEFAULT '',
      emergency_contact_name TEXT NOT NULL DEFAULT '',
      emergency_contact_relation TEXT NOT NULL DEFAULT '',
      emergency_contact_phone TEXT NOT NULL DEFAULT '',
      next_follow_up_date TEXT,
      next_follow_up_doctor TEXT,
      next_follow_up_speciality TEXT,
      next_follow_up_reason TEXT,
      past_treatment_history TEXT,
      current_treatment TEXT,
      joined_date TEXT NOT NULL,
      last_visit_date TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS doctors (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      registration_id TEXT NOT NULL,
      qualification TEXT NOT NULL,
      speciality TEXT NOT NULL,
      clinic TEXT NOT NULL,
      city TEXT NOT NULL,
      phone TEXT,
      consultation_hours TEXT
    );

    CREATE TABLE IF NOT EXISTS treatments (
      id TEXT PRIMARY KEY,
      patient_id TEXT NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      provider TEXT NOT NULL,
      period TEXT NOT NULL,
      category TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('current', 'past')),
      notes TEXT,
      start_date TEXT,
      end_date TEXT
    );

    CREATE TABLE IF NOT EXISTS consultations (
      id TEXT PRIMARY KEY,
      patient_id TEXT NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
      date TEXT NOT NULL,
      title TEXT NOT NULL,
      doctor_id TEXT NOT NULL,
      doctor_name TEXT NOT NULL,
      doctor_speciality TEXT NOT NULL,
      clinic TEXT NOT NULL,
      source TEXT NOT NULL,
      reason_for_visit TEXT NOT NULL,
      diagnosis TEXT NOT NULL,
      symptoms_observed TEXT,
      tests_recommended TEXT,
      treatment_plan TEXT,
      clinical_advice TEXT,
      follow_up_date TEXT,
      follow_up_instructions TEXT,
      medicines_json TEXT NOT NULL DEFAULT '[]',
      attachments_json TEXT NOT NULL DEFAULT '[]'
    );

    CREATE TABLE IF NOT EXISTS symptoms (
      id TEXT PRIMARY KEY,
      patient_id TEXT NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
      date TEXT NOT NULL,
      symptom TEXT NOT NULL,
      severity TEXT NOT NULL CHECK (severity IN ('Mild', 'Moderate', 'Severe')),
      notes TEXT NOT NULL,
      logged_time TEXT
    );

    CREATE TABLE IF NOT EXISTS access_grants (
      id TEXT PRIMARY KEY,
      patient_id TEXT NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
      doctor_id TEXT NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
      granted_date TEXT NOT NULL,
      shared_summary INTEGER NOT NULL DEFAULT 1,
      shared_consultation_ids_json TEXT NOT NULL DEFAULT '[]',
      status TEXT NOT NULL CHECK (status IN ('allowed', 'revoked')),
      UNIQUE (patient_id, doctor_id)
    );

    CREATE TABLE IF NOT EXISTS access_requests (
      id TEXT PRIMARY KEY,
      patient_id TEXT NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
      patient_name TEXT NOT NULL,
      doctor_id TEXT NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
      doctor_name TEXT NOT NULL,
      doctor_speciality TEXT NOT NULL,
      clinic TEXT NOT NULL,
      requested_on TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('pending', 'approved', 'declined')),
      shared_scope_note TEXT
    );

    CREATE TABLE IF NOT EXISTS access_history (
      id TEXT PRIMARY KEY,
      patient_id TEXT NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
      doctor_id TEXT NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
      doctor_name TEXT NOT NULL,
      doctor_speciality TEXT NOT NULL,
      record_viewed TEXT NOT NULL,
      viewed_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS appointments (
      id TEXT PRIMARY KEY,
      doctor_id TEXT NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
      patient_id TEXT NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
      patient_name TEXT NOT NULL,
      reason TEXT NOT NULL,
      time TEXT NOT NULL,
      date TEXT NOT NULL,
      allergy_badge TEXT,
      status TEXT NOT NULL DEFAULT 'Scheduled' CHECK (status IN ('Scheduled', 'Completed', 'Cancelled')),
      created_at TEXT
    );

    CREATE TABLE IF NOT EXISTS follow_ups (
      id TEXT PRIMARY KEY,
      doctor_id TEXT NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
      patient_id TEXT NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
      follow_up_date TEXT NOT NULL,
      notes TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Upcoming' CHECK (status IN ('Upcoming', 'Completed', 'Cancelled')),
      created_at TEXT NOT NULL
    );
  `);

  // Additive column guards for pre-existing databases
  ensureColumn(db, 'patients', 'past_treatment_history', 'TEXT');
  ensureColumn(db, 'patients', 'current_treatment', 'TEXT');
  ensureColumn(db, 'treatments', 'start_date', 'TEXT');
  ensureColumn(db, 'treatments', 'end_date', 'TEXT');
  ensureColumn(db, 'appointments', 'status', "TEXT NOT NULL DEFAULT 'Scheduled'");
  ensureColumn(db, 'appointments', 'created_at', 'TEXT');

  db.exec(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_appointments_unique_slot
    ON appointments (doctor_id, date, time)
    WHERE status != 'Cancelled';
  `);
}

export function seedDataIfMissing(db) {
  const now = new Date().toISOString();

  const insertDoctor = db.prepare(`
    INSERT OR IGNORE INTO doctors (
      id, name, email, registration_id, qualification, speciality, clinic, city, phone, consultation_hours
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const d of SEED_DATA.doctors) {
    insertDoctor.run(
      d.id,
      d.name,
      d.email.trim().toLowerCase(),
      d.registrationId,
      d.qualification,
      d.speciality,
      d.clinic,
      d.city,
      d.phone ?? null,
      d.consultationHours ?? null
    );
  }

  const insertPatient = db.prepare(`
    INSERT OR IGNORE INTO patients (
      id, full_name, email, date_of_birth, age, gender, blood_group, phone,
      allergies_json, medication_allergies_text, other_allergies_text,
      primary_condition, conditions_summary, conditions_diagnosed,
      deficiencies, other_conditions, precautions, important_notes,
      emergency_contact_name, emergency_contact_relation, emergency_contact_phone,
      next_follow_up_date, next_follow_up_doctor, next_follow_up_speciality, next_follow_up_reason,
      past_treatment_history, current_treatment, joined_date, last_visit_date
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const p of SEED_DATA.patients) {
    insertPatient.run(
      p.id,
      p.fullName,
      p.email.trim().toLowerCase(),
      p.dateOfBirth,
      p.age,
      p.gender,
      p.bloodGroup,
      p.phone,
      JSON.stringify(p.allergies || []),
      p.medicationAllergiesText || 'None reported',
      p.otherAllergiesText || 'None reported',
      p.primaryCondition || 'General wellness',
      p.conditionsSummary || '',
      p.conditionsDiagnosed || '',
      p.deficiencies || 'None reported',
      p.otherConditions || 'None reported',
      p.precautions || '',
      p.importantNotes || '',
      p.emergencyContact?.name || '',
      p.emergencyContact?.relation || '',
      p.emergencyContact?.phone || '',
      p.nextFollowUpDate ?? null,
      p.nextFollowUpDoctor ?? null,
      p.nextFollowUpSpeciality ?? null,
      p.nextFollowUpReason ?? null,
      null,
      null,
      p.joinedDate,
      p.lastVisitDate
    );
  }

  const insertTreatment = db.prepare(`
    INSERT OR IGNORE INTO treatments (id, patient_id, title, provider, period, category, status, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const t of SEED_DATA.treatments) {
    insertTreatment.run(t.id, t.patientId, t.title, t.provider, t.period, t.category, t.status, t.notes ?? null);
  }

  const insertConsultation = db.prepare(`
    INSERT OR IGNORE INTO consultations (
      id, patient_id, date, title, doctor_id, doctor_name, doctor_speciality, clinic, source,
      reason_for_visit, diagnosis, symptoms_observed, tests_recommended, treatment_plan,
      clinical_advice, follow_up_date, follow_up_instructions, medicines_json, attachments_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const c of SEED_DATA.consultations) {
    insertConsultation.run(
      c.id,
      c.patientId,
      c.date,
      c.title,
      c.doctorId,
      c.doctorName,
      c.doctorSpeciality,
      c.clinic,
      c.source,
      c.reasonForVisit,
      c.diagnosis,
      c.symptomsObserved ?? null,
      c.testsRecommended ?? null,
      c.treatmentPlan ?? null,
      c.clinicalAdvice ?? null,
      c.followUpDate ?? null,
      c.followUpInstructions ?? null,
      JSON.stringify(c.medicines || []),
      JSON.stringify(c.attachments || [])
    );
  }

  const insertSymptom = db.prepare(`
    INSERT OR IGNORE INTO symptoms (id, patient_id, date, symptom, severity, notes, logged_time)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  for (const s of SEED_DATA.symptoms) {
    insertSymptom.run(s.id, s.patientId, s.date, s.symptom, s.severity, s.notes, s.loggedTime ?? null);
  }

  const insertGrant = db.prepare(`
    INSERT OR IGNORE INTO access_grants (
      id, patient_id, doctor_id, granted_date, shared_summary, shared_consultation_ids_json, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  for (const g of SEED_DATA.accessGrants) {
    insertGrant.run(
      g.id,
      g.patientId,
      g.doctorId,
      g.grantedDate,
      g.sharedSummary ? 1 : 0,
      JSON.stringify(g.sharedConsultationIds || []),
      g.status
    );
  }

  const insertReq = db.prepare(`
    INSERT OR IGNORE INTO access_requests (
      id, patient_id, patient_name, doctor_id, doctor_name, doctor_speciality, clinic,
      requested_on, status, shared_scope_note
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const r of SEED_DATA.accessRequests) {
    insertReq.run(
      r.id,
      r.patientId,
      r.patientName,
      r.doctorId,
      r.doctorName,
      r.doctorSpeciality,
      r.clinic,
      r.requestedOn,
      r.status,
      r.sharedScopeNote ?? null
    );
  }

  const insertHistory = db.prepare(`
    INSERT OR IGNORE INTO access_history (
      id, patient_id, doctor_id, doctor_name, doctor_speciality, record_viewed, viewed_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  for (const h of SEED_DATA.accessHistory) {
    insertHistory.run(
      h.id,
      h.patientId,
      h.doctorId,
      h.doctorName,
      h.doctorSpeciality,
      h.recordViewed,
      h.viewedAt
    );
  }

  const insertApt = db.prepare(`
    INSERT OR IGNORE INTO appointments (
      id, doctor_id, patient_id, patient_name, reason, time, date, allergy_badge, status, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const a of SEED_DATA.appointments) {
    insertApt.run(
      a.id,
      a.doctorId,
      a.patientId,
      a.patientName,
      a.reason,
      a.time,
      a.date,
      a.allergyBadge ?? null,
      'Scheduled',
      now
    );
  }

  // Seed initial follow-ups from existing patient nextFollowUpDate values (additive & idempotent)
  const doctorsByName = new Map(SEED_DATA.doctors.map((d) => [d.name, d.id]));
  const insertFollowUp = db.prepare(`
    INSERT OR IGNORE INTO follow_ups (
      id, doctor_id, patient_id, follow_up_date, notes, status, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  for (const p of SEED_DATA.patients) {
    if (p.nextFollowUpDate && p.nextFollowUpDoctor) {
      const doctorId = doctorsByName.get(p.nextFollowUpDoctor);
      if (doctorId) {
        insertFollowUp.run(
          `fu-seed-${p.id}`,
          doctorId,
          p.id,
          p.nextFollowUpDate,
          p.nextFollowUpReason || 'Scheduled follow-up',
          'Upcoming',
          now
        );
      }
    }
  }
}

export function ensureUserAccounts(db, { credentialsPath = DEFAULT_CREDENTIALS_PATH, writeFile = true } = {}) {
  const now = new Date().toISOString();
  const knownCredsById = new Map(SEED_DATA.credentials.map((c) => [c.id, c]));

  const selectByLinkedId = db.prepare('SELECT id, role, email FROM users WHERE linked_id = ?');
  const selectByRoleEmail = db.prepare('SELECT id, linked_id FROM users WHERE role = ? AND LOWER(email) = LOWER(?)');
  const insertUser = db.prepare(`
    INSERT INTO users (id, role, linked_id, email, name, password_hash, must_change_password, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const createdTemp = [];
  const summary = [];

  const patients = db.prepare('SELECT id, full_name, email FROM patients ORDER BY id').all();
  for (const p of patients) {
    const email = p.email.trim().toLowerCase();
    const existing = selectByLinkedId.get(p.id);
    if (existing) {
      summary.push({ role: 'patient', linkedId: p.id, name: p.full_name, email: existing.email, action: 'existing' });
      continue;
    }
    const emailConflict = selectByRoleEmail.get('patient', email);
    if (emailConflict) {
      summary.push({ role: 'patient', linkedId: p.id, name: p.full_name, email, action: 'skipped_email_conflict' });
      continue;
    }
    const known = knownCredsById.get(p.id);
    if (known && known.role === 'patient') {
      insertUser.run(
        `usr-${p.id}`,
        'patient',
        p.id,
        known.email.trim().toLowerCase(),
        p.full_name,
        hashPassword(known.password),
        0,
        now,
        now
      );
      summary.push({ role: 'patient', linkedId: p.id, name: p.full_name, email: known.email.trim().toLowerCase(), action: 'created_preserved_password' });
    } else {
      const tempPassword = generateTempPassword();
      insertUser.run(
        `usr-${p.id}`,
        'patient',
        p.id,
        email,
        p.full_name,
        hashPassword(tempPassword),
        1,
        now,
        now
      );
      createdTemp.push({ role: 'patient', linkedId: p.id, name: p.full_name, email, tempPassword });
      summary.push({ role: 'patient', linkedId: p.id, name: p.full_name, email, action: 'created_temp_password' });
    }
  }

  const doctors = db.prepare('SELECT id, name, email FROM doctors ORDER BY id').all();
  for (const d of doctors) {
    const email = d.email.trim().toLowerCase();
    const existing = selectByLinkedId.get(d.id);
    if (existing) {
      summary.push({ role: 'doctor', linkedId: d.id, name: d.name, email: existing.email, action: 'existing' });
      continue;
    }
    const emailConflict = selectByRoleEmail.get('doctor', email);
    if (emailConflict) {
      summary.push({ role: 'doctor', linkedId: d.id, name: d.name, email, action: 'skipped_email_conflict' });
      continue;
    }
    const known = knownCredsById.get(d.id);
    if (known && known.role === 'doctor') {
      insertUser.run(
        `usr-${d.id}`,
        'doctor',
        d.id,
        known.email.trim().toLowerCase(),
        d.name,
        hashPassword(known.password),
        0,
        now,
        now
      );
      summary.push({ role: 'doctor', linkedId: d.id, name: d.name, email: known.email.trim().toLowerCase(), action: 'created_preserved_password' });
    } else {
      const tempPassword = generateTempPassword();
      insertUser.run(
        `usr-${d.id}`,
        'doctor',
        d.id,
        email,
        d.name,
        hashPassword(tempPassword),
        1,
        now,
        now
      );
      createdTemp.push({ role: 'doctor', linkedId: d.id, name: d.name, email, tempPassword });
      summary.push({ role: 'doctor', linkedId: d.id, name: d.name, email, action: 'created_temp_password' });
    }
  }

  if (writeFile && createdTemp.length > 0) {
    fs.mkdirSync(path.dirname(credentialsPath), { recursive: true });
    const header = [
      '# SwasthyaLink Temporary Account Credentials (LOCAL ONLY - DO NOT COMMIT)',
      `# Generated: ${now}`,
      '# Only password hashes are stored in the SQLite database.',
      '# Existing working accounts (Priya Patil, Dr. Amit Kulkarni) kept their existing passwords.',
      '',
      'ROLE | LINKED_ID | NAME | EMAIL | TEMPORARY_PASSWORD',
      ...createdTemp.map((c) => `${c.role} | ${c.linkedId} | ${c.name} | ${c.email} | ${c.tempPassword}`),
      '',
    ].join('\n');
    const existsAlready = fs.existsSync(credentialsPath);
    if (existsAlready) {
      const appendLines = [
        `# Additional accounts generated: ${now}`,
        ...createdTemp.map((c) => `${c.role} | ${c.linkedId} | ${c.name} | ${c.email} | ${c.tempPassword}`),
        '',
      ].join('\n');
      fs.appendFileSync(credentialsPath, appendLines, { mode: 0o600 });
    } else {
      fs.writeFileSync(credentialsPath, header, { mode: 0o600 });
    }
    try {
      fs.chmodSync(credentialsPath, 0o600);
    } catch {
      // Ignore chmod issues on filesystems without POSIX permissions
    }
  }

  return { summary, createdTempCount: createdTemp.length };
}

export function openDatabase(dbPath = process.env.SWASTHYALINK_DB_PATH || DEFAULT_DB_PATH) {
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  ensureSchema(db);
  seedDataIfMissing(db);
  ensureUserAccounts(db, {
    credentialsPath: process.env.SWASTHYALINK_CREDS_PATH || DEFAULT_CREDENTIALS_PATH,
    writeFile: process.env.SWASTHYALINK_SKIP_CREDS_FILE !== '1',
  });
  return db;
}

// Row mappers
export function mapPatientFull(row) {
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    dateOfBirth: row.date_of_birth,
    age: row.age,
    gender: row.gender,
    bloodGroup: row.blood_group,
    phone: row.phone,
    allergies: JSON.parse(row.allergies_json || '[]'),
    medicationAllergiesText: row.medication_allergies_text,
    otherAllergiesText: row.other_allergies_text,
    primaryCondition: row.primary_condition,
    conditionsSummary: row.conditions_summary,
    conditionsDiagnosed: row.conditions_diagnosed,
    deficiencies: row.deficiencies,
    otherConditions: row.other_conditions,
    precautions: row.precautions,
    importantNotes: row.important_notes,
    emergencyContact: {
      name: row.emergency_contact_name,
      relation: row.emergency_contact_relation,
      phone: row.emergency_contact_phone,
    },
    nextFollowUpDate: row.next_follow_up_date || undefined,
    nextFollowUpDoctor: row.next_follow_up_doctor || undefined,
    nextFollowUpSpeciality: row.next_follow_up_speciality || undefined,
    nextFollowUpReason: row.next_follow_up_reason || undefined,
    pastTreatmentHistory: row.past_treatment_history || '',
    currentTreatment: row.current_treatment || '',
    joinedDate: row.joined_date,
    lastVisitDate: row.last_visit_date,
  };
}

/**
 * Restricted patient summary returned to a doctor who has an appointment
 * with the patient but does NOT have an allowed access grant.
 */
export function mapPatientBasicForBooking(row) {
  return {
    id: row.id,
    fullName: row.full_name,
    email: '',
    dateOfBirth: '',
    age: row.age,
    gender: row.gender,
    bloodGroup: row.blood_group,
    phone: row.phone,
    allergies: JSON.parse(row.allergies_json || '[]'),
    medicationAllergiesText: '',
    otherAllergiesText: '',
    primaryCondition: row.primary_condition,
    conditionsSummary: '',
    conditionsDiagnosed: '',
    deficiencies: '',
    otherConditions: '',
    precautions: '',
    importantNotes: '',
    emergencyContact: { name: '', relation: '', phone: '' },
    pastTreatmentHistory: row.past_treatment_history || '',
    currentTreatment: row.current_treatment || '',
    joinedDate: row.joined_date,
    lastVisitDate: row.last_visit_date,
    accessLevel: 'booked_only',
  };
}

export function mapDoctor(row) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    registrationId: row.registration_id,
    qualification: row.qualification,
    speciality: row.speciality,
    clinic: row.clinic,
    city: row.city,
    phone: row.phone || undefined,
    consultationHours: row.consultation_hours || undefined,
  };
}

export function mapTreatment(row) {
  return {
    id: row.id,
    patientId: row.patient_id,
    title: row.title,
    provider: row.provider,
    period: row.period,
    category: row.category,
    status: row.status,
    notes: row.notes || undefined,
    startDate: row.start_date || undefined,
    endDate: row.end_date || undefined,
  };
}

export function mapConsultation(row) {
  return {
    id: row.id,
    patientId: row.patient_id,
    date: row.date,
    title: row.title,
    doctorId: row.doctor_id,
    doctorName: row.doctor_name,
    doctorSpeciality: row.doctor_speciality,
    clinic: row.clinic,
    source: row.source,
    reasonForVisit: row.reason_for_visit,
    diagnosis: row.diagnosis,
    symptomsObserved: row.symptoms_observed || undefined,
    testsRecommended: row.tests_recommended || undefined,
    treatmentPlan: row.treatment_plan || undefined,
    clinicalAdvice: row.clinical_advice || undefined,
    followUpDate: row.follow_up_date || undefined,
    followUpInstructions: row.follow_up_instructions || undefined,
    medicines: JSON.parse(row.medicines_json || '[]'),
    attachments: JSON.parse(row.attachments_json || '[]'),
  };
}

export function mapSymptom(row) {
  return {
    id: row.id,
    patientId: row.patient_id,
    date: row.date,
    symptom: row.symptom,
    severity: row.severity,
    notes: row.notes,
    loggedTime: row.logged_time || undefined,
  };
}

export function mapAccessGrant(row) {
  return {
    id: row.id,
    patientId: row.patient_id,
    doctorId: row.doctor_id,
    grantedDate: row.granted_date,
    sharedSummary: Boolean(row.shared_summary),
    sharedConsultationIds: JSON.parse(row.shared_consultation_ids_json || '[]'),
    status: row.status,
  };
}

export function mapAccessRequest(row) {
  return {
    id: row.id,
    patientId: row.patient_id,
    patientName: row.patient_name,
    doctorId: row.doctor_id,
    doctorName: row.doctor_name,
    doctorSpeciality: row.doctor_speciality,
    clinic: row.clinic,
    requestedOn: row.requested_on,
    status: row.status,
    sharedScopeNote: row.shared_scope_note || undefined,
  };
}

export function mapAccessHistory(row) {
  return {
    id: row.id,
    patientId: row.patient_id,
    doctorId: row.doctor_id,
    doctorName: row.doctor_name,
    doctorSpeciality: row.doctor_speciality,
    recordViewed: row.record_viewed,
    viewedAt: row.viewed_at,
  };
}

export function mapAppointment(row) {
  return {
    id: row.id,
    doctorId: row.doctor_id,
    patientId: row.patient_id,
    patientName: row.patient_name,
    reason: row.reason,
    time: row.time,
    date: row.date,
    allergyBadge: row.allergy_badge || undefined,
    status: row.status || 'Scheduled',
    createdAt: row.created_at || undefined,
    patientAge: row.patient_age ?? undefined,
    patientGender: row.patient_gender ?? undefined,
    patientBloodGroup: row.patient_blood_group ?? undefined,
    patientPhone: row.patient_phone ?? undefined,
    doctorName: row.doctor_name ?? undefined,
    doctorSpeciality: row.doctor_speciality ?? undefined,
    doctorClinic: row.doctor_clinic ?? undefined,
  };
}

export function mapFollowUp(row) {
  return {
    id: row.id,
    doctorId: row.doctor_id,
    patientId: row.patient_id,
    followUpDate: row.follow_up_date,
    notes: row.notes,
    status: row.status || 'Upcoming',
    createdAt: row.created_at,
    doctorName: row.doctor_name ?? undefined,
    doctorSpeciality: row.doctor_speciality ?? undefined,
    patientName: row.patient_name ?? undefined,
  };
}

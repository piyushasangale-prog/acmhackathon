export type UserRole = 'patient' | 'doctor';

export type TreatmentCategory =
  | 'medication'
  | 'chemotherapy'
  | 'radiotherapy'
  | 'physiotherapy'
  | 'other';

export interface AuthSession {
  role: UserRole;
  userId: string;
  name: string;
  email: string;
  mustChangePassword?: boolean;
}

export interface TreatmentRecord {
  id: string;
  patientId: string;
  title: string;
  provider: string;
  period: string;
  category: TreatmentCategory;
  status: 'current' | 'past';
  notes?: string;
  startDate?: string;
  endDate?: string;
}

export interface PrescribedMedicine {
  id: string;
  name: string;
  dosage: string;
  frequency: string;
  timing: string;
  mealTiming: 'Before food' | 'After food' | 'With food';
  startDate: string;
  endDate: string;
  instructions: string;
}

export interface ConsultationAttachment {
  id: string;
  kind: 'prescription' | 'report';
  title: string;
  summary: string;
  fileName?: string;
  details: string[];
}

export interface ConsultationRecord {
  id: string;
  patientId: string;
  date: string; // YYYY-MM-DD
  title: string;
  doctorId: string;
  doctorName: string;
  doctorSpeciality: string;
  clinic: string;
  source: 'Doctor Added' | 'Patient Uploaded';
  reasonForVisit: string;
  diagnosis: string;
  symptomsObserved?: string;
  testsRecommended?: string;
  treatmentPlan?: string;
  clinicalAdvice?: string;
  followUpDate?: string;
  followUpInstructions?: string;
  medicines: PrescribedMedicine[];
  attachments: ConsultationAttachment[];
}

export interface SymptomLog {
  id: string;
  patientId: string;
  date: string; // YYYY-MM-DD
  symptom: string;
  severity: 'Mild' | 'Moderate' | 'Severe';
  notes: string;
  loggedTime?: string;
}

export interface EmergencyContact {
  name: string;
  relation: string;
  phone: string;
}

export interface PatientProfile {
  id: string; // e.g., SL-IN-48219
  fullName: string;
  email: string;
  dateOfBirth: string;
  age: number;
  gender: 'Female' | 'Male' | 'Other';
  bloodGroup: string;
  phone: string;
  allergies: string[];
  medicationAllergiesText: string;
  otherAllergiesText: string;
  primaryCondition: string;
  conditionsSummary: string;
  conditionsDiagnosed: string;
  deficiencies: string;
  otherConditions: string;
  precautions: string;
  importantNotes: string;
  emergencyContact: EmergencyContact;
  nextFollowUpDate?: string;
  nextFollowUpDoctor?: string;
  nextFollowUpSpeciality?: string;
  nextFollowUpReason?: string;
  pastTreatmentHistory?: string;
  currentTreatment?: string;
  accessLevel?: 'full' | 'booked_only';
  joinedDate: string; // YYYY-MM-DD
  lastVisitDate: string; // YYYY-MM-DD
}

export interface DoctorProfile {
  id: string;
  name: string;
  email: string;
  registrationId: string;
  qualification: string;
  speciality: string;
  clinic: string;
  city: string;
  phone?: string;
  consultationHours?: string;
}

export interface DoctorAccessGrant {
  id: string;
  patientId: string;
  doctorId: string;
  grantedDate: string; // YYYY-MM-DD
  sharedSummary: boolean;
  sharedConsultationIds: string[];
  status: 'allowed' | 'revoked';
}

export interface AccessRequest {
  id: string;
  patientId: string;
  patientName: string;
  doctorId: string;
  doctorName: string;
  doctorSpeciality: string;
  clinic: string;
  requestedOn: string; // YYYY-MM-DD
  status: 'pending' | 'approved' | 'declined';
  sharedScopeNote?: string;
}

export interface AccessHistoryEntry {
  id: string;
  patientId: string;
  doctorId: string;
  doctorName: string;
  doctorSpeciality: string;
  recordViewed: string;
  viewedAt: string; // ISO string or formatted timestamp
}

export interface AppointmentItem {
  id: string;
  doctorId: string;
  patientId: string;
  patientName: string;
  reason: string;
  time: string;
  date: string; // YYYY-MM-DD
  allergyBadge?: string;
  status?: 'Scheduled' | 'Completed' | 'Cancelled';
  createdAt?: string;
  patientAge?: number;
  patientGender?: string;
  patientBloodGroup?: string;
  patientPhone?: string;
  doctorName?: string;
  doctorSpeciality?: string;
  doctorClinic?: string;
}

export interface FollowUpRecord {
  id: string;
  doctorId: string;
  patientId: string;
  followUpDate: string; // YYYY-MM-DD
  notes: string;
  status: 'Upcoming' | 'Completed' | 'Cancelled';
  createdAt: string;
  doctorName?: string;
  doctorSpeciality?: string;
  patientName?: string;
}

export interface DemoUserCredential {
  id: string;
  role: UserRole;
  name: string;
  email: string;
  password: string;
}

export interface AppState {
  patients: PatientProfile[];
  doctors: DoctorProfile[];
  consultations: ConsultationRecord[];
  treatments: TreatmentRecord[];
  symptoms: SymptomLog[];
  accessGrants: DoctorAccessGrant[];
  accessRequests: AccessRequest[];
  accessHistory: AccessHistoryEntry[];
  appointments: AppointmentItem[];
  followUps?: FollowUpRecord[];
  credentials: DemoUserCredential[];
}

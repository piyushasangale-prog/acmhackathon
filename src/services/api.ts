import type {
  AccessRequest,
  AppState,
  AppointmentItem,
  AuthSession,
  ConsultationRecord,
  DoctorProfile,
  FollowUpRecord,
  PatientProfile,
  SymptomLog,
  TreatmentRecord,
  UserRole,
} from '../types';

export interface LoginPayload {
  role: UserRole;
  email: string;
  password: string;
}

export interface RegisterPayload {
  role: UserRole;
  fullName: string;
  email: string;
  password: string;
  phone: string;
  bloodGroup?: string;
  speciality?: string;
  clinic?: string;
  pastTreatmentHistory?: string;
  currentTreatment?: string;
}

export interface BookAppointmentPayload {
  doctorId: string;
  date: string;
  time: string;
  reason: string;
}

export interface CreateFollowUpPayload {
  patientId: string;
  followUpDate: string;
  notes: string;
}

export interface PatientRecordResponse {
  patient: PatientProfile;
  accessLevel: 'full' | 'booked_only';
  consultations: ConsultationRecord[];
  treatments: TreatmentRecord[];
  symptoms: SymptomLog[];
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(url, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  let data: Record<string, unknown> = {};
  try {
    data = (await res.json()) as Record<string, unknown>;
  } catch {
    data = {};
  }

  if (!res.ok) {
    throw new ApiError(
      typeof data.error === 'string' ? data.error : `Request failed (${res.status})`,
      res.status
    );
  }
  return data as T;
}

export const EMPTY_APP_STATE: AppState = {
  patients: [],
  doctors: [],
  consultations: [],
  treatments: [],
  symptoms: [],
  accessGrants: [],
  accessRequests: [],
  accessHistory: [],
  appointments: [],
  followUps: [],
  credentials: [],
};

export const apiService = {
  async getMe(): Promise<AuthSession | null> {
    try {
      const data = await request<{ session: AuthSession }>('/api/auth/me');
      return data.session;
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        return null;
      }
      throw err;
    }
  },

  async login(payload: LoginPayload): Promise<AuthSession> {
    const data = await request<{ session: AuthSession }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return data.session;
  },

  async register(payload: RegisterPayload): Promise<AuthSession> {
    const data = await request<{ session: AuthSession }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return data.session;
  },

  async logout(): Promise<void> {
    await request('/api/auth/logout', { method: 'POST' });
  },

  async getBootstrap(): Promise<AppState> {
    const data = await request<Omit<AppState, 'credentials'>>('/api/bootstrap');
    return {
      ...data,
      followUps: data.followUps || [],
      credentials: [],
    };
  },

  async getPatientRecord(patientId: string): Promise<PatientRecordResponse> {
    return request<PatientRecordResponse>(`/api/patients/${encodeURIComponent(patientId)}`);
  },

  async updatePatientProfile(
    patientId: string,
    patch: Partial<PatientProfile> & { currentPassword?: string; newPassword?: string }
  ): Promise<{ patient: PatientProfile; session: AuthSession }> {
    return request(`/api/patients/${encodeURIComponent(patientId)}`, {
      method: 'PUT',
      body: JSON.stringify(patch),
    });
  },

  async updateDoctorProfile(
    doctorId: string,
    patch: Partial<DoctorProfile> & { currentPassword?: string; newPassword?: string }
  ): Promise<{ doctor: DoctorProfile; session: AuthSession }> {
    return request(`/api/doctors/${encodeURIComponent(doctorId)}`, {
      method: 'PUT',
      body: JSON.stringify(patch),
    });
  },

  async uploadConsultation(
    patientId: string,
    record: Omit<ConsultationRecord, 'id'>
  ): Promise<ConsultationRecord> {
    const data = await request<{ consultation: ConsultationRecord }>(
      `/api/patients/${encodeURIComponent(patientId)}/consultations`,
      {
        method: 'POST',
        body: JSON.stringify(record),
      }
    );
    return data.consultation;
  },

  async addTreatment(
    patientId: string,
    treatment: Omit<TreatmentRecord, 'id'>
  ): Promise<TreatmentRecord> {
    const data = await request<{ treatment: TreatmentRecord }>(
      `/api/patients/${encodeURIComponent(patientId)}/treatments`,
      {
        method: 'POST',
        body: JSON.stringify(treatment),
      }
    );
    return data.treatment;
  },

  async updateTreatment(
    treatmentId: string,
    treatment: Omit<TreatmentRecord, 'id' | 'patientId'>
  ): Promise<TreatmentRecord> {
    const data = await request<{ treatment: TreatmentRecord }>(
      `/api/treatments/${encodeURIComponent(treatmentId)}`,
      {
        method: 'PUT',
        body: JSON.stringify(treatment),
      }
    );
    return data.treatment;
  },

  async addSymptom(
    patientId: string,
    symptom: Omit<SymptomLog, 'id'>
  ): Promise<SymptomLog> {
    const data = await request<{ symptom: SymptomLog }>(
      `/api/patients/${encodeURIComponent(patientId)}/symptoms`,
      {
        method: 'POST',
        body: JSON.stringify(symptom),
      }
    );
    return data.symptom;
  },

  async deleteSymptom(symptomId: string): Promise<void> {
    await request(`/api/symptoms/${encodeURIComponent(symptomId)}`, {
      method: 'DELETE',
    });
  },

  async respondToAccessRequest(
    requestId: string,
    decision: 'approved' | 'declined'
  ): Promise<void> {
    await request(`/api/patient/access-requests/${encodeURIComponent(requestId)}/respond`, {
      method: 'POST',
      body: JSON.stringify({ decision }),
    });
  },

  async grantDoctorAccess(
    doctorId: string,
    sharedSummary: boolean,
    sharedConsultationIds: string[]
  ): Promise<void> {
    await request('/api/patient/access-grants', {
      method: 'POST',
      body: JSON.stringify({ doctorId, sharedSummary, sharedConsultationIds }),
    });
  },

  async revokeDoctorAccess(doctorId: string): Promise<void> {
    await request(`/api/patient/access-grants/${encodeURIComponent(doctorId)}`, {
      method: 'DELETE',
    });
  },

  async sendAccessRequest(patientId: string): Promise<AccessRequest> {
    const data = await request<{ accessRequest: AccessRequest }>('/api/doctor/access-requests', {
      method: 'POST',
      body: JSON.stringify({ patientId }),
    });
    return data.accessRequest;
  },

  async logAccessHistory(patientId: string, recordViewed: string): Promise<void> {
    await request('/api/doctor/access-history', {
      method: 'POST',
      body: JSON.stringify({ patientId, recordViewed }),
    });
  },

  async saveConsultationByDoctor(
    record: Omit<ConsultationRecord, 'id'>
  ): Promise<ConsultationRecord> {
    const data = await request<{ consultation: ConsultationRecord }>(
      '/api/doctor/consultations',
      {
        method: 'POST',
        body: JSON.stringify(record),
      }
    );
    return data.consultation;
  },

  async getBookedSlots(doctorId: string, date: string): Promise<string[]> {
    const data = await request<{ bookedSlots: string[] }>(
      `/api/doctors/${encodeURIComponent(doctorId)}/booked-slots?date=${encodeURIComponent(date)}`
    );
    return data.bookedSlots;
  },

  async bookAppointment(payload: BookAppointmentPayload): Promise<AppointmentItem> {
    const data = await request<{ appointment: AppointmentItem }>('/api/appointments', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return data.appointment;
  },

  async updateAppointmentStatus(
    appointmentId: string,
    status: 'Scheduled' | 'Completed' | 'Cancelled'
  ): Promise<AppointmentItem> {
    const data = await request<{ appointment: AppointmentItem }>(
      `/api/appointments/${encodeURIComponent(appointmentId)}/status`,
      {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }
    );
    return data.appointment;
  },

  async createFollowUp(payload: CreateFollowUpPayload): Promise<FollowUpRecord> {
    const data = await request<{ followUp: FollowUpRecord }>('/api/follow-ups', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return data.followUp;
  },

  async updateFollowUpStatus(
    followUpId: string,
    status: 'Upcoming' | 'Completed' | 'Cancelled'
  ): Promise<FollowUpRecord> {
    const data = await request<{ followUp: FollowUpRecord }>(
      `/api/follow-ups/${encodeURIComponent(followUpId)}/status`,
      {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }
    );
    return data.followUp;
  },
};

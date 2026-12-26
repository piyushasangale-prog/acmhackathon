import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  EMPTY_APP_STATE,
  apiService,
  type BookAppointmentPayload,
  type CreateFollowUpPayload,
  type LoginPayload,
  type RegisterPayload,
} from '../services/api';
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
} from '../types';
import { uid } from '../utils/formatters';

export interface ToastItem {
  id: string;
  variant: 'success' | 'error' | 'info';
  message: string;
}

interface AppContextValue {
  state: AppState;
  session: AuthSession | null;
  authLoading: boolean;
  toasts: ToastItem[];
  dismissToast: (id: string) => void;
  pushToast: (message: string, variant?: ToastItem['variant']) => void;
  login: (payload: LoginPayload) => Promise<AuthSession>;
  register: (payload: RegisterPayload) => Promise<AuthSession>;
  logout: () => Promise<void>;
  refreshData: () => Promise<void>;

  // Patient helpers
  updatePatientProfile: (
    patientId: string,
    patch: Partial<PatientProfile> & { currentPassword?: string; newPassword?: string }
  ) => Promise<void>;
  uploadConsultation: (
    record: Omit<ConsultationRecord, 'id'>
  ) => Promise<ConsultationRecord>;
  addTreatment: (treatment: Omit<TreatmentRecord, 'id'>) => Promise<void>;
  updateTreatment: (
    treatmentId: string,
    treatment: Omit<TreatmentRecord, 'id' | 'patientId'>
  ) => Promise<void>;
  addSymptom: (symptom: Omit<SymptomLog, 'id'>) => Promise<void>;
  deleteSymptom: (symptomId: string) => Promise<void>;
  respondToAccessRequest: (requestId: string, decision: 'approved' | 'declined') => Promise<void>;
  grantDoctorAccess: (
    patientId: string,
    doctorId: string,
    sharedSummary: boolean,
    sharedConsultationIds: string[]
  ) => Promise<void>;
  revokeDoctorAccess: (patientId: string, doctorId: string) => Promise<void>;
  bookAppointment: (payload: BookAppointmentPayload) => Promise<AppointmentItem>;
  updateAppointmentStatus: (
    appointmentId: string,
    status: 'Scheduled' | 'Completed' | 'Cancelled'
  ) => Promise<AppointmentItem>;

  // Doctor helpers
  updateDoctorProfile: (
    doctorId: string,
    patch: Partial<DoctorProfile> & { currentPassword?: string; newPassword?: string }
  ) => Promise<void>;
  sendAccessRequest: (doctorId: string, patientId: string) => Promise<AccessRequest>;
  logAccessHistory: (
    patientId: string,
    doctorId: string,
    recordViewed: string
  ) => void;
  saveConsultationByDoctor: (
    record: Omit<ConsultationRecord, 'id'>,
    updateFollowUp?: { date: string; instructions: string }
  ) => Promise<ConsultationRecord>;
  createFollowUp: (payload: CreateFollowUpPayload) => Promise<FollowUpRecord>;
  updateFollowUpStatus: (
    followUpId: string,
    status: 'Upcoming' | 'Completed' | 'Cancelled'
  ) => Promise<FollowUpRecord>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState>(EMPTY_APP_STATE);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (message: string, variant: ToastItem['variant'] = 'success') => {
      const id = uid('toast');
      setToasts((prev) => [...prev, { id, variant, message }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4000);
    },
    []
  );

  const refreshData = useCallback(async () => {
    const nextState = await apiService.getBootstrap();
    setState(nextState);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const me = await apiService.getMe();
        if (!active) return;
        setSession(me);
        if (me) {
          const nextState = await apiService.getBootstrap();
          if (active) setState(nextState);
        }
      } catch {
        if (active) {
          setSession(null);
          setState(EMPTY_APP_STATE);
        }
      } finally {
        if (active) setAuthLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(
    async (payload: LoginPayload): Promise<AuthSession> => {
      const auth = await apiService.login(payload);
      setSession(auth);
      await refreshData();
      pushToast(`Signed in as ${auth.name}`, 'success');
      return auth;
    },
    [refreshData, pushToast]
  );

  const register = useCallback(
    async (payload: RegisterPayload): Promise<AuthSession> => {
      const auth = await apiService.register(payload);
      setSession(auth);
      await refreshData();
      pushToast(
        auth.role === 'patient'
          ? `Patient account created (${auth.userId})`
          : `Doctor account created for ${auth.name}`,
        'success'
      );
      return auth;
    },
    [refreshData, pushToast]
  );

  const logout = useCallback(async () => {
    try {
      await apiService.logout();
    } catch {
      // Clear local session regardless of network hiccup
    }
    setSession(null);
    setState(EMPTY_APP_STATE);
    pushToast('Signed out of SwasthyaLink', 'info');
  }, [pushToast]);

  const updatePatientProfile = useCallback(
    async (
      patientId: string,
      patch: Partial<PatientProfile> & { currentPassword?: string; newPassword?: string }
    ) => {
      const res = await apiService.updatePatientProfile(patientId, patch);
      setState((prev) => ({
        ...prev,
        patients: prev.patients.map((p) => (p.id === patientId ? res.patient : p)),
      }));
      setSession(res.session);
    },
    []
  );

  const uploadConsultation = useCallback(
    async (record: Omit<ConsultationRecord, 'id'>): Promise<ConsultationRecord> => {
      const created = await apiService.uploadConsultation(record.patientId, record);
      await refreshData();
      pushToast('Record added to your medical timeline', 'success');
      return created;
    },
    [refreshData, pushToast]
  );

  const addTreatment = useCallback(
    async (treatment: Omit<TreatmentRecord, 'id'>) => {
      await apiService.addTreatment(treatment.patientId, treatment);
      await refreshData();
      pushToast('Treatment added', 'success');
    },
    [refreshData, pushToast]
  );

  const updateTreatment = useCallback(
    async (
      treatmentId: string,
      treatment: Omit<TreatmentRecord, 'id' | 'patientId'>
    ) => {
      await apiService.updateTreatment(treatmentId, treatment);
      await refreshData();
      pushToast('Treatment updated', 'success');
    },
    [refreshData, pushToast]
  );

  const addSymptom = useCallback(
    async (symptom: Omit<SymptomLog, 'id'>) => {
      await apiService.addSymptom(symptom.patientId, symptom);
      await refreshData();
      pushToast('Symptom logged to your tracker', 'success');
    },
    [refreshData, pushToast]
  );

  const deleteSymptom = useCallback(
    async (symptomId: string) => {
      await apiService.deleteSymptom(symptomId);
      setState((prev) => ({
        ...prev,
        symptoms: prev.symptoms.filter((s) => s.id !== symptomId),
      }));
      pushToast('Symptom entry removed', 'info');
    },
    [pushToast]
  );

  const respondToAccessRequest = useCallback(
    async (requestId: string, decision: 'approved' | 'declined') => {
      await apiService.respondToAccessRequest(requestId, decision);
      await refreshData();
      pushToast(
        decision === 'approved' ? 'Doctor access approved' : 'Access request declined',
        decision === 'approved' ? 'success' : 'info'
      );
    },
    [refreshData, pushToast]
  );

  const grantDoctorAccess = useCallback(
    async (
      _patientId: string,
      doctorId: string,
      sharedSummary: boolean,
      sharedConsultationIds: string[]
    ) => {
      await apiService.grantDoctorAccess(doctorId, sharedSummary, sharedConsultationIds);
      await refreshData();
      pushToast('Doctor access permissions updated', 'success');
    },
    [refreshData, pushToast]
  );

  const revokeDoctorAccess = useCallback(
    async (_patientId: string, doctorId: string) => {
      await apiService.revokeDoctorAccess(doctorId);
      await refreshData();
      pushToast('Doctor access removed', 'info');
    },
    [refreshData, pushToast]
  );

  const bookAppointment = useCallback(
    async (payload: BookAppointmentPayload): Promise<AppointmentItem> => {
      const created = await apiService.bookAppointment(payload);
      await refreshData();
      pushToast('Appointment booked', 'success');
      return created;
    },
    [refreshData, pushToast]
  );

  const updateAppointmentStatus = useCallback(
    async (
      appointmentId: string,
      status: 'Scheduled' | 'Completed' | 'Cancelled'
    ): Promise<AppointmentItem> => {
      const updated = await apiService.updateAppointmentStatus(appointmentId, status);
      await refreshData();
      pushToast(`Appointment marked as ${status}`, 'info');
      return updated;
    },
    [refreshData, pushToast]
  );

  const updateDoctorProfile = useCallback(
    async (
      doctorId: string,
      patch: Partial<DoctorProfile> & { currentPassword?: string; newPassword?: string }
    ) => {
      const res = await apiService.updateDoctorProfile(doctorId, patch);
      setState((prev) => ({
        ...prev,
        doctors: prev.doctors.map((d) => (d.id === doctorId ? res.doctor : d)),
      }));
      setSession(res.session);
    },
    []
  );

  const sendAccessRequest = useCallback(
    async (_doctorId: string, patientIdRaw: string): Promise<AccessRequest> => {
      const created = await apiService.sendAccessRequest(patientIdRaw);
      await refreshData();
      pushToast(`Access request sent to ${created.patientName}`, 'success');
      return created;
    },
    [refreshData, pushToast]
  );

  const logAccessHistory = useCallback(
    (patientId: string, _doctorId: string, recordViewed: string) => {
      apiService.logAccessHistory(patientId, recordViewed).catch(() => {
        // Ignore non-blocking audit log failures
      });
    },
    []
  );

  const saveConsultationByDoctor = useCallback(
    async (
      record: Omit<ConsultationRecord, 'id'>,
      updateFollowUp?: { date: string; instructions: string }
    ): Promise<ConsultationRecord> => {
      const payload = {
        ...record,
        followUpDate: updateFollowUp?.date ?? record.followUpDate,
        followUpInstructions: updateFollowUp?.instructions ?? record.followUpInstructions,
      };
      const created = await apiService.saveConsultationByDoctor(payload);
      await refreshData();
      pushToast('Consultation & prescription saved', 'success');
      return created;
    },
    [refreshData, pushToast]
  );

  const createFollowUp = useCallback(
    async (payload: CreateFollowUpPayload): Promise<FollowUpRecord> => {
      const created = await apiService.createFollowUp(payload);
      await refreshData();
      pushToast('Follow-up scheduled', 'success');
      return created;
    },
    [refreshData, pushToast]
  );

  const updateFollowUpStatus = useCallback(
    async (
      followUpId: string,
      status: 'Upcoming' | 'Completed' | 'Cancelled'
    ): Promise<FollowUpRecord> => {
      const updated = await apiService.updateFollowUpStatus(followUpId, status);
      await refreshData();
      pushToast(`Follow-up marked as ${status}`, 'info');
      return updated;
    },
    [refreshData, pushToast]
  );

  return (
    <AppContext.Provider
      value={{
        state,
        session,
        authLoading,
        toasts,
        dismissToast,
        pushToast,
        login,
        register,
        logout,
        refreshData,
        updatePatientProfile,
        uploadConsultation,
        addTreatment,
        updateTreatment,
        addSymptom,
        deleteSymptom,
        respondToAccessRequest,
        grantDoctorAccess,
        revokeDoctorAccess,
        bookAppointment,
        updateAppointmentStatus,
        updateDoctorProfile,
        sendAccessRequest,
        logAccessHistory,
        saveConsultationByDoctor,
        createFollowUp,
        updateFollowUpStatus,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return ctx;
}

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  apiService,
  loadLocalSession,
  loadLocalState,
  saveLocalSession,
  saveLocalState,
  type LoginPayload,
  type RegisterPayload,
} from '../services/api';
import type {
  AccessHistoryEntry,
  AccessRequest,
  AppState,
  AuthSession,
  ConsultationRecord,
  DoctorProfile,
  PatientProfile,
  SymptomLog,
  TreatmentRecord,
} from '../types';
import { formatDate, formatTimestampNow, generatePatientId, getTodayISO, uid } from '../utils/formatters';

export interface ToastItem {
  id: string;
  variant: 'success' | 'error' | 'info';
  message: string;
}

interface AppContextValue {
  state: AppState;
  session: AuthSession | null;
  toasts: ToastItem[];
  dismissToast: (id: string) => void;
  pushToast: (message: string, variant?: ToastItem['variant']) => void;
  login: (payload: LoginPayload) => Promise<AuthSession>;
  register: (payload: RegisterPayload) => Promise<AuthSession>;
  logout: () => void;
  resetDemo: () => void;

  // Patient helpers
  updatePatientProfile: (patientId: string, patch: Partial<PatientProfile>) => Promise<void>;
  uploadConsultation: (
    record: Omit<ConsultationRecord, 'id'>
  ) => Promise<ConsultationRecord>;
  addTreatment: (treatment: Omit<TreatmentRecord, 'id'>) => Promise<void>;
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

  // Doctor helpers
  updateDoctorProfile: (doctorId: string, patch: Partial<DoctorProfile>) => Promise<void>;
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
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState>(() => loadLocalState());
  const [session, setSession] = useState<AuthSession | null>(() => loadLocalSession());
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  useEffect(() => {
    saveLocalState(state);
  }, [state]);

  useEffect(() => {
    saveLocalSession(session);
  }, [session]);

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

  const login = useCallback(
    async (payload: LoginPayload): Promise<AuthSession> => {
      const auth = await apiService.login(state, payload);
      setSession(auth);
      pushToast(`Signed in as ${auth.name}`, 'success');
      return auth;
    },
    [state, pushToast]
  );

  const register = useCallback(
    async (payload: RegisterPayload): Promise<AuthSession> => {
      await apiService.simulateSave(null, 350);
      const emailLower = payload.email.trim().toLowerCase();
      const exists = state.credentials.some(
        (c) => c.role === payload.role && c.email.toLowerCase() === emailLower
      );
      if (exists) {
        throw new Error(`A ${payload.role} account with this email already exists.`);
      }

      if (payload.role === 'patient') {
        const newId = generatePatientId(state.patients.map((p) => p.id));
        const newPatient: PatientProfile = {
          id: newId,
          fullName: payload.fullName.trim(),
          email: payload.email.trim(),
          dateOfBirth: '1995-01-01',
          age: 31,
          gender: 'Other',
          bloodGroup: payload.bloodGroup || 'O+',
          phone: payload.phone.trim(),
          allergies: [],
          medicationAllergiesText: 'None reported',
          otherAllergiesText: 'None reported',
          primaryCondition: 'General wellness',
          conditionsSummary: 'No chronic conditions recorded',
          conditionsDiagnosed: 'Registered via demo signup',
          deficiencies: 'None reported',
          otherConditions: 'None reported',
          precautions: 'None recorded yet.',
          importantNotes: 'Update your profile to complete medical history.',
          emergencyContact: {
            name: 'Emergency Contact',
            relation: 'Family',
            phone: payload.phone.trim(),
          },
          joinedDate: getTodayISO(),
          lastVisitDate: getTodayISO(),
        };

        const auth: AuthSession = {
          role: 'patient',
          userId: newId,
          name: newPatient.fullName,
          email: newPatient.email,
        };

        setState((prev) => ({
          ...prev,
          patients: [newPatient, ...prev.patients],
          credentials: [
            ...prev.credentials,
            {
              id: newId,
              role: 'patient',
              name: newPatient.fullName,
              email: newPatient.email,
              password: payload.password,
            },
          ],
        }));
        setSession(auth);
        pushToast(`Demo patient account created (${newId})`, 'success');
        return auth;
      } else {
        const newDocId = uid('doc');
        const newDoc: DoctorProfile = {
          id: newDocId,
          name: payload.fullName.trim().startsWith('Dr.')
            ? payload.fullName.trim()
            : `Dr. ${payload.fullName.trim()}`,
          email: payload.email.trim(),
          registrationId: `MMC-2026-${Math.floor(10000 + Math.random() * 89999)}`,
          qualification: 'MBBS',
          speciality: payload.speciality?.trim() || 'General Physician',
          clinic: payload.clinic?.trim() || 'SwasthyaLink Partner Clinic',
          city: 'Pune',
          phone: payload.phone.trim(),
        };

        const auth: AuthSession = {
          role: 'doctor',
          userId: newDocId,
          name: newDoc.name,
          email: newDoc.email,
        };

        setState((prev) => ({
          ...prev,
          doctors: [...prev.doctors, newDoc],
          credentials: [
            ...prev.credentials,
            {
              id: newDocId,
              role: 'doctor',
              name: newDoc.name,
              email: newDoc.email,
              password: payload.password,
            },
          ],
        }));
        setSession(auth);
        pushToast(`Demo doctor account created for ${newDoc.name}`, 'success');
        return auth;
      }
    },
    [state.credentials, state.patients, pushToast]
  );

  const logout = useCallback(() => {
    setSession(null);
    pushToast('Signed out of SwasthyaLink demo session', 'info');
  }, [pushToast]);

  const resetDemo = useCallback(() => {
    const fresh = apiService.resetDemoData();
    setState(fresh);
    setSession(null);
    pushToast('Demo data restored to initial sample state', 'info');
  }, [pushToast]);

  const updatePatientProfile = useCallback(
    async (patientId: string, patch: Partial<PatientProfile>) => {
      await apiService.simulateSave(patch, 260);
      setState((prev) => ({
        ...prev,
        patients: prev.patients.map((p) => (p.id === patientId ? { ...p, ...patch } : p)),
        credentials: prev.credentials.map((c) =>
          c.id === patientId && patch.fullName ? { ...c, name: patch.fullName } : c
        ),
      }));
      setSession((prev) =>
        prev && prev.userId === patientId && patch.fullName
          ? { ...prev, name: patch.fullName }
          : prev
      );
    },
    []
  );

  const uploadConsultation = useCallback(
    async (record: Omit<ConsultationRecord, 'id'>): Promise<ConsultationRecord> => {
      const created: ConsultationRecord = { ...record, id: uid('cons') };
      await apiService.simulateSave(created, 320);
      setState((prev) => ({
        ...prev,
        consultations: [created, ...prev.consultations],
        patients: prev.patients.map((p) =>
          p.id === record.patientId && record.date > p.lastVisitDate
            ? { ...p, lastVisitDate: record.date }
            : p
        ),
      }));
      pushToast('Record added to your medical timeline', 'success');
      return created;
    },
    [pushToast]
  );

  const addTreatment = useCallback(
    async (treatment: Omit<TreatmentRecord, 'id'>) => {
      const created: TreatmentRecord = { ...treatment, id: uid('tx') };
      await apiService.simulateSave(created, 200);
      setState((prev) => ({ ...prev, treatments: [created, ...prev.treatments] }));
      pushToast('Treatment added', 'success');
    },
    [pushToast]
  );

  const addSymptom = useCallback(
    async (symptom: Omit<SymptomLog, 'id'>) => {
      const created: SymptomLog = { ...symptom, id: uid('sym') };
      await apiService.simulateSave(created, 200);
      setState((prev) => ({ ...prev, symptoms: [created, ...prev.symptoms] }));
      pushToast('Symptom logged to your tracker', 'success');
    },
    [pushToast]
  );

  const deleteSymptom = useCallback(
    async (symptomId: string) => {
      await apiService.simulateSave(symptomId, 160);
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
      await apiService.simulateSave(decision, 240);
      setState((prev) => {
        const req = prev.accessRequests.find((r) => r.id === requestId);
        if (!req) return prev;

        const updatedRequests = prev.accessRequests.map((r) =>
          r.id === requestId ? { ...r, status: decision } : r
        );

        let updatedGrants = [...prev.accessGrants];
        if (decision === 'approved') {
          const existingGrant = updatedGrants.find(
            (g) => g.patientId === req.patientId && g.doctorId === req.doctorId
          );
          const patientConsults = prev.consultations
            .filter((c) => c.patientId === req.patientId)
            .map((c) => c.id);

          if (existingGrant) {
            updatedGrants = updatedGrants.map((g) =>
              g.id === existingGrant.id
                ? {
                    ...g,
                    status: 'allowed',
                    sharedSummary: true,
                    grantedDate: getTodayISO(),
                  }
                : g
            );
          } else {
            updatedGrants.unshift({
              id: uid('grant'),
              patientId: req.patientId,
              doctorId: req.doctorId,
              grantedDate: getTodayISO(),
              sharedSummary: true,
              sharedConsultationIds: patientConsults.slice(0, 1),
              status: 'allowed',
            });
          }
        }

        return {
          ...prev,
          accessRequests: updatedRequests,
          accessGrants: updatedGrants,
        };
      });
      pushToast(
        decision === 'approved'
          ? 'Doctor access approved'
          : 'Access request declined',
        decision === 'approved' ? 'success' : 'info'
      );
    },
    [pushToast]
  );

  const grantDoctorAccess = useCallback(
    async (
      patientId: string,
      doctorId: string,
      sharedSummary: boolean,
      sharedConsultationIds: string[]
    ) => {
      await apiService.simulateSave(null, 240);
      setState((prev) => {
        const existing = prev.accessGrants.find(
          (g) => g.patientId === patientId && g.doctorId === doctorId
        );
        const updatedGrants = existing
          ? prev.accessGrants.map((g) =>
              g.id === existing.id
                ? {
                    ...g,
                    status: 'allowed' as const,
                    grantedDate: getTodayISO(),
                    sharedSummary,
                    sharedConsultationIds,
                  }
                : g
            )
          : [
              {
                id: uid('grant'),
                patientId,
                doctorId,
                grantedDate: getTodayISO(),
                sharedSummary,
                sharedConsultationIds,
                status: 'allowed' as const,
              },
              ...prev.accessGrants,
            ];

        // Also mark any pending request from this doctor as approved
        const updatedRequests = prev.accessRequests.map((r) =>
          r.patientId === patientId && r.doctorId === doctorId && r.status === 'pending'
            ? { ...r, status: 'approved' as const }
            : r
        );

        return {
          ...prev,
          accessGrants: updatedGrants,
          accessRequests: updatedRequests,
        };
      });
      pushToast('Doctor access permissions updated', 'success');
    },
    [pushToast]
  );

  const revokeDoctorAccess = useCallback(
    async (patientId: string, doctorId: string) => {
      await apiService.simulateSave(null, 220);
      setState((prev) => ({
        ...prev,
        accessGrants: prev.accessGrants.map((g) =>
          g.patientId === patientId && g.doctorId === doctorId
            ? { ...g, status: 'revoked' }
            : g
        ),
      }));
      pushToast('Doctor access removed', 'info');
    },
    [pushToast]
  );

  const updateDoctorProfile = useCallback(
    async (doctorId: string, patch: Partial<DoctorProfile>) => {
      await apiService.simulateSave(patch, 260);
      setState((prev) => ({
        ...prev,
        doctors: prev.doctors.map((d) => (d.id === doctorId ? { ...d, ...patch } : d)),
        credentials: prev.credentials.map((c) =>
          c.id === doctorId && patch.name ? { ...c, name: patch.name } : c
        ),
      }));
      setSession((prev) =>
        prev && prev.userId === doctorId && patch.name ? { ...prev, name: patch.name } : prev
      );
    },
    []
  );

  const sendAccessRequest = useCallback(
    async (doctorId: string, patientIdRaw: string): Promise<AccessRequest> => {
      await apiService.simulateSave(null, 280);
      const patientId = patientIdRaw.trim().toUpperCase();
      const patient = state.patients.find((p) => p.id.toUpperCase() === patientId);
      const doctor = state.doctors.find((d) => d.id === doctorId);

      if (!doctor) {
        throw new Error('Active doctor profile not found.');
      }

      if (!patient) {
        throw new Error(
          `No patient found with ID "${patientId}". Try SL-IN-48219, SL-IN-64208, or SL-IN-72310.`
        );
      }

      const alreadyApproved = state.accessGrants.some(
        (g) => g.patientId === patient.id && g.doctorId === doctor.id && g.status === 'allowed'
      );
      if (alreadyApproved) {
        throw new Error(`${patient.fullName} (${patient.id}) has already granted you access.`);
      }

      const alreadyPending = state.accessRequests.some(
        (r) => r.patientId === patient.id && r.doctorId === doctor.id && r.status === 'pending'
      );
      if (alreadyPending) {
        throw new Error(`An access request for ${patient.fullName} (${patient.id}) is already pending.`);
      }

      const newReq: AccessRequest = {
        id: uid('req'),
        patientId: patient.id,
        patientName: patient.fullName,
        doctorId: doctor.id,
        doctorName: doctor.name,
        doctorSpeciality: doctor.speciality,
        clinic: doctor.clinic.split(',')[0] || doctor.clinic,
        requestedOn: getTodayISO(),
        status: 'pending',
      };

      setState((prev) => ({
        ...prev,
        accessRequests: [newReq, ...prev.accessRequests],
      }));
      pushToast(`Access request sent to ${patient.fullName}`, 'success');
      return newReq;
    },
    [state.patients, state.doctors, state.accessGrants, pushToast]
  );

  const logAccessHistory = useCallback(
    (patientId: string, doctorId: string, recordViewed: string) => {
      setState((prev) => {
        const doctor = prev.doctors.find((d) => d.id === doctorId);
        if (!doctor) return prev;
        const entry: AccessHistoryEntry = {
          id: uid('ah'),
          patientId,
          doctorId: doctor.id,
          doctorName: doctor.name,
          doctorSpeciality: doctor.speciality,
          recordViewed,
          viewedAt: formatTimestampNow(),
        };
        // Avoid duplicating the exact same log entry within the same minute
        const top = prev.accessHistory[0];
        if (
          top &&
          top.patientId === entry.patientId &&
          top.doctorId === entry.doctorId &&
          top.recordViewed === entry.recordViewed &&
          top.viewedAt === entry.viewedAt
        ) {
          return prev;
        }
        return {
          ...prev,
          accessHistory: [entry, ...prev.accessHistory],
        };
      });
    },
    []
  );

  const saveConsultationByDoctor = useCallback(
    async (
      record: Omit<ConsultationRecord, 'id'>,
      updateFollowUp?: { date: string; instructions: string }
    ): Promise<ConsultationRecord> => {
      const created: ConsultationRecord = { ...record, id: uid('cons') };
      await apiService.simulateSave(created, 350);
      setState((prev) => {
        const newTreatments: TreatmentRecord[] = record.medicines
          .filter((m) => m.name.trim())
          .map((m) => ({
            id: uid('tx'),
            patientId: record.patientId,
            title: `${m.name} ${m.dosage} (${m.mealTiming.toLowerCase()})`.trim(),
            provider: record.doctorName,
            period: `Started ${formatDate(record.date)}`,
            category: 'medication' as const,
            status: 'current' as const,
          }));

        return {
          ...prev,
          consultations: [created, ...prev.consultations],
          treatments: [...newTreatments, ...prev.treatments],
          patients: prev.patients.map((p) => {
            if (p.id !== record.patientId) return p;
            return {
              ...p,
              lastVisitDate: record.date >= p.lastVisitDate ? record.date : p.lastVisitDate,
              nextFollowUpDate: updateFollowUp?.date || p.nextFollowUpDate,
              nextFollowUpDoctor: updateFollowUp?.date ? record.doctorName : p.nextFollowUpDoctor,
              nextFollowUpSpeciality: updateFollowUp?.date
                ? record.doctorSpeciality
                : p.nextFollowUpSpeciality,
              nextFollowUpReason: updateFollowUp?.instructions || p.nextFollowUpReason,
            };
          }),
          accessGrants: prev.accessGrants.map((g) =>
            g.patientId === record.patientId && g.doctorId === record.doctorId
              ? {
                  ...g,
                  sharedConsultationIds: Array.from(
                    new Set([...g.sharedConsultationIds, created.id])
                  ),
                }
              : g
          ),
        };
      });
      pushToast('Consultation & prescription saved', 'success');
      return created;
    },
    [pushToast]
  );

  return (
    <AppContext.Provider
      value={{
        state,
        session,
        toasts,
        dismissToast,
        pushToast,
        login,
        register,
        logout,
        resetDemo,
        updatePatientProfile,
        uploadConsultation,
        addTreatment,
        addSymptom,
        deleteSymptom,
        respondToAccessRequest,
        grantDoctorAccess,
        revokeDoctorAccess,
        updateDoctorProfile,
        sendAccessRequest,
        logAccessHistory,
        saveConsultationByDoctor,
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

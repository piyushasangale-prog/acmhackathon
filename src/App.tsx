import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ToastContainer } from './components/ui/ToastContainer';
import { AppProvider, useApp } from './context/AppContext';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { AccessRequestsPage } from './pages/doctor/AccessRequestsPage';
import { AddConsultationPage } from './pages/doctor/AddConsultationPage';
import { DoctorDashboardPage } from './pages/doctor/DoctorDashboardPage';
import { DoctorProfilePage } from './pages/doctor/DoctorProfilePage';
import { MyPatientsPage } from './pages/doctor/MyPatientsPage';
import { PatientHistoryPage } from './pages/doctor/PatientHistoryPage';
import { AccessHistoryPage } from './pages/patient/AccessHistoryPage';
import { EmergencyCardPage } from './pages/patient/EmergencyCardPage';
import { MyDoctorsPage } from './pages/patient/MyDoctorsPage';
import { PatientDashboardPage } from './pages/patient/PatientDashboardPage';
import { PatientProfilePage } from './pages/patient/PatientProfilePage';
import { RecordsTimelinePage } from './pages/patient/RecordsTimelinePage';
import { ShareAccessPage } from './pages/patient/ShareAccessPage';
import { SymptomTrackerPage } from './pages/patient/SymptomTrackerPage';
import type { UserRole } from './types';

function RequireAuth({ role, children }: { role: UserRole; children: React.ReactElement }) {
  const { session, authLoading, state } = useApp();

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-light-surface text-light-on-surface-variant font-body text-body-md">
        Loading SwasthyaLink...
      </div>
    );
  }

  if (!session) {
    return <Navigate to="/login" replace />;
  }

  if (session.role !== role) {
    return (
      <Navigate
        to={session.role === 'patient' ? '/patient/dashboard' : '/doctor/dashboard'}
        replace
      />
    );
  }

  const hasOwnProfile =
    role === 'patient'
      ? state.patients.some((p) => p.id === session.userId)
      : state.doctors.some((d) => d.id === session.userId);

  if (!hasOwnProfile) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-light-surface text-light-on-surface-variant font-body text-body-md">
        Loading profile...
      </div>
    );
  }

  return children;
}

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter basename={import.meta.env.BASE_URL}>
        <Routes>
          {/* Public Screens */}
          <Route path="/" element={<HomePage />} />
          <Route path="/login" element={<LoginPage />} />

          {/* Patient Portal */}
          <Route path="/patient" element={<Navigate to="/patient/dashboard" replace />} />
          <Route
            path="/patient/dashboard"
            element={
              <RequireAuth role="patient">
                <PatientDashboardPage />
              </RequireAuth>
            }
          />
          <Route
            path="/patient/records"
            element={
              <RequireAuth role="patient">
                <RecordsTimelinePage />
              </RequireAuth>
            }
          />
          <Route
            path="/patient/symptoms"
            element={
              <RequireAuth role="patient">
                <SymptomTrackerPage />
              </RequireAuth>
            }
          />
          <Route
            path="/patient/doctors"
            element={
              <RequireAuth role="patient">
                <MyDoctorsPage />
              </RequireAuth>
            }
          />
          <Route
            path="/patient/share-access"
            element={
              <RequireAuth role="patient">
                <ShareAccessPage />
              </RequireAuth>
            }
          />
          <Route
            path="/patient/emergency-card"
            element={
              <RequireAuth role="patient">
                <EmergencyCardPage />
              </RequireAuth>
            }
          />
          <Route
            path="/patient/access-history"
            element={
              <RequireAuth role="patient">
                <AccessHistoryPage />
              </RequireAuth>
            }
          />
          <Route
            path="/patient/profile"
            element={
              <RequireAuth role="patient">
                <PatientProfilePage />
              </RequireAuth>
            }
          />

          {/* Doctor Portal */}
          <Route path="/doctor" element={<Navigate to="/doctor/dashboard" replace />} />
          <Route
            path="/doctor/dashboard"
            element={
              <RequireAuth role="doctor">
                <DoctorDashboardPage />
              </RequireAuth>
            }
          />
          <Route
            path="/doctor/patients"
            element={
              <RequireAuth role="doctor">
                <MyPatientsPage />
              </RequireAuth>
            }
          />
          <Route
            path="/doctor/patients/:patientId"
            element={
              <RequireAuth role="doctor">
                <PatientHistoryPage />
              </RequireAuth>
            }
          />
          <Route
            path="/doctor/patients/:patientId/consultations/new"
            element={
              <RequireAuth role="doctor">
                <AddConsultationPage />
              </RequireAuth>
            }
          />
          <Route
            path="/doctor/access-requests"
            element={
              <RequireAuth role="doctor">
                <AccessRequestsPage />
              </RequireAuth>
            }
          />
          <Route
            path="/doctor/profile"
            element={
              <RequireAuth role="doctor">
                <DoctorProfilePage />
              </RequireAuth>
            }
          />

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <ToastContainer />
      </BrowserRouter>
    </AppProvider>
  );
}

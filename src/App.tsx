import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ToastContainer } from './components/ui/ToastContainer';
import { AppProvider } from './context/AppContext';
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
          <Route path="/patient/dashboard" element={<PatientDashboardPage />} />
          <Route path="/patient/records" element={<RecordsTimelinePage />} />
          <Route path="/patient/symptoms" element={<SymptomTrackerPage />} />
          <Route path="/patient/doctors" element={<MyDoctorsPage />} />
          <Route path="/patient/share-access" element={<ShareAccessPage />} />
          <Route path="/patient/emergency-card" element={<EmergencyCardPage />} />
          <Route path="/patient/access-history" element={<AccessHistoryPage />} />
          <Route path="/patient/profile" element={<PatientProfilePage />} />

          {/* Doctor Portal */}
          <Route path="/doctor" element={<Navigate to="/doctor/dashboard" replace />} />
          <Route path="/doctor/dashboard" element={<DoctorDashboardPage />} />
          <Route path="/doctor/patients" element={<MyPatientsPage />} />
          <Route path="/doctor/patients/:patientId" element={<PatientHistoryPage />} />
          <Route
            path="/doctor/patients/:patientId/consultations/new"
            element={<AddConsultationPage />}
          />
          <Route path="/doctor/access-requests" element={<AccessRequestsPage />} />
          <Route path="/doctor/profile" element={<DoctorProfilePage />} />

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <ToastContainer />
      </BrowserRouter>
    </AppProvider>
  );
}

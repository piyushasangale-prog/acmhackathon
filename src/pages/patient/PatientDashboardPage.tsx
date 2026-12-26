import { useState } from 'react';
import { Link } from 'react-router-dom';
import { PortalLayout } from '../../components/layout/PortalLayout';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Icon } from '../../components/ui/Icon';
import { useApp } from '../../context/AppContext';
import { formatDate, formatShortDate, getTodayISO } from '../../utils/formatters';

export function PatientDashboardPage() {
  const { state, session, respondToAccessRequest, updateAppointmentStatus } = useApp();
  const [busyRequestId, setBusyRequestId] = useState<string | null>(null);
  const [busyAptId, setBusyAptId] = useState<string | null>(null);

  const patient =
    state.patients.find((p) => p.id === session?.userId) || state.patients[0];

  const todayISO = getTodayISO();
  const patientFollowUps = (state.followUps || [])
    .filter((f) => f.patientId === patient.id)
    .sort((a, b) => a.followUpDate.localeCompare(b.followUpDate));
  const upcomingFollowUps = patientFollowUps.filter(
    (f) => f.status === 'Upcoming' && f.followUpDate >= todayISO
  );
  const otherFollowUps = patientFollowUps.filter(
    (f) => !(f.status === 'Upcoming' && f.followUpDate >= todayISO)
  );
  const nextFollowUp = upcomingFollowUps[0];

  const patientAppointments = state.appointments
    .filter((a) => a.patientId === patient.id)
    .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));

  const handleCancelAppointment = async (aptId: string) => {
    setBusyAptId(aptId);
    try {
      await updateAppointmentStatus(aptId, 'Cancelled');
    } finally {
      setBusyAptId(null);
    }
  };

  const patientConsults = state.consultations
    .filter((c) => c.patientId === patient.id)
    .sort((a, b) => b.date.localeCompare(a.date));
  const latestConsult = patientConsults[0];
  const latestMed = latestConsult?.medicines[0];

  const currentMedTreatment = state.treatments.find(
    (t) => t.patientId === patient.id && t.status === 'current' && t.category === 'medication'
  );

  const pendingRequests = state.accessRequests.filter(
    (r) => r.patientId === patient.id && r.status === 'pending'
  );

  const handleDecision = async (requestId: string, decision: 'approved' | 'declined') => {
    setBusyRequestId(requestId);
    try {
      await respondToAccessRequest(requestId, decision);
    } finally {
      setBusyRequestId(null);
    }
  };

  return (
    <PortalLayout portal="patient">
      <div className="max-w-5xl flex flex-col gap-6">
        {/* Page Header */}
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-light-outline-variant pb-4">
          <div className="min-w-0">
            <h1 className="font-headline text-headline-lg text-light-on-surface">
              Patient Dashboard
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant mt-0.5">
              {patient.fullName} • {patient.age} yrs, {patient.gender} • Blood Group{' '}
              {patient.bloodGroup}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              to="/patient/symptoms"
              className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded bg-light-surface-container-lowest text-light-primary border border-light-outline-variant hover:bg-light-primary-container hover:border-light-primary transition-colors duration-state-change ease-state-change font-label text-label-lg"
            >
              <Icon name="vital_signs" size={18} />
              <span>Symptom Tracker</span>
            </Link>
            <Link
              to="/patient/doctors"
              className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded bg-light-surface-container-lowest text-light-primary border border-light-outline-variant hover:bg-light-primary-container hover:border-light-primary transition-colors duration-state-change ease-state-change font-label text-label-lg"
            >
              <Icon name="stethoscope" size={18} />
              <span>My Doctors</span>
            </Link>
            <Link
              to="/patient/records?upload=1"
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-light-primary text-light-on-primary border border-light-primary hover:bg-light-on-primary-container transition-colors duration-state-change ease-state-change font-label text-label-lg"
            >
              <Icon name="upload_file" size={18} />
              <span>Upload Record</span>
            </Link>
          </div>
        </header>

        {/* Allergy Warning on Top */}
        {patient.allergies.length > 0 ? (
          <Alert variant="allergy">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-label text-label-lg text-light-on-error-container">
                Allergy Warning:
              </span>
              <span className="font-body text-body-md text-light-on-error-container">
                {patient.allergies.join(', ')}
              </span>
            </div>
          </Alert>
        ) : (
          <Alert variant="info">
            <span className="font-body text-body-md">
              No medication allergies recorded. Update your{' '}
              <Link to="/patient/profile" className="text-light-primary font-semibold hover:underline">
                Profile
              </Link>{' '}
              if needed.
            </span>
          </Alert>
        )}

        {/* Summary Grid: Conditions, Medicines, Next Follow-up */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-stretch">
          <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-5 flex flex-col gap-3">
            <header className="flex items-center justify-between gap-2">
              <h2 className="font-title text-title-md text-light-on-surface">
                Medical Conditions
              </h2>
              <Icon name="monitoring" size={20} className="text-light-primary" />
            </header>
            <div className="flex flex-col gap-1">
              <p className="font-body text-body-lg text-light-on-surface font-semibold">
                {patient.primaryCondition}
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                {patient.conditionsDiagnosed}
              </p>
            </div>
          </article>

          <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-5 flex flex-col gap-3">
            <header className="flex items-center justify-between gap-2">
              <h2 className="font-title text-title-md text-light-on-surface">
                Active Medicines
              </h2>
              <Icon name="medication" size={20} className="text-light-primary" />
            </header>
            <div className="flex flex-col gap-1">
              <p className="font-body text-body-lg text-light-on-surface font-semibold">
                {latestMed
                  ? `${latestMed.name} ${latestMed.dosage}`
                  : currentMedTreatment
                  ? currentMedTreatment.title
                  : 'No active medicines'}
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                {latestMed
                  ? `${latestMed.frequency} • ${latestMed.mealTiming}`
                  : currentMedTreatment
                  ? currentMedTreatment.period
                  : 'Prescriptions will appear here'}
              </p>
            </div>
          </article>

          <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-5 flex flex-col gap-3">
            <header className="flex items-center justify-between gap-2">
              <h2 className="font-title text-title-md text-light-on-surface">Next Follow-Up</h2>
              <Icon name="event" size={20} className="text-light-primary" />
            </header>
            <div className="flex flex-col gap-1">
              <p className="font-body text-body-lg text-light-on-surface font-semibold tabular-nums">
                {nextFollowUp
                  ? formatDate(nextFollowUp.followUpDate)
                  : patient.nextFollowUpDate
                  ? formatDate(patient.nextFollowUpDate)
                  : 'Not scheduled'}
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                {nextFollowUp
                  ? `${nextFollowUp.doctorName || 'Doctor'}${
                      nextFollowUp.doctorSpeciality ? ` • ${nextFollowUp.doctorSpeciality}` : ''
                    }`
                  : patient.nextFollowUpDoctor
                  ? `${patient.nextFollowUpDoctor}${
                      patient.nextFollowUpSpeciality ? ` • ${patient.nextFollowUpSpeciality}` : ''
                    }`
                  : 'No upcoming visit scheduled'}
              </p>
            </div>
          </article>
        </div>

        {/* Latest Prescription & Access Requests */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <article className="lg:col-span-7 h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-5 flex flex-col justify-between gap-4">
            <div className="flex flex-col gap-3">
              <header className="flex flex-wrap items-start justify-between gap-3 border-b border-light-outline-variant pb-3">
                <div>
                  <h2 className="font-title text-title-md text-light-on-surface">
                    Latest Prescription
                  </h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    {latestConsult
                      ? `${formatDate(latestConsult.date)} • ${latestConsult.doctorName} (${latestConsult.doctorSpeciality})`
                      : 'No consultations recorded yet'}
                  </p>
                </div>
                {latestConsult && (
                  <Badge variant="status">
                    {latestConsult.source === 'Doctor Added' ? 'Verified' : 'Uploaded'}
                  </Badge>
                )}
              </header>

              {latestConsult ? (
                <div className="flex flex-col gap-2">
                  <p className="font-body text-body-md text-light-on-surface">
                    <span className="font-semibold">Diagnosis:</span> {latestConsult.diagnosis}
                  </p>
                  <p className="font-body text-body-md text-light-on-surface">
                    <span className="font-semibold">Prescription:</span>{' '}
                    {latestConsult.medicines.length > 0
                      ? latestConsult.medicines
                          .map((m) => `${m.name} ${m.dosage} — ${m.instructions}`)
                          .join('; ')
                      : latestConsult.treatmentPlan || 'See consultation details'}
                  </p>
                  {latestConsult.clinicalAdvice && (
                    <p className="font-body text-body-sm text-light-on-surface-variant">
                      Advice: {latestConsult.clinicalAdvice}
                    </p>
                  )}
                </div>
              ) : (
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Upload your first prescription or lab report to see a summary here.
                </p>
              )}
            </div>
            <footer className="pt-3 border-t border-light-outline-variant flex items-center gap-3">
              <Link
                to="/patient/records"
                className="inline-flex items-center justify-center px-3 py-1.5 rounded bg-light-surface-container-lowest text-light-primary border border-light-outline-variant hover:bg-light-primary-container hover:border-light-primary transition-colors duration-state-change ease-state-change font-label text-label-md"
              >
                View All Records
              </Link>
            </footer>
          </article>

          <article className="lg:col-span-5 h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-5 flex flex-col justify-between gap-4">
            <div className="flex flex-col gap-3">
              <header className="flex items-center justify-between gap-2 border-b border-light-outline-variant pb-3">
                <h2 className="font-title text-title-md text-light-on-surface">
                  Access Requests
                </h2>
                <Badge variant="neutral">
                  {pendingRequests.length} Pending
                </Badge>
              </header>

              {pendingRequests.length > 0 ? (
                <div className="flex flex-col gap-3">
                  {pendingRequests.map((req) => (
                    <div
                      key={req.id}
                      className="p-3 rounded bg-light-surface border border-light-outline-variant flex flex-col gap-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-label text-label-md text-light-on-surface">
                            {req.doctorName}
                          </p>
                          <p className="font-body text-body-sm text-light-on-surface-variant">
                            {req.doctorSpeciality} • {req.clinic}
                          </p>
                        </div>
                        <span className="font-mono text-mono-sm text-light-on-surface-variant shrink-0">
                          {formatShortDate(req.requestedOn)}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 pt-1">
                        <Button
                          size="sm"
                          loading={busyRequestId === req.id}
                          disabled={busyRequestId !== null && busyRequestId !== req.id}
                          onClick={() => handleDecision(req.id, 'approved')}
                        >
                          Allow
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          disabled={busyRequestId !== null}
                          onClick={() => handleDecision(req.id, 'declined')}
                        >
                          Decline
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-3.5 rounded bg-light-surface border border-light-outline-variant">
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    No pending access requests right now.
                  </p>
                </div>
              )}
            </div>
            <footer className="pt-3 border-t border-light-outline-variant flex items-center gap-3">
              <Link
                to="/patient/share-access"
                className="font-label text-label-md text-light-primary hover:underline"
              >
                Manage doctor permissions
              </Link>
            </footer>
          </article>
        </div>

        {/* Follow-ups & Appointments */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <article className="lg:col-span-6 h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-5 flex flex-col gap-4">
            <header className="flex items-center justify-between gap-2 border-b border-light-outline-variant pb-3">
              <h2 className="font-title text-title-md text-light-on-surface">
                Follow-ups
              </h2>
              <Badge variant="status">{upcomingFollowUps.length} Upcoming</Badge>
            </header>
            {patientFollowUps.length > 0 ? (
              <div className="flex flex-col gap-3">
                {upcomingFollowUps.length > 0 && (
                  <div className="flex flex-col gap-2.5">
                    <p className="font-label text-label-sm text-light-primary">
                      Upcoming Follow-ups
                    </p>
                    {upcomingFollowUps.map((fu) => (
                      <div
                        key={fu.id}
                        className="p-3 rounded bg-light-primary-container border border-light-outline-variant flex flex-col gap-1"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono text-mono-sm text-light-primary tabular-nums">
                            {formatDate(fu.followUpDate)}
                          </span>
                          <Badge variant="status">{fu.status}</Badge>
                        </div>
                        <p className="font-label text-label-md text-light-on-surface">
                          {fu.doctorName || 'Doctor'}
                          {fu.doctorSpeciality ? ` (${fu.doctorSpeciality})` : ''}
                        </p>
                        <p className="font-body text-body-sm text-light-on-surface">
                          {fu.notes}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
                {otherFollowUps.length > 0 && (
                  <div className="flex flex-col gap-2.5">
                    <p className="font-label text-label-sm text-light-on-surface-variant">
                      Past / Completed Follow-ups
                    </p>
                    {otherFollowUps.map((fu) => (
                      <div
                        key={fu.id}
                        className="p-3 rounded bg-light-surface border border-light-outline-variant flex flex-col gap-1"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                            {formatDate(fu.followUpDate)}
                          </span>
                          <Badge variant="neutral">{fu.status}</Badge>
                        </div>
                        <p className="font-label text-label-md text-light-on-surface">
                          {fu.doctorName || 'Doctor'}
                        </p>
                        <p className="font-body text-body-sm text-light-on-surface-variant">
                          {fu.notes}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="p-3.5 rounded bg-light-surface border border-light-outline-variant">
                <p className="font-body text-body-md text-light-on-surface-variant">
                  No follow-ups scheduled yet.
                </p>
              </div>
            )}
          </article>

          <article className="lg:col-span-6 h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-5 flex flex-col justify-between gap-4">
            <div className="flex flex-col gap-3">
              <header className="flex items-center justify-between gap-2 border-b border-light-outline-variant pb-3">
                <h2 className="font-title text-title-md text-light-on-surface">
                  Appointments
                </h2>
                <Badge variant="neutral">{patientAppointments.length} Total</Badge>
              </header>
              {patientAppointments.length > 0 ? (
                <div className="flex flex-col gap-2.5">
                  {patientAppointments.map((apt) => (
                    <div
                      key={apt.id}
                      className="p-3 rounded bg-light-surface border border-light-outline-variant flex flex-wrap items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-label text-label-md text-light-on-surface">
                            {apt.doctorName || apt.doctorId}
                          </p>
                          <Badge
                            variant={apt.status === 'Scheduled' ? 'status' : 'neutral'}
                          >
                            {apt.status || 'Scheduled'}
                          </Badge>
                        </div>
                        <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                          {formatDate(apt.date)} • {apt.time} • {apt.reason}
                        </p>
                      </div>
                      {(apt.status || 'Scheduled') === 'Scheduled' && (
                        <Button
                          size="sm"
                          variant="destructive"
                          loading={busyAptId === apt.id}
                          onClick={() => handleCancelAppointment(apt.id)}
                        >
                          Cancel
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-3.5 rounded bg-light-surface border border-light-outline-variant">
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    No appointments booked yet.
                  </p>
                </div>
              )}
            </div>
            <footer className="pt-3 border-t border-light-outline-variant">
              <Link
                to="/patient/doctors"
                className="font-label text-label-md text-light-primary hover:underline"
              >
                Book an appointment with a doctor
              </Link>
            </footer>
          </article>
        </div>
      </div>
    </PortalLayout>
  );
}

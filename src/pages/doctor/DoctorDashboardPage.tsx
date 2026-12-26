import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { PortalLayout } from '../../components/layout/PortalLayout';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Icon } from '../../components/ui/Icon';
import { Modal } from '../../components/ui/Modal';
import { useApp } from '../../context/AppContext';
import { formatDate, getTodayISO } from '../../utils/formatters';

export function DoctorDashboardPage() {
  const { state, session, createFollowUp, updateAppointmentStatus } = useApp();
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');

  // Add Follow-up modal state
  const [fuOpen, setFuOpen] = useState(false);
  const [fuPatientId, setFuPatientId] = useState('');
  const [fuDate, setFuDate] = useState(getTodayISO());
  const [fuNotes, setFuNotes] = useState('');
  const [fuError, setFuError] = useState('');
  const [fuSaving, setFuSaving] = useState(false);
  const [busyAptId, setBusyAptId] = useState<string | null>(null);

  const doctor =
    state.doctors.find((d) => d.id === session?.userId) || state.doctors[0];

  const doctorAppointments = state.appointments
    .filter((a) => a.doctorId === doctor.id)
    .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));

  const scheduledCount = doctorAppointments.filter(
    (a) => (a.status || 'Scheduled') === 'Scheduled'
  ).length;

  const pendingRequests = state.accessRequests.filter(
    (r) => r.doctorId === doctor.id && r.status === 'pending'
  );

  const allowedPatientIds = new Set(
    state.accessGrants
      .filter((g) => g.doctorId === doctor.id && g.status === 'allowed')
      .map((g) => g.patientId)
  );

  const bookedPatientIds = new Set(
    doctorAppointments
      .filter((a) => a.status !== 'Cancelled')
      .map((a) => a.patientId)
  );

  // Only patients assigned to or booked with this doctor
  const ownPatients = state.patients.filter(
    (p) => allowedPatientIds.has(p.id) || bookedPatientIds.has(p.id)
  );

  const newPatients = [...ownPatients]
    .sort((a, b) => b.joinedDate.localeCompare(a.joinedDate))
    .slice(0, 2);

  const recentConsultations = state.consultations
    .filter((c) => c.doctorId === doctor.id)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 2);

  const doctorFollowUps = (state.followUps || [])
    .filter((f) => f.doctorId === doctor.id && f.status === 'Upcoming')
    .sort((a, b) => a.followUpDate.localeCompare(b.followUpDate))
    .slice(0, 3);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    navigate(q ? `/doctor/patients?q=${encodeURIComponent(q)}` : '/doctor/patients');
  };

  const openFollowUpModal = (presetPatientId?: string) => {
    setFuPatientId(presetPatientId || ownPatients[0]?.id || '');
    setFuDate(getTodayISO());
    setFuNotes('');
    setFuError('');
    setFuOpen(true);
  };

  const handleFollowUpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFuError('');
    if (!fuPatientId) {
      setFuError('Please select one of your patients.');
      return;
    }
    if (!fuDate || fuDate < getTodayISO()) {
      setFuError('Follow-up date cannot be in the past.');
      return;
    }
    if (!fuNotes.trim()) {
      setFuError('Please enter follow-up notes.');
      return;
    }
    setFuSaving(true);
    try {
      await createFollowUp({
        patientId: fuPatientId,
        followUpDate: fuDate,
        notes: fuNotes.trim(),
      });
      setFuOpen(false);
    } catch (err) {
      setFuError(err instanceof Error ? err.message : 'Unable to save follow-up.');
    } finally {
      setFuSaving(false);
    }
  };

  const handleAptStatus = async (aptId: string, status: 'Completed' | 'Cancelled') => {
    setBusyAptId(aptId);
    try {
      await updateAppointmentStatus(aptId, status);
    } finally {
      setBusyAptId(null);
    }
  };

  return (
    <PortalLayout portal="doctor">
      <div className="max-w-5xl flex flex-col gap-6">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-light-outline-variant pb-4">
          <div>
            <h1 className="font-headline text-headline-lg text-light-on-surface">
              Doctor Dashboard
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant mt-0.5">
              {doctor.name} • {doctor.speciality} • {doctor.clinic}
            </p>
          </div>
          {ownPatients.length > 0 && (
            <Button onClick={() => openFollowUpModal()}>
              <Icon name="event" size={18} />
              <span>Add Follow-up</span>
            </Button>
          )}
        </header>

        {/* Patient Search */}
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-5 flex flex-col gap-3">
          <h2 className="font-title text-title-md text-light-on-surface">Find Patient</h2>
          <form className="flex flex-wrap items-center gap-3" onSubmit={handleSearch}>
            <div className="relative flex-1 min-w-[220px]">
              <Icon
                name="search"
                size={18}
                className="text-light-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by patient name or Patient ID (e.g. SL-IN-48219)"
                aria-label="Search patients by name or ID"
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest pl-9 pr-3 py-2 font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              />
            </div>
            <Button type="submit">Search Patients</Button>
          </form>
        </section>

        {/* Upcoming Appointments & Pending Access Requests */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <section className="lg:col-span-7 h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-5 flex flex-col gap-4">
            <header className="flex items-center justify-between gap-2 border-b border-light-outline-variant pb-3">
              <h2 className="font-title text-title-md text-light-on-surface">
                Appointments
              </h2>
              <span className="font-label text-label-sm text-light-primary shrink-0">
                {scheduledCount} Scheduled
              </span>
            </header>
            {doctorAppointments.length > 0 ? (
              <div className="divide-y divide-light-outline-variant">
                {doctorAppointments.map((apt) => (
                  <div
                    key={apt.id}
                    className="py-3 first:pt-0 last:pb-0 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-label text-label-md text-light-on-surface">
                          {apt.patientName}{' '}
                          <span className="font-mono text-mono-sm text-light-on-surface-variant">
                            ({apt.patientId})
                          </span>
                        </p>
                        <Badge
                          variant={
                            (apt.status || 'Scheduled') === 'Scheduled' ? 'status' : 'neutral'
                          }
                        >
                          {apt.status || 'Scheduled'}
                        </Badge>
                        {apt.allergyBadge && (
                          <Badge variant="allergy" icon="warning">
                            {apt.allergyBadge}
                          </Badge>
                        )}
                      </div>
                      <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                        {formatDate(apt.date)} • {apt.time} • {apt.reason}
                      </p>
                      {(apt.patientAge !== undefined || apt.patientBloodGroup || apt.patientPhone) && (
                        <p className="font-body text-body-sm text-light-on-surface-variant">
                          {[
                            apt.patientAge !== undefined
                              ? `${apt.patientAge} yrs${apt.patientGender ? `, ${apt.patientGender}` : ''}`
                              : '',
                            apt.patientBloodGroup ? `Blood ${apt.patientBloodGroup}` : '',
                            apt.patientPhone || '',
                          ]
                            .filter(Boolean)
                            .join(' • ')}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {(apt.status || 'Scheduled') === 'Scheduled' && (
                        <Button
                          size="sm"
                          variant="secondary"
                          loading={busyAptId === apt.id}
                          onClick={() => handleAptStatus(apt.id, 'Completed')}
                        >
                          Complete
                        </Button>
                      )}
                      <Link
                        to={`/doctor/patients/${apt.patientId}`}
                        className="inline-flex items-center justify-center px-3 py-1.5 rounded bg-light-surface-container-lowest text-light-primary border border-light-outline-variant hover:bg-light-primary-container hover:border-light-primary font-label text-label-md transition-colors duration-state-change shrink-0"
                      >
                        {allowedPatientIds.has(apt.patientId) ? 'View History' : 'View Details'}
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="font-body text-body-sm text-light-on-surface-variant">
                No appointments scheduled yet.
              </p>
            )}
          </section>

          <section className="lg:col-span-5 h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-5 flex flex-col justify-between gap-4">
            <div className="flex flex-col gap-3">
              <header className="flex items-center justify-between gap-2 border-b border-light-outline-variant pb-3">
                <h2 className="font-title text-title-md text-light-on-surface">
                  Pending Access Requests
                </h2>
                <Badge variant="neutral">{pendingRequests.length} Pending</Badge>
              </header>
              {pendingRequests.length > 0 ? (
                <div className="flex flex-col gap-3">
                  {pendingRequests.slice(0, 3).map((req) => (
                    <div
                      key={req.id}
                      className="p-3 rounded bg-light-surface border border-light-outline-variant flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="font-label text-label-md text-light-on-surface truncate">
                          {req.patientName}
                        </p>
                        <p className="font-mono text-mono-sm text-light-on-surface-variant">
                          ID: {req.patientId}
                        </p>
                      </div>
                      <span className="font-body text-body-sm text-light-on-surface-variant shrink-0">
                        Awaiting approval
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-3.5 rounded bg-light-surface border border-light-outline-variant">
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    All patient access requests have been reviewed.
                  </p>
                </div>
              )}
            </div>
            <footer className="pt-3 border-t border-light-outline-variant">
              <Link
                to="/doctor/access-requests"
                className="font-label text-label-md text-light-primary hover:underline"
              >
                Manage access requests
              </Link>
            </footer>
          </section>
        </div>

        {/* New Patients, Recent Consultations & Pending Follow-ups */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
          <section className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-5 flex flex-col gap-3">
            <header className="flex items-center justify-between gap-2 border-b border-light-outline-variant pb-2.5">
              <h2 className="font-title text-title-md text-light-on-surface">New Patients</h2>
              <span className="font-label text-label-sm text-light-primary">Assigned / Booked</span>
            </header>
            <div className="flex flex-col gap-2.5">
              {newPatients.length > 0 ? (
                newPatients.map((p) => (
                  <Link
                    key={p.id}
                    to={`/doctor/patients/${p.id}`}
                    className="p-3 rounded bg-light-surface border border-light-outline-variant hover:border-light-primary transition-colors"
                  >
                    <p className="font-label text-label-md text-light-on-surface">
                      {p.fullName}{' '}
                      <span className="font-mono text-mono-sm text-light-on-surface-variant">
                        ({p.id})
                      </span>
                    </p>
                    <p className="font-body text-body-sm text-light-on-surface-variant">
                      Joined {formatDate(p.joinedDate)}
                    </p>
                  </Link>
                ))
              ) : (
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  No assigned or booked patients yet.
                </p>
              )}
            </div>
          </section>

          <section className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-5 flex flex-col gap-3">
            <header className="flex items-center justify-between gap-2 border-b border-light-outline-variant pb-2.5">
              <h2 className="font-title text-title-md text-light-on-surface">
                Recent Consultations
              </h2>
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Completed
              </span>
            </header>
            <div className="flex flex-col gap-2.5">
              {recentConsultations.length > 0 ? (
                recentConsultations.map((c) => {
                  const pat = state.patients.find((p) => p.id === c.patientId);
                  return (
                    <Link
                      key={c.id}
                      to={`/doctor/patients/${c.patientId}`}
                      className="p-3 rounded bg-light-surface border border-light-outline-variant hover:border-light-primary transition-colors flex flex-col gap-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-label text-label-md text-light-on-surface truncate">
                          {pat?.fullName || c.patientId}
                        </p>
                        {pat && pat.allergies.length > 0 && (
                          <Badge variant="allergy" icon="warning">
                            {pat.allergies[0]}
                          </Badge>
                        )}
                      </div>
                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        {formatDate(c.date)} • {c.diagnosis.split('—')[0].trim()}
                      </p>
                    </Link>
                  );
                })
              ) : (
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  No recent consultations yet.
                </p>
              )}
            </div>
          </section>

          <section className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-5 flex flex-col gap-3">
            <header className="flex items-center justify-between gap-2 border-b border-light-outline-variant pb-2.5">
              <h2 className="font-title text-title-md text-light-on-surface">
                Pending Follow-Ups
              </h2>
              <span className="font-label text-label-sm text-light-primary">Upcoming</span>
            </header>
            <div className="flex flex-col gap-2.5">
              {doctorFollowUps.length > 0 ? (
                doctorFollowUps.map((fu) => (
                  <Link
                    key={fu.id}
                    to={`/doctor/patients/${fu.patientId}`}
                    className="p-3 rounded bg-light-surface border border-light-outline-variant hover:border-light-primary transition-colors flex flex-col gap-1"
                  >
                    <p className="font-label text-label-md text-light-on-surface truncate">
                      {fu.patientName || fu.patientId}
                    </p>
                    <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                      Due {formatDate(fu.followUpDate)} • {fu.notes}
                    </p>
                  </Link>
                ))
              ) : (
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  No pending follow-ups scheduled.
                </p>
              )}
            </div>
          </section>
        </div>
      </div>

      {/* Add Follow-up Modal */}
      <Modal
        open={fuOpen}
        onClose={() => setFuOpen(false)}
        title="Add Follow-up"
        subtitle="Select one of your assigned or booked patients and add a follow-up date and notes."
        maxWidth="md"
        footer={
          <>
            <Button
              variant="destructive"
              onClick={() => setFuOpen(false)}
              disabled={fuSaving}
            >
              Cancel
            </Button>
            <Button type="submit" form="add-followup-form" loading={fuSaving}>
              Save Follow-up
            </Button>
          </>
        }
      >
        <form id="add-followup-form" onSubmit={handleFollowUpSubmit} className="flex flex-col gap-4" noValidate>
          {fuError && (
            <Alert variant="allergy" compact>
              <span className="font-body text-body-sm">{fuError}</span>
            </Alert>
          )}
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface">Patient</span>
            <select
              value={fuPatientId}
              onChange={(e) => {
                setFuPatientId(e.target.value);
                setFuError('');
              }}
              className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest pl-3 pr-9 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
            >
              {ownPatients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.fullName} ({p.id})
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface">Follow-up Date</span>
            <input
              type="date"
              min={getTodayISO()}
              value={fuDate}
              onChange={(e) => {
                setFuDate(e.target.value);
                setFuError('');
              }}
              className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface tabular-nums focus:border-light-primary focus:ring-1 focus:ring-light-primary"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface">Notes</span>
            <textarea
              rows={3}
              value={fuNotes}
              onChange={(e) => {
                setFuNotes(e.target.value);
                setFuError('');
              }}
              placeholder="e.g. Bring fasting blood glucose report; review medication dosage."
              className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
            />
          </label>
        </form>
      </Modal>
    </PortalLayout>
  );
}

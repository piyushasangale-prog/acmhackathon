import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { PortalLayout } from '../../components/layout/PortalLayout';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Icon } from '../../components/ui/Icon';
import { useApp } from '../../context/AppContext';
import { formatDate } from '../../utils/formatters';

export function DoctorDashboardPage() {
  const { state, session } = useApp();
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');

  const doctor =
    state.doctors.find((d) => d.id === session?.userId) || state.doctors[0];

  const todayAppointments = state.appointments.filter((a) => a.doctorId === doctor.id);

  const pendingRequests = state.accessRequests.filter(
    (r) => r.doctorId === doctor.id && r.status === 'pending'
  );

  const allowedPatientIds = new Set(
    state.accessGrants
      .filter((g) => g.doctorId === doctor.id && g.status === 'allowed')
      .map((g) => g.patientId)
  );

  const newPatients = [...state.patients]
    .sort((a, b) => b.joinedDate.localeCompare(a.joinedDate))
    .slice(0, 2);

  const recentConsultations = state.consultations
    .filter((c) => c.doctorId === doctor.id)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 2);

  const pendingFollowUps = state.patients
    .filter((p) => allowedPatientIds.has(p.id) && p.nextFollowUpDate)
    .sort((a, b) => (a.nextFollowUpDate || '').localeCompare(b.nextFollowUpDate || ''))
    .slice(0, 2);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    navigate(q ? `/doctor/patients?q=${encodeURIComponent(q)}` : '/doctor/patients');
  };

  return (
    <PortalLayout portal="doctor">
      <div className="max-w-5xl flex flex-col gap-6">
        <header className="border-b border-light-outline-variant pb-4">
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Doctor Dashboard
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant mt-0.5">
            {doctor.name} • {doctor.speciality} • {doctor.clinic}
          </p>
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
                Upcoming Appointments (23 Dec 2026)
              </h2>
              <span className="font-label text-label-sm text-light-primary shrink-0">
                {todayAppointments.length} Today
              </span>
            </header>
            <div className="divide-y divide-light-outline-variant">
              {todayAppointments.map((apt) => (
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
                      {apt.allergyBadge && (
                        <Badge variant="allergy" icon="warning">
                          {apt.allergyBadge}
                        </Badge>
                      )}
                    </div>
                    <p className="font-body text-body-sm text-light-on-surface-variant">
                      {apt.reason} • {apt.time}
                    </p>
                  </div>
                  <Link
                    to={`/doctor/patients/${apt.patientId}`}
                    className="inline-flex items-center justify-center px-3 py-1.5 rounded bg-light-surface-container-lowest text-light-primary border border-light-outline-variant hover:bg-light-primary-container hover:border-light-primary font-label text-label-md transition-colors duration-state-change shrink-0"
                  >
                    View History
                  </Link>
                </div>
              ))}
            </div>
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
              <span className="font-label text-label-sm text-light-primary">This Week</span>
            </header>
            <div className="flex flex-col gap-2.5">
              {newPatients.map((p) => (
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
              ))}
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
              {recentConsultations.map((c) => {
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
              })}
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
              {pendingFollowUps.length > 0 ? (
                pendingFollowUps.map((p) => (
                  <Link
                    key={p.id}
                    to={`/doctor/patients/${p.id}`}
                    className="p-3 rounded bg-light-surface border border-light-outline-variant hover:border-light-primary transition-colors flex flex-col gap-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-label text-label-md text-light-on-surface truncate">
                        {p.fullName}
                      </p>
                      {p.allergies.length > 0 && (
                        <Badge variant="allergy" icon="warning">
                          {p.allergies[0]}
                        </Badge>
                      )}
                    </div>
                    <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                      Due {formatDate(p.nextFollowUpDate)} • {p.nextFollowUpReason || 'Review'}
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
    </PortalLayout>
  );
}

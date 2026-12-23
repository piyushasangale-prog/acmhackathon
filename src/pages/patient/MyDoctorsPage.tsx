import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { PortalLayout } from '../../components/layout/PortalLayout';
import { Badge } from '../../components/ui/Badge';
import { EmptyState } from '../../components/ui/EmptyState';
import { Icon } from '../../components/ui/Icon';
import { useApp } from '../../context/AppContext';
import { formatDate } from '../../utils/formatters';

export function MyDoctorsPage() {
  const { state, session } = useApp();
  const patient =
    state.patients.find((p) => p.id === session?.userId) || state.patients[0];

  const [query, setQuery] = useState('');
  const [speciality, setSpeciality] = useState('all');

  const specialities = useMemo(
    () => Array.from(new Set(state.doctors.map((d) => d.speciality))),
    [state.doctors]
  );

  const doctors = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.doctors.filter((d) => {
      const matchesSpec = speciality === 'all' || d.speciality === speciality;
      if (!matchesSpec) return false;
      if (!q) return true;
      return `${d.name} ${d.speciality} ${d.clinic} ${d.registrationId}`
        .toLowerCase()
        .includes(q);
    });
  }, [state.doctors, query, speciality]);

  return (
    <PortalLayout portal="patient">
      <div className="max-w-5xl flex flex-col gap-6">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-light-outline-variant pb-4">
          <div>
            <h1 className="font-headline text-headline-lg text-light-on-surface">
              My Doctors
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant mt-0.5">
              Doctors connected to your SwasthyaLink record and their current access status.
            </p>
          </div>
          <Link
            to="/patient/share-access"
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-light-primary text-light-on-primary border border-light-primary hover:bg-light-on-primary-container transition-colors duration-state-change font-label text-label-lg"
          >
            <Icon name="share" size={18} />
            <span>Manage Access</span>
          </Link>
        </header>

        {/* Search & Filter */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Icon
              name="search"
              size={18}
              className="text-light-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search doctors, clinics, or registration ID..."
              className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest pl-9 pr-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
            />
          </div>
          <select
            value={speciality}
            onChange={(e) => setSpeciality(e.target.value)}
            aria-label="Filter by speciality"
            className="rounded border border-light-outline-variant bg-light-surface-container-lowest pl-3 pr-9 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
          >
            <option value="all">All Specialities</option>
            {specialities.map((spec) => (
              <option key={spec} value={spec}>
                {spec}
              </option>
            ))}
          </select>
        </div>

        {doctors.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-stretch">
            {doctors.map((doc) => {
              const grant = state.accessGrants.find(
                (g) => g.patientId === patient.id && g.doctorId === doc.id && g.status === 'allowed'
              );
              const pendingReq = state.accessRequests.find(
                (r) => r.patientId === patient.id && r.doctorId === doc.id && r.status === 'pending'
              );
              const lastConsult = state.consultations
                .filter((c) => c.patientId === patient.id && c.doctorId === doc.id)
                .sort((a, b) => b.date.localeCompare(a.date))[0];

              return (
                <article
                  key={doc.id}
                  className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-5 flex flex-col justify-between gap-4"
                >
                  <div className="flex flex-col gap-3">
                    <div className="flex items-start justify-between gap-3 border-b border-light-outline-variant pb-3">
                      <div className="min-w-0">
                        <h2 className="font-title text-title-md text-light-on-surface">
                          {doc.name}
                        </h2>
                        <p className="font-body text-body-sm text-light-on-surface-variant">
                          {doc.speciality} • {doc.qualification}
                        </p>
                      </div>
                      {grant ? (
                        <Badge variant="status">Allowed</Badge>
                      ) : pendingReq ? (
                        <Badge variant="neutral">Request Pending</Badge>
                      ) : (
                        <Badge variant="neutral">No Access</Badge>
                      )}
                    </div>

                    <div className="flex flex-col gap-1.5 font-body text-body-sm text-light-on-surface-variant">
                      <p className="flex items-start gap-2">
                        <Icon name="local_hospital" size={16} className="text-light-primary mt-0.5" />
                        <span>{doc.clinic}</span>
                      </p>
                      <p className="flex items-start gap-2">
                        <Icon name="badge" size={16} className="text-light-primary mt-0.5" />
                        <span className="font-mono text-mono-sm">{doc.registrationId}</span>
                      </p>
                      {doc.consultationHours && (
                        <p className="flex items-start gap-2">
                          <Icon name="schedule" size={16} className="text-light-primary mt-0.5" />
                          <span>{doc.consultationHours}</span>
                        </p>
                      )}
                      {lastConsult && (
                        <p className="flex items-start gap-2">
                          <Icon name="event" size={16} className="text-light-primary mt-0.5" />
                          <span>Last visit: {formatDate(lastConsult.date)}</span>
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-light-outline-variant flex flex-wrap items-center gap-2.5">
                    <Link
                      to={`/patient/share-access?doctor=${doc.id}`}
                      className="inline-flex items-center justify-center px-3 py-1.5 rounded bg-light-surface-container-lowest text-light-primary border border-light-outline-variant hover:bg-light-primary-container hover:border-light-primary font-label text-label-md transition-colors duration-state-change"
                    >
                      {grant ? 'Update Permissions' : 'Grant Access'}
                    </Link>
                    <Link
                      to="/patient/access-history"
                      className="font-label text-label-md text-light-on-surface-variant hover:text-light-primary hover:underline px-2 py-1"
                    >
                      View audit log
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <EmptyState
            title="No doctors match your search"
            description="Try a different speciality or clear the search input."
            actionLabel="Clear filters"
            onAction={() => {
              setQuery('');
              setSpeciality('all');
            }}
          />
        )}
      </div>
    </PortalLayout>
  );
}

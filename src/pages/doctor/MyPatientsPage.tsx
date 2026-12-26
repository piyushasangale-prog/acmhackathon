import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { PortalLayout } from '../../components/layout/PortalLayout';
import { Badge } from '../../components/ui/Badge';
import { EmptyState } from '../../components/ui/EmptyState';
import { Icon } from '../../components/ui/Icon';
import { useApp } from '../../context/AppContext';
import { formatDate } from '../../utils/formatters';

export function MyPatientsPage() {
  const { state, session } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();

  const doctor =
    state.doctors.find((d) => d.id === session?.userId) || state.doctors[0];

  const [query, setQuery] = useState(searchParams.get('q') || '');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');

  const allowedPatientIds = useMemo(
    () =>
      new Set(
        state.accessGrants
          .filter((g) => g.doctorId === doctor.id && g.status === 'allowed')
          .map((g) => g.patientId)
      ),
    [state.accessGrants, doctor.id]
  );

  const bookedPatientIds = useMemo(
    () =>
      new Set(
        state.appointments
          .filter((a) => a.doctorId === doctor.id && a.status !== 'Cancelled')
          .map((a) => a.patientId)
      ),
    [state.appointments, doctor.id]
  );

  const visiblePatients = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.patients
      .filter((p) => allowedPatientIds.has(p.id) || bookedPatientIds.has(p.id))
      .filter((p) => {
        if (!q) return true;
        return `${p.fullName} ${p.id} ${p.primaryCondition} ${p.allergies.join(' ')}`
          .toLowerCase()
          .includes(q);
      })
      .sort((a, b) =>
        sortOrder === 'newest'
          ? b.lastVisitDate.localeCompare(a.lastVisitDate)
          : a.lastVisitDate.localeCompare(b.lastVisitDate)
      );
  }, [state.patients, allowedPatientIds, bookedPatientIds, query, sortOrder]);

  const handleQueryChange = (val: string) => {
    setQuery(val);
    if (val.trim()) {
      setSearchParams({ q: val }, { replace: true });
    } else {
      setSearchParams({}, { replace: true });
    }
  };

  return (
    <PortalLayout portal="doctor">
      <div className="max-w-5xl flex flex-col gap-6">
        <header className="border-b border-light-outline-variant pb-4">
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            My Patients
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant mt-0.5">
            Patients who have granted you access or booked an appointment with you.
          </p>
        </header>

        {/* Search & Date Sorting */}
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
              onChange={(e) => handleQueryChange(e.target.value)}
              placeholder="Search by patient name, ID, or condition..."
              aria-label="Search patients"
              className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest pl-9 pr-3 py-2 font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary"
            />
          </div>
          <select
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value as 'newest' | 'oldest')}
            aria-label="Sort patients by last visit date"
            className="rounded border border-light-outline-variant bg-light-surface-container-lowest pl-3 pr-9 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
          >
            <option value="newest">Last Visit: Newest First</option>
            <option value="oldest">Last Visit: Oldest First</option>
          </select>
        </div>

        {/* Searchable Table */}
        {visiblePatients.length > 0 ? (
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[680px]">
                <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                  <tr>
                    <th
                      scope="col"
                      className="px-5 py-3 font-label text-label-md text-light-on-surface-variant"
                    >
                      Patient
                    </th>
                    <th
                      scope="col"
                      className="px-5 py-3 font-label text-label-md text-light-on-surface-variant"
                    >
                      Patient ID
                    </th>
                    <th
                      scope="col"
                      className="px-5 py-3 font-label text-label-md text-light-on-surface-variant"
                    >
                      Primary Condition
                    </th>
                    <th
                      scope="col"
                      className="px-5 py-3 font-label text-label-md text-light-on-surface-variant"
                    >
                      Last Visit
                    </th>
                    <th
                      scope="col"
                      className="px-5 py-3 font-label text-label-md text-light-on-surface-variant"
                    >
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant">
                  {visiblePatients.map((patient) => (
                    <tr
                      key={patient.id}
                      className="hover:bg-light-surface-container-low transition-colors duration-state-change ease-state-change"
                    >
                      <td className="px-5 py-3.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-label text-label-md text-light-on-surface">
                            {patient.fullName}
                          </p>
                          <Badge variant={allowedPatientIds.has(patient.id) ? 'status' : 'neutral'}>
                            {allowedPatientIds.has(patient.id) ? 'Full Access' : 'Booked Only'}
                          </Badge>
                          {patient.allergies.length > 0 && (
                            <Badge variant="allergy">{patient.allergies[0]}</Badge>
                          )}
                        </div>
                        <p className="font-body text-body-sm text-light-on-surface-variant">
                          {patient.age} yrs, {patient.gender} • {patient.bloodGroup}
                        </p>
                      </td>
                      <td className="px-5 py-3.5 font-mono text-mono-sm text-light-on-surface-variant whitespace-nowrap">
                        {patient.id}
                      </td>
                      <td className="px-5 py-3.5 font-body text-body-md text-light-on-surface">
                        {patient.primaryCondition}
                      </td>
                      <td className="px-5 py-3.5 font-mono text-mono-sm text-light-on-surface-variant tabular-nums whitespace-nowrap">
                        {formatDate(patient.lastVisitDate)}
                      </td>
                      <td className="px-5 py-3.5">
                        <Link
                          to={`/doctor/patients/${patient.id}`}
                          className="inline-flex items-center justify-center px-3 py-1.5 rounded bg-light-surface-container-lowest text-light-primary border border-light-outline-variant hover:bg-light-primary-container hover:border-light-primary font-label text-label-md transition-colors duration-state-change whitespace-nowrap"
                        >
                          View History
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <EmptyState
            title="No matching patients found"
            description="Check the Patient ID or clear your search to view all authorised patients."
            actionLabel="Clear search"
            onAction={() => {
              handleQueryChange('');
              setSortOrder('newest');
            }}
          />
        )}
      </div>
    </PortalLayout>
  );
}

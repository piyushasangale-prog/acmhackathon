import { useMemo, useState } from 'react';
import { PortalLayout } from '../../components/layout/PortalLayout';
import { EmptyState } from '../../components/ui/EmptyState';
import { Icon } from '../../components/ui/Icon';
import { useApp } from '../../context/AppContext';

export function AccessHistoryPage() {
  const { state, session } = useApp();
  const patient =
    state.patients.find((p) => p.id === session?.userId) || state.patients[0];

  const [search, setSearch] = useState('');
  const [doctorFilter, setDoctorFilter] = useState('all');

  const entries = useMemo(
    () => state.accessHistory.filter((a) => a.patientId === patient.id),
    [state.accessHistory, patient.id]
  );

  const doctors = useMemo(
    () => Array.from(new Set(entries.map((e) => e.doctorName))),
    [entries]
  );

  const visibleEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((e) => {
      const matchDoc = doctorFilter === 'all' || e.doctorName === doctorFilter;
      if (!matchDoc) return false;
      if (!q) return true;
      return `${e.doctorName} ${e.doctorSpeciality} ${e.recordViewed} ${e.viewedAt}`
        .toLowerCase()
        .includes(q);
    });
  }, [entries, search, doctorFilter]);

  return (
    <PortalLayout portal="patient">
      <div className="max-w-5xl flex flex-col gap-6">
        <header className="border-b border-light-outline-variant pb-4">
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Access History
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant mt-0.5">
            Audit log of every doctor who viewed your medical records.
          </p>
        </header>

        {/* Search & Doctor Filter */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Icon
              name="search"
              size={18}
              className="text-light-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search doctor, record viewed, or date..."
              className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest pl-9 pr-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
            />
          </div>
          <select
            value={doctorFilter}
            onChange={(e) => setDoctorFilter(e.target.value)}
            aria-label="Filter by doctor"
            className="rounded border border-light-outline-variant bg-light-surface-container-lowest pl-3 pr-9 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
          >
            <option value="all">All Doctors</option>
            {doctors.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>

        {/* Table of doctor, record viewed, date and time */}
        {visibleEntries.length > 0 ? (
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[600px]">
                <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                  <tr>
                    <th
                      scope="col"
                      className="px-5 py-3 font-label text-label-md text-light-on-surface-variant"
                    >
                      Doctor
                    </th>
                    <th
                      scope="col"
                      className="px-5 py-3 font-label text-label-md text-light-on-surface-variant"
                    >
                      Record viewed
                    </th>
                    <th
                      scope="col"
                      className="px-5 py-3 font-label text-label-md text-light-on-surface-variant"
                    >
                      Date &amp; time
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant">
                  {visibleEntries.map((entry) => (
                    <tr
                      key={entry.id}
                      className="hover:bg-light-surface-container-low transition-colors duration-state-change ease-state-change"
                    >
                      <td className="px-5 py-3.5 font-body text-body-md text-light-on-surface">
                        {entry.doctorName} ({entry.doctorSpeciality})
                      </td>
                      <td className="px-5 py-3.5 font-body text-body-md text-light-on-surface">
                        {entry.recordViewed}
                      </td>
                      <td className="px-5 py-3.5 font-mono text-mono-sm text-light-on-surface-variant tabular-nums whitespace-nowrap">
                        {entry.viewedAt}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <EmptyState
            title="No matching access logs"
            description="Clear the search filter or doctor selection to see your complete audit history."
            actionLabel="Clear filters"
            onAction={() => {
              setSearch('');
              setDoctorFilter('all');
            }}
          />
        )}
      </div>
    </PortalLayout>
  );
}

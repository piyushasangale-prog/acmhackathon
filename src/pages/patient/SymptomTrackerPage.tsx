import React, { useMemo, useState } from 'react';
import { PortalLayout } from '../../components/layout/PortalLayout';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { Icon } from '../../components/ui/Icon';
import { useApp } from '../../context/AppContext';
import { formatDate, getTodayISO } from '../../utils/formatters';

export function SymptomTrackerPage() {
  const { state, session, addSymptom, deleteSymptom } = useApp();
  const patient =
    state.patients.find((p) => p.id === session?.userId) || state.patients[0];

  const [symptom, setSymptom] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [severity, setSeverity] = useState<'Mild' | 'Moderate' | 'Severe'>('Mild');
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const [filterSeverity, setFilterSeverity] = useState<'all' | 'Mild' | 'Moderate' | 'Severe'>('all');
  const [search, setSearch] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (!symptom.trim()) nextErrors.symptom = 'Describe the symptom.';
    if (!date) nextErrors.date = 'Select the date experienced.';
    if (!notes.trim()) nextErrors.notes = 'Add short clinical notes (duration, reading, trigger).';

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setSaving(true);
    try {
      const now = new Date();
      const timeStr = now.toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      });
      await addSymptom({
        patientId: patient.id,
        symptom: symptom.trim(),
        date,
        severity,
        notes: notes.trim(),
        loggedTime: timeStr.toUpperCase(),
      });
      setSymptom('');
      setNotes('');
      setSeverity('Mild');
      setDate(getTodayISO());
    } finally {
      setSaving(false);
    }
  };

  const patientSymptoms = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.symptoms
      .filter((s) => s.patientId === patient.id)
      .filter((s) => filterSeverity === 'all' || s.severity === filterSeverity)
      .filter(
        (s) =>
          !q ||
          s.symptom.toLowerCase().includes(q) ||
          s.notes.toLowerCase().includes(q)
      )
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [state.symptoms, patient.id, filterSeverity, search]);

  return (
    <PortalLayout portal="patient">
      <div className="max-w-5xl flex flex-col gap-6">
        <header className="border-b border-light-outline-variant pb-4">
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Symptom Tracker
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant mt-0.5">
            Log symptoms with severity and notes. Entries appear automatically in your doctor&apos;s
            Patient History view.
          </p>
        </header>

        {/* Log Symptom Form */}
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-6">
          <h2 className="font-title text-title-lg text-light-on-surface mb-4">
            Log a New Symptom
          </h2>
          <form className="flex flex-col gap-4" onSubmit={handleSubmit} noValidate>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <label className="md:col-span-2 flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">Symptom</span>
                <input
                  type="text"
                  value={symptom}
                  onChange={(e) => setSymptom(e.target.value)}
                  placeholder="e.g. Mild dizziness after walking"
                  className={`w-full rounded border bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary ${
                    errors.symptom ? 'border-light-error' : 'border-light-outline-variant'
                  }`}
                />
                {errors.symptom && (
                  <span className="font-body text-body-sm text-light-error">{errors.symptom}</span>
                )}
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">Date</span>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className={`w-full rounded border bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface tabular-nums focus:border-light-primary focus:ring-1 focus:ring-light-primary ${
                    errors.date ? 'border-light-error' : 'border-light-outline-variant'
                  }`}
                />
                {errors.date && (
                  <span className="font-body text-body-sm text-light-error">{errors.date}</span>
                )}
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">Severity</span>
                <select
                  value={severity}
                  onChange={(e) =>
                    setSeverity(e.target.value as 'Mild' | 'Moderate' | 'Severe')
                  }
                  className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest pl-3 pr-9 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                >
                  <option value="Mild">Mild</option>
                  <option value="Moderate">Moderate</option>
                  <option value="Severe">Severe</option>
                </select>
              </label>
            </div>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">
                Notes (timing, readings, triggers)
              </span>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Fasting blood sugar was 122 mg/dL; subsided after breakfast."
                className={`w-full rounded border bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary ${
                  errors.notes ? 'border-light-error' : 'border-light-outline-variant'
                }`}
              />
              {errors.notes && (
                <span className="font-body text-body-sm text-light-error">{errors.notes}</span>
              )}
            </label>

            <div>
              <Button type="submit" loading={saving}>
                <Icon name="add" size={18} />
                <span>Add Symptom Entry</span>
              </Button>
            </div>
          </form>
        </section>

        {/* Filter Bar */}
        <section className="flex flex-wrap items-center justify-between gap-3">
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
              placeholder="Search logged symptoms..."
              className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest pl-9 pr-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
            />
          </div>
          <select
            value={filterSeverity}
            onChange={(e) =>
              setFilterSeverity(e.target.value as 'all' | 'Mild' | 'Moderate' | 'Severe')
            }
            aria-label="Filter by severity"
            className="rounded border border-light-outline-variant bg-light-surface-container-lowest pl-3 pr-9 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
          >
            <option value="all">All Severities</option>
            <option value="Mild">Mild</option>
            <option value="Moderate">Moderate</option>
            <option value="Severe">Severe</option>
          </select>
        </section>

        {/* Logged Entries */}
        {patientSymptoms.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {patientSymptoms.map((entry) => (
              <article
                key={entry.id}
                className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-5 flex flex-col justify-between gap-3"
              >
                <div className="flex flex-col gap-2">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-title text-title-md text-light-on-surface">
                      {entry.symptom}
                    </h3>
                    <Badge variant={entry.severity === 'Severe' ? 'status' : 'neutral'}>
                      {entry.severity}
                    </Badge>
                  </div>
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    {entry.notes}
                  </p>
                </div>

                <div className="pt-3 border-t border-light-outline-variant flex items-center justify-between gap-2">
                  <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                    {formatDate(entry.date)}
                    {entry.loggedTime ? ` • ${entry.loggedTime}` : ''}
                  </span>
                  <button
                    type="button"
                    onClick={() => deleteSymptom(entry.id)}
                    className="font-label text-label-sm text-light-on-surface-variant hover:text-light-on-surface hover:underline"
                  >
                    Remove
                  </button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <EmptyState
            title="No matching symptom entries"
            description="Adjust your search or severity filter, or log a new symptom above."
            actionLabel="Clear filters"
            onAction={() => {
              setSearch('');
              setFilterSeverity('all');
            }}
          />
        )}
      </div>
    </PortalLayout>
  );
}

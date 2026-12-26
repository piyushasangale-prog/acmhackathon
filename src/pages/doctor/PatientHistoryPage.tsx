import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { PortalLayout } from '../../components/layout/PortalLayout';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { Icon } from '../../components/ui/Icon';
import { Modal } from '../../components/ui/Modal';
import { useApp } from '../../context/AppContext';
import { ApiError, apiService, type PatientRecordResponse } from '../../services/api';
import type { ConsultationRecord } from '../../types';
import { formatDate, formatTreatmentCategory, getTodayISO } from '../../utils/formatters';

export function PatientHistoryPage() {
  const { patientId } = useParams<{ patientId: string }>();
  const navigate = useNavigate();
  const { state, session, logAccessHistory, sendAccessRequest, createFollowUp } = useApp();

  const doctor =
    state.doctors.find((d) => d.id === session?.userId) || state.doctors[0];

  const [record, setRecord] = useState<PatientRecordResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [loadError, setLoadError] = useState('');

  const [selectedConsult, setSelectedConsult] = useState<ConsultationRecord | null>(null);
  const [requesting, setRequesting] = useState(false);

  // Follow-up modal state
  const [fuOpen, setFuOpen] = useState(false);
  const [fuDate, setFuDate] = useState(getTodayISO());
  const [fuNotes, setFuNotes] = useState('');
  const [fuError, setFuError] = useState('');
  const [fuSaving, setFuSaving] = useState(false);

  useEffect(() => {
    if (!patientId) return;
    let active = true;
    setLoading(true);
    setForbidden(false);
    setLoadError('');

    apiService
      .getPatientRecord(patientId)
      .then((res) => {
        if (!active) return;
        setRecord(res);
        if (res.accessLevel === 'full') {
          logAccessHistory(res.patient.id, doctor.id, 'Patient History & Active Summary');
        }
      })
      .catch((err) => {
        if (!active) return;
        setRecord(null);
        if (err instanceof ApiError && (err.status === 403 || err.status === 404)) {
          setForbidden(true);
        } else {
          setLoadError(err instanceof Error ? err.message : 'Unable to load patient record.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [patientId, doctor.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (loading) {
    return (
      <PortalLayout portal="doctor">
        <div className="max-w-3xl font-body text-body-md text-light-on-surface-variant">
          Loading patient record...
        </div>
      </PortalLayout>
    );
  }

  if (forbidden || !record) {
    return (
      <PortalLayout portal="doctor">
        <div className="max-w-3xl">
          <EmptyState
            title="Access denied"
            description={
              loadError ||
              'You are not authorized to view this patient record. Only assigned or booked patients are accessible.'
            }
            actionLabel="Back to My Patients"
            onAction={() => navigate('/doctor/patients')}
          />
        </div>
      </PortalLayout>
    );
  }

  const patient = record.patient;
  const hasFullAccess = record.accessLevel === 'full';

  const hasPendingReq = state.accessRequests.some(
    (r) => r.patientId === patient.id && r.doctorId === doctor.id && r.status === 'pending'
  );

  const currentTreatments = record.treatments.filter((t) => t.status === 'current');
  const pastTreatments = record.treatments.filter((t) => t.status === 'past');
  const patientSymptoms = [...record.symptoms].sort((a, b) => b.date.localeCompare(a.date));
  const sharedConsults = [...record.consultations].sort((a, b) => b.date.localeCompare(a.date));

  const handleRequestAccess = async () => {
    setRequesting(true);
    try {
      await sendAccessRequest(doctor.id, patient.id);
    } finally {
      setRequesting(false);
    }
  };

  const handleFollowUpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFuError('');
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
        patientId: patient.id,
        followUpDate: fuDate,
        notes: fuNotes.trim(),
      });
      setFuOpen(false);
      setFuNotes('');
    } catch (err) {
      setFuError(err instanceof Error ? err.message : 'Unable to save follow-up.');
    } finally {
      setFuSaving(false);
    }
  };

  return (
    <PortalLayout portal="doctor">
      <div className="max-w-5xl flex flex-col gap-6">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-light-outline-variant pb-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <Link
                to="/doctor/patients"
                className="font-label text-label-md text-light-primary hover:underline inline-flex items-center gap-1"
              >
                <Icon name="arrow_back" size={16} />
                <span>My Patients</span>
              </Link>
            </div>
            <h1 className="font-headline text-headline-lg text-light-on-surface">
              {patient.fullName}
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant mt-0.5">
              {patient.age} yrs, {patient.gender} • Blood Group {patient.bloodGroup} • ID:{' '}
              <span className="font-mono text-mono-sm">{patient.id}</span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              variant="secondary"
              onClick={() => {
                setFuDate(getTodayISO());
                setFuNotes('');
                setFuError('');
                setFuOpen(true);
              }}
            >
              <Icon name="event" size={18} />
              <span>Add Follow-up</span>
            </Button>
            {hasFullAccess && (
              <Link
                to={`/doctor/patients/${patient.id}/consultations/new`}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-light-primary text-light-on-primary border border-light-primary hover:bg-light-on-primary-container transition-colors duration-state-change font-label text-label-lg"
              >
                <Icon name="add" size={18} />
                <span>Add Consultation</span>
              </Link>
            )}
          </div>
        </header>

        {/* Red Allergy Warning */}
        {patient.allergies.length > 0 && (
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
        )}

        {/* Registered Treatment History (visible to assigned or booked doctor) */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-5 items-stretch">
          <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-5 flex flex-col gap-2">
            <h2 className="font-title text-title-md text-light-on-surface">
              Current treatment
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              {patient.currentTreatment || 'No current treatment recorded.'}
            </p>
          </article>
          <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-5 flex flex-col gap-2">
            <h2 className="font-title text-title-md text-light-on-surface">
              Past treatment history
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              {patient.pastTreatmentHistory || 'No past treatment history recorded.'}
            </p>
          </article>
        </section>

        {!hasFullAccess ? (
          <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-6 flex flex-col items-start gap-3">
            <h2 className="font-title text-title-md text-light-on-surface">
              Full Record Access Required
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant max-w-prose">
              Your appointment with {patient.fullName} provides basic patient details and
              treatment history only. Full medical records, consultations, symptoms, and
              prescriptions require an approved access grant from the patient.
            </p>
            {hasPendingReq ? (
              <Badge variant="neutral">Request Pending Patient Approval</Badge>
            ) : (
              <Button loading={requesting} onClick={handleRequestAccess}>
                Send Access Request
              </Button>
            )}
          </section>
        ) : (
          <>
            {/* Conditions, Current Treatments & Past Treatments */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-stretch">
              <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-5 flex flex-col gap-2">
                <h2 className="font-title text-title-md text-light-on-surface">Conditions</h2>
                <p className="font-body text-body-lg text-light-on-surface font-semibold">
                  {patient.primaryCondition}
                </p>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  {patient.deficiencies !== 'None reported'
                    ? `${patient.conditionsDiagnosed.split('•')[0].trim()} • ${patient.deficiencies}`
                    : patient.conditionsDiagnosed}
                </p>
              </article>

              <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-5 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-title text-title-md text-light-on-surface">
                    Current Treatments
                  </h2>
                  <Badge variant="status">Ongoing</Badge>
                </div>
                {currentTreatments.length > 0 ? (
                  <div className="flex flex-col gap-2.5">
                    {currentTreatments.map((tx) => (
                      <div
                        key={tx.id}
                        className="p-3 rounded bg-light-surface border border-light-outline-variant flex flex-col gap-1"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="font-label text-label-md text-light-on-surface">
                            {tx.title}
                          </p>
                          <span className="font-label text-label-sm text-light-primary shrink-0">
                            {formatTreatmentCategory(tx.category)}
                          </span>
                        </div>
                        <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                          {tx.startDate
                            ? `Started ${formatDate(tx.startDate)} • Ongoing`
                            : tx.period}
                        </p>
                        {tx.notes && (
                          <p className="font-body text-body-sm text-light-on-surface">
                            {tx.notes}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    No active treatments recorded.
                  </p>
                )}
              </article>

              <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-5 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-title text-title-md text-light-on-surface">
                    Past Treatments
                  </h2>
                  <Badge variant="neutral">Completed</Badge>
                </div>
                {pastTreatments.length > 0 ? (
                  <div className="flex flex-col gap-2.5">
                    {pastTreatments.map((tx) => (
                      <div
                        key={tx.id}
                        className="p-3 rounded bg-light-surface border border-light-outline-variant flex flex-col gap-1"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="font-label text-label-md text-light-on-surface">
                            {tx.title}
                          </p>
                          <span className="font-label text-label-sm text-light-on-surface-variant shrink-0">
                            {formatTreatmentCategory(tx.category)}
                          </span>
                        </div>
                        <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                          {tx.startDate
                            ? `${formatDate(tx.startDate)}${
                                tx.endDate ? ` – ${formatDate(tx.endDate)}` : ' • Completed'
                              }`
                            : tx.period}
                        </p>
                        {tx.notes && (
                          <p className="font-body text-body-sm text-light-on-surface">
                            {tx.notes}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    No past treatments recorded.
                  </p>
                )}
              </article>
            </div>

            {/* Patient-Logged Symptoms */}
            <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-5 flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-light-outline-variant pb-2.5">
                <h2 className="font-title text-title-md text-light-on-surface">
                  Recent Symptoms (Patient Logged)
                </h2>
                <span className="font-label text-label-sm text-light-primary">
                  From Symptom Tracker
                </span>
              </div>
              {patientSymptoms.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {patientSymptoms.slice(0, 4).map((sym) => (
                    <div
                      key={sym.id}
                      className="p-3.5 rounded bg-light-surface border border-light-outline-variant flex flex-col gap-1"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-label text-label-md text-light-on-surface">
                          {sym.symptom}
                        </p>
                        <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                          {formatDate(sym.date)} • {sym.severity}
                        </span>
                      </div>
                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        {sym.notes}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  No recent symptoms logged by the patient.
                </p>
              )}
            </section>

            {/* Shared Records Timeline */}
            <section className="flex flex-col gap-4">
              <h2 className="font-headline text-headline-md text-light-on-surface">
                Shared Records Timeline
              </h2>

              {sharedConsults.length > 0 ? (
                sharedConsults.map((cons) => (
                  <article
                    key={cons.id}
                    className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-5 flex flex-col gap-3"
                  >
                    <header className="flex flex-wrap items-center justify-between gap-2 border-b border-light-outline-variant pb-2.5">
                      <div className="flex flex-wrap items-center gap-3 min-w-0">
                        <span className="font-mono text-mono-md text-light-primary bg-light-primary-container px-2.5 py-0.5 rounded tabular-nums shrink-0">
                          {formatDate(cons.date)}
                        </span>
                        <h3 className="font-title text-title-md text-light-on-surface">
                          {cons.title}
                        </h3>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-body text-body-sm text-light-on-surface-variant">
                          {cons.doctorName}
                        </span>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => setSelectedConsult(cons)}
                        >
                          View Details
                        </Button>
                      </div>
                    </header>
                    <p className="font-body text-body-md text-light-on-surface">
                      <span className="font-semibold">Prescription:</span>{' '}
                      {cons.medicines.length > 0
                        ? cons.medicines
                            .map((m) => `${m.name} ${m.dosage} — ${m.instructions}`)
                            .join('; ')
                        : cons.treatmentPlan || cons.diagnosis}
                    </p>
                    {cons.attachments.length > 0 && (
                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        <span className="font-semibold">Attached Report:</span>{' '}
                        {cons.attachments.map((a) => a.summary).join(' • ')}
                      </p>
                    )}
                  </article>
                ))
              ) : (
                <EmptyState
                  title="No shared consultations yet"
                  description="Add the first consultation record for this patient."
                />
              )}
            </section>
          </>
        )}
      </div>

      {/* Add Follow-up Modal */}
      <Modal
        open={fuOpen}
        onClose={() => setFuOpen(false)}
        title={`Add Follow-up for ${patient.fullName}`}
        subtitle="Schedule a follow-up date and notes for this patient."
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
            <Button type="submit" form="history-followup-form" loading={fuSaving}>
              Save Follow-up
            </Button>
          </>
        }
      >
        <form id="history-followup-form" onSubmit={handleFollowUpSubmit} className="flex flex-col gap-4" noValidate>
          {fuError && (
            <Alert variant="allergy" compact>
              <span className="font-body text-body-sm">{fuError}</span>
            </Alert>
          )}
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
              placeholder="e.g. Review lab report and adjust medication."
              className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
            />
          </label>
        </form>
      </Modal>

      {/* Consultation Details Modal */}
      <Modal
        open={selectedConsult !== null}
        onClose={() => setSelectedConsult(null)}
        title={selectedConsult?.title || 'Consultation Details'}
        subtitle={
          selectedConsult
            ? `${formatDate(selectedConsult.date)} • ${selectedConsult.doctorName} • ${selectedConsult.clinic}`
            : undefined
        }
        maxWidth="xl"
        footer={<Button onClick={() => setSelectedConsult(null)}>Close</Button>}
      >
        {selectedConsult && (
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3 rounded bg-light-surface border border-light-outline-variant">
                <p className="font-label text-label-sm text-light-on-surface-variant">
                  Diagnosis
                </p>
                <p className="font-body text-body-md text-light-on-surface mt-0.5">
                  {selectedConsult.diagnosis}
                </p>
              </div>
              <div className="p-3 rounded bg-light-surface border border-light-outline-variant">
                <p className="font-label text-label-sm text-light-on-surface-variant">
                  Reason for Visit
                </p>
                <p className="font-body text-body-md text-light-on-surface mt-0.5">
                  {selectedConsult.reasonForVisit}
                </p>
              </div>
            </div>

            {selectedConsult.medicines.length > 0 && (
              <div>
                <h3 className="font-label text-label-md text-light-on-surface mb-2">
                  Prescribed Medicines
                </h3>
                <div className="border border-light-outline-variant rounded divide-y divide-light-outline-variant">
                  {selectedConsult.medicines.map((m) => (
                    <div key={m.id} className="p-3">
                      <p className="font-label text-label-md text-light-on-surface">
                        {m.name} {m.dosage} — {m.frequency} ({m.mealTiming})
                      </p>
                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        {m.timing} • {formatDate(m.startDate)} to {formatDate(m.endDate)}
                      </p>
                      {m.instructions && (
                        <p className="font-body text-body-sm text-light-on-surface mt-1">
                          {m.instructions}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {selectedConsult.clinicalAdvice && (
              <div className="p-3 rounded bg-light-primary-container border border-light-outline-variant">
                <p className="font-label text-label-sm text-light-on-primary-container">
                  Clinical Advice
                </p>
                <p className="font-body text-body-sm text-light-on-surface mt-0.5">
                  {selectedConsult.clinicalAdvice}
                </p>
              </div>
            )}
          </div>
        )}
      </Modal>
    </PortalLayout>
  );
}

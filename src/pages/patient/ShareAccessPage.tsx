import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { PortalLayout } from '../../components/layout/PortalLayout';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { useApp } from '../../context/AppContext';
import { formatDate } from '../../utils/formatters';

export function ShareAccessPage() {
  const { state, session, grantDoctorAccess, revokeDoctorAccess } = useApp();
  const [searchParams] = useSearchParams();

  const patient =
    state.patients.find((p) => p.id === session?.userId) || state.patients[0];

  const patientConsults = state.consultations
    .filter((c) => c.patientId === patient.id)
    .sort((a, b) => b.date.localeCompare(a.date));

  const initialDoc =
    searchParams.get('doctor') &&
    state.doctors.some((d) => d.id === searchParams.get('doctor'))
      ? (searchParams.get('doctor') as string)
      : state.doctors[0]?.id || '';

  const [selectedDoctorId, setSelectedDoctorId] = useState(initialDoc);
  const [shareSummary, setShareSummary] = useState(true);
  const [selectedConsultIds, setSelectedConsultIds] = useState<string[]>(() =>
    patientConsults.slice(0, 1).map((c) => c.id)
  );
  const [validationError, setValidationError] = useState('');
  const [saving, setSaving] = useState(false);

  // Confirm revoke modal
  const [revokeTarget, setRevokeTarget] = useState<{
    doctorId: string;
    doctorName: string;
  } | null>(null);
  const [revoking, setRevoking] = useState(false);

  // Sync checkboxes when selected doctor changes
  useEffect(() => {
    const existing = state.accessGrants.find(
      (g) =>
        g.patientId === patient.id &&
        g.doctorId === selectedDoctorId &&
        g.status === 'allowed'
    );
    if (existing) {
      setShareSummary(existing.sharedSummary);
      setSelectedConsultIds(existing.sharedConsultationIds);
    } else {
      setShareSummary(true);
      setSelectedConsultIds(patientConsults.slice(0, 1).map((c) => c.id));
    }
    setValidationError('');
  }, [selectedDoctorId, patient.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleConsult = (id: string) => {
    setSelectedConsultIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
    setValidationError('');
  };

  const handleAllow = async () => {
    if (!shareSummary && selectedConsultIds.length === 0) {
      setValidationError('Select at least one record or the medical summary to share.');
      return;
    }
    setValidationError('');
    setSaving(true);
    try {
      await grantDoctorAccess(
        patient.id,
        selectedDoctorId,
        shareSummary,
        selectedConsultIds
      );
    } finally {
      setSaving(false);
    }
  };

  const confirmRevoke = async () => {
    if (!revokeTarget) return;
    setRevoking(true);
    try {
      await revokeDoctorAccess(patient.id, revokeTarget.doctorId);
      setRevokeTarget(null);
    } finally {
      setRevoking(false);
    }
  };

  const allowedGrants = state.accessGrants.filter(
    (g) => g.patientId === patient.id && g.status === 'allowed'
  );

  return (
    <PortalLayout portal="patient">
      <div className="max-w-5xl flex flex-col gap-6">
        <header className="border-b border-light-outline-variant pb-4">
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Share Access
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant mt-0.5">
            Choose a doctor, select which records they can view, and allow or remove access.
          </p>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Grant Access Form */}
          <section className="lg:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant rounded p-5 sm:p-6 flex flex-col gap-5">
            <h2 className="font-title text-title-lg text-light-on-surface">
              Grant Record Access
            </h2>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">
                Choose doctor
              </span>
              <select
                value={selectedDoctorId}
                onChange={(e) => setSelectedDoctorId(e.target.value)}
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest pl-3 pr-9 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              >
                {state.doctors.map((doc) => (
                  <option key={doc.id} value={doc.id}>
                    {doc.name} — {doc.speciality} ({doc.clinic.split(',')[0]})
                  </option>
                ))}
              </select>
            </label>

            <div className="flex flex-col gap-2.5">
              <span className="font-label text-label-md text-light-on-surface">
                Select records to share
              </span>
              <div className="border border-light-outline-variant rounded divide-y divide-light-outline-variant">
                <label className="flex items-start gap-3 p-3.5 cursor-pointer hover:bg-light-surface-container-low">
                  <input
                    type="checkbox"
                    checked={shareSummary}
                    onChange={(e) => {
                      setShareSummary(e.target.checked);
                      setValidationError('');
                    }}
                    className="mt-0.5 rounded border-light-outline text-light-primary focus:ring-light-primary"
                  />
                  <div className="min-w-0">
                    <p className="font-label text-label-md text-light-on-surface">
                      Allergies, Conditions &amp; Active Medicines Summary
                    </p>
                    <p className="font-body text-body-sm text-light-on-surface-variant">
                      {patient.allergies.length > 0
                        ? `${patient.allergies.join(', ')} allergy`
                        : 'No allergies'}
                      , {patient.primaryCondition}
                    </p>
                  </div>
                </label>

                {patientConsults.map((cons) => {
                  const attLabel = cons.attachments[0]?.title || cons.title;
                  return (
                    <label
                      key={cons.id}
                      className="flex items-start gap-3 p-3.5 cursor-pointer hover:bg-light-surface-container-low"
                    >
                      <input
                        type="checkbox"
                        checked={selectedConsultIds.includes(cons.id)}
                        onChange={() => toggleConsult(cons.id)}
                        className="mt-0.5 rounded border-light-outline text-light-primary focus:ring-light-primary"
                      />
                      <div className="min-w-0">
                        <p className="font-label text-label-md text-light-on-surface">
                          {formatDate(cons.date)} — {attLabel}
                        </p>
                        <p className="font-body text-body-sm text-light-on-surface-variant">
                          {cons.doctorName} • {cons.clinic} ({cons.source})
                        </p>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>

            {validationError && (
              <Alert variant="allergy" compact>
                <span className="font-body text-body-sm">{validationError}</span>
              </Alert>
            )}

            <div className="flex items-center gap-3 pt-1">
              <Button onClick={handleAllow} loading={saving}>
                Allow
              </Button>
            </div>
          </section>

          {/* Currently Authorised Doctors */}
          <section className="lg:col-span-5 bg-light-surface-container-lowest border border-light-outline-variant rounded p-5 sm:p-6 flex flex-col gap-4">
            <h2 className="font-title text-title-lg text-light-on-surface">
              Doctors with Access
            </h2>

            {allowedGrants.length > 0 ? (
              <div className="flex flex-col gap-3">
                {allowedGrants.map((grant) => {
                  const doc = state.doctors.find((d) => d.id === grant.doctorId);
                  if (!doc) return null;
                  const visitCount = grant.sharedConsultationIds.length;
                  const firstVisit = state.consultations.find(
                    (c) => c.id === grant.sharedConsultationIds[0]
                  );

                  return (
                    <div
                      key={grant.id}
                      className="p-4 rounded bg-light-surface border border-light-outline-variant flex flex-col gap-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-label text-label-md text-light-on-surface">
                            {doc.name}
                          </p>
                          <p className="font-body text-body-sm text-light-on-surface-variant">
                            {doc.speciality} • {doc.clinic.split(',')[0]}
                          </p>
                        </div>
                        <Badge variant="status">Allowed</Badge>
                      </div>
                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        Access to:{' '}
                        {[
                          grant.sharedSummary ? 'Summary' : '',
                          visitCount > 0
                            ? `${visitCount} visit ${visitCount === 1 ? 'record' : 'records'}${
                                firstVisit && visitCount === 1
                                  ? ` (${formatDate(firstVisit.date)})`
                                  : ''
                              }`
                            : '',
                        ]
                          .filter(Boolean)
                          .join(' + ') || 'No records selected'}
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() =>
                            setRevokeTarget({ doctorId: doc.id, doctorName: doc.name })
                          }
                        >
                          Remove
                        </Button>
                        <button
                          type="button"
                          onClick={() => setSelectedDoctorId(doc.id)}
                          className="font-label text-label-sm text-light-primary hover:underline px-2 py-1"
                        >
                          Edit records
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="p-4 rounded bg-light-surface border border-light-outline-variant">
                <p className="font-body text-body-md text-light-on-surface-variant">
                  No doctors currently have access to your medical records.
                </p>
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Confirm Revoke Modal */}
      <Modal
        open={revokeTarget !== null}
        onClose={() => setRevokeTarget(null)}
        title="Remove doctor access?"
        subtitle={
          revokeTarget
            ? `${revokeTarget.doctorName} will no longer be able to view your shared medical history.`
            : undefined
        }
        maxWidth="md"
        footer={
          <>
            <Button
              variant="destructive"
              onClick={() => setRevokeTarget(null)}
              disabled={revoking}
            >
              Cancel
            </Button>
            <Button loading={revoking} onClick={confirmRevoke}>
              Confirm Remove
            </Button>
          </>
        }
      >
        <p className="font-body text-body-md text-light-on-surface-variant">
          You can restore access at any time by selecting the doctor and clicking Allow on this
          page. Past entries remain recorded in your Access History.
        </p>
      </Modal>
    </PortalLayout>
  );
}

import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { PortalLayout } from '../../components/layout/PortalLayout';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { Icon } from '../../components/ui/Icon';
import { Modal } from '../../components/ui/Modal';
import { useApp } from '../../context/AppContext';
import type { ConsultationAttachment, ConsultationRecord, TreatmentCategory } from '../../types';
import { formatDate, formatTreatmentCategory, getTodayISO, uid } from '../../utils/formatters';

const TREATMENT_CATEGORIES: Array<{ value: 'all' | TreatmentCategory; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'medication', label: 'Medication' },
  { value: 'chemotherapy', label: 'Chemotherapy' },
  { value: 'radiotherapy', label: 'Radiotherapy' },
  { value: 'physiotherapy', label: 'Physiotherapy' },
  { value: 'other', label: 'Other' },
];

export function RecordsTimelinePage() {
  const { state, session, uploadConsultation } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();

  const patient =
    state.patients.find((p) => p.id === session?.userId) || state.patients[0];

  const [txFilter, setTxFilter] = useState<'all' | TreatmentCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [doctorFilter, setDoctorFilter] = useState('all');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');

  // Preview Modal
  const [previewAttachment, setPreviewAttachment] = useState<{
    consultation: ConsultationRecord;
    attachment: ConsultationAttachment;
  } | null>(null);

  // Upload Record Modal
  const [uploadOpen, setUploadOpen] = useState(searchParams.get('upload') === '1');
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadDate, setUploadDate] = useState(getTodayISO());
  const [uploadDoctor, setUploadDoctor] = useState('Dr. Amit Kulkarni');
  const [uploadClinic, setUploadClinic] = useState('Sahyadri Clinic');
  const [uploadDiagnosis, setUploadDiagnosis] = useState('');
  const [uploadKind, setUploadKind] = useState<'prescription' | 'report'>('report');
  const [uploadSummary, setUploadSummary] = useState('');
  const [uploadFileName, setUploadFileName] = useState('');
  const [uploadErrors, setUploadErrors] = useState<Record<string, string>>({});
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (searchParams.get('upload') === '1') {
      setUploadOpen(true);
    }
  }, [searchParams]);

  const closeUploadModal = () => {
    setUploadOpen(false);
    setUploadErrors({});
    if (searchParams.has('upload')) {
      searchParams.delete('upload');
      setSearchParams(searchParams, { replace: true });
    }
  };

  const patientTreatments = state.treatments.filter((t) => t.patientId === patient.id);
  const filteredTreatments = patientTreatments.filter(
    (t) => txFilter === 'all' || t.category === txFilter
  );
  const currentTreatments = filteredTreatments.filter((t) => t.status === 'current');
  const pastTreatments = filteredTreatments.filter((t) => t.status === 'past');

  const patientConsults = useMemo(
    () => state.consultations.filter((c) => c.patientId === patient.id),
    [state.consultations, patient.id]
  );

  const doctorOptions = useMemo(() => {
    const set = new Set<string>([
      'Dr. Amit Kulkarni',
      'Dr. Sneha Deshmukh',
      'Dr. Rajesh Joshi',
    ]);
    patientConsults.forEach((c) => set.add(c.doctorName));
    return Array.from(set);
  }, [patientConsults]);

  const visibleConsults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return patientConsults
      .filter((c) => {
        const matchesDoc = doctorFilter === 'all' || c.doctorName === doctorFilter;
        if (!matchesDoc) return false;
        if (!q) return true;
        const haystack = [
          c.title,
          c.doctorName,
          c.clinic,
          c.diagnosis,
          c.reasonForVisit,
          ...c.medicines.map((m) => `${m.name} ${m.dosage} ${m.instructions}`),
          ...c.attachments.map((a) => `${a.title} ${a.summary}`),
        ]
          .join(' ')
          .toLowerCase();
        return haystack.includes(q);
      })
      .sort((a, b) =>
        sortOrder === 'newest'
          ? b.date.localeCompare(a.date)
          : a.date.localeCompare(b.date)
      );
  }, [patientConsults, searchQuery, doctorFilter, sortOrder]);

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!uploadTitle.trim()) errs.title = 'Enter a record title.';
    if (!uploadDate) errs.date = 'Choose a consultation or report date.';
    if (!uploadDiagnosis.trim()) errs.diagnosis = 'Enter a diagnosis or record purpose.';
    if (!uploadSummary.trim()) errs.summary = 'Add a short summary of findings or medicines.';

    if (Object.keys(errs).length > 0) {
      setUploadErrors(errs);
      return;
    }

    const matchedDoctor = state.doctors.find((d) => d.name === uploadDoctor);
    setUploading(true);
    try {
      await uploadConsultation({
        patientId: patient.id,
        date: uploadDate,
        title: uploadTitle.trim(),
        doctorId: matchedDoctor?.id || 'doc-kulkarni',
        doctorName: uploadDoctor,
        doctorSpeciality: matchedDoctor?.speciality || 'General Physician',
        clinic: uploadClinic.trim() || 'Clinic',
        source: 'Patient Uploaded',
        reasonForVisit: uploadTitle.trim(),
        diagnosis: uploadDiagnosis.trim(),
        clinicalAdvice: 'Uploaded by patient via SwasthyaLink demo portal.',
        medicines: [],
        attachments: [
          {
            id: uid('att'),
            kind: uploadKind,
            title: `${uploadKind === 'prescription' ? 'Prescription' : 'Report'} — ${uploadTitle.trim()}`,
            summary: uploadSummary.trim(),
            fileName: uploadFileName || `${uploadKind}_${uploadDate}.pdf`,
            details: [
              `Record Type: ${uploadKind === 'prescription' ? 'Prescription' : 'Diagnostic Report'}`,
              `Date: ${formatDate(uploadDate)}`,
              `Provider: ${uploadDoctor} (${uploadClinic.trim() || 'Clinic'})`,
              `Summary: ${uploadSummary.trim()}`,
              uploadFileName ? `Attached File (demo): ${uploadFileName}` : 'No binary file attached (demo entry)',
            ],
          },
        ],
      });
      setUploadTitle('');
      setUploadDiagnosis('');
      setUploadSummary('');
      setUploadFileName('');
      setUploadDate(getTodayISO());
      closeUploadModal();
    } finally {
      setUploading(false);
    }
  };

  return (
    <PortalLayout portal="patient">
      <div className="max-w-5xl flex flex-col gap-6">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-light-outline-variant pb-4">
          <div>
            <h1 className="font-headline text-headline-lg text-light-on-surface">
              Records &amp; Timeline
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant mt-0.5">
              Consultations, diagnoses, prescriptions, diagnostic reports, and treatments.
            </p>
          </div>
          <Button onClick={() => setUploadOpen(true)}>
            <Icon name="upload_file" size={18} />
            <span>Upload Record</span>
          </Button>
        </header>

        {/* Current & Past Treatments */}
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-5 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-light-outline-variant pb-3">
            <h2 className="font-title text-title-md text-light-on-surface">
              Current &amp; Past Treatments
            </h2>
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter treatments by category">
              {TREATMENT_CATEGORIES.map((cat) => {
                const active = txFilter === cat.value;
                return (
                  <button
                    key={cat.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setTxFilter(cat.value)}
                    className={`px-2.5 py-1 rounded font-label text-label-sm transition-colors duration-state-change ease-state-change ${
                      active
                        ? 'bg-light-primary text-light-on-primary border border-light-primary'
                        : 'bg-light-surface-container-low text-light-on-surface-variant border border-light-outline-variant hover:text-light-on-surface'
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>
          </div>

          {filteredTreatments.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="flex flex-col gap-2.5">
                <h3 className="font-label text-label-md text-light-on-surface-variant">
                  Current Treatments
                </h3>
                {currentTreatments.length > 0 ? (
                  currentTreatments.map((tx) => (
                    <div
                      key={tx.id}
                      className="p-3.5 rounded bg-light-surface border border-light-outline-variant flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="font-label text-label-md text-light-on-surface">
                          {tx.title}
                        </p>
                        <p className="font-body text-body-sm text-light-on-surface-variant">
                          {tx.provider} • {tx.period}
                        </p>
                      </div>
                      <Badge variant="status">{formatTreatmentCategory(tx.category)}</Badge>
                    </div>
                  ))
                ) : (
                  <p className="p-3.5 rounded bg-light-surface border border-light-outline-variant font-body text-body-sm text-light-on-surface-variant">
                    No current treatments in this category.
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-2.5">
                <h3 className="font-label text-label-md text-light-on-surface-variant">
                  Past Treatments
                </h3>
                {pastTreatments.length > 0 ? (
                  pastTreatments.map((tx) => (
                    <div
                      key={tx.id}
                      className="p-3.5 rounded bg-light-surface border border-light-outline-variant flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="font-label text-label-md text-light-on-surface">
                          {tx.title}
                        </p>
                        <p className="font-body text-body-sm text-light-on-surface-variant">
                          {tx.provider} • {tx.period}
                        </p>
                      </div>
                      <Badge variant="neutral">{formatTreatmentCategory(tx.category)}</Badge>
                    </div>
                  ))
                ) : (
                  <p className="p-3.5 rounded bg-light-surface border border-light-outline-variant font-body text-body-sm text-light-on-surface-variant">
                    No past treatments in this category.
                  </p>
                )}
              </div>
            </div>
          ) : (
            <EmptyState
              compact
              title="No treatments recorded under this category."
              description="Choose another category or reset to see all current and past treatments."
              actionLabel="Show all treatments"
              onAction={() => setTxFilter('all')}
            />
          )}
        </section>

        {/* Search, Doctor Filter & Date Sorting */}
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-4 flex flex-wrap items-center justify-between gap-3">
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
              placeholder="Search consultations, diagnoses, medicines, or reports..."
              aria-label="Search medical records"
              className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest pl-9 pr-3 py-1.5 font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary"
            />
          </div>
          <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
            <select
              value={doctorFilter}
              onChange={(e) => setDoctorFilter(e.target.value)}
              aria-label="Filter by doctor"
              className="flex-1 sm:flex-initial rounded border border-light-outline-variant bg-light-surface-container-lowest pl-3 pr-9 py-1.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
            >
              <option value="all">All Doctors</option>
              {doctorOptions.map((doc) => (
                <option key={doc} value={doc}>
                  {doc}
                </option>
              ))}
            </select>
            <select
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as 'newest' | 'oldest')}
              aria-label="Sort by date"
              className="flex-1 sm:flex-initial rounded border border-light-outline-variant bg-light-surface-container-lowest pl-3 pr-9 py-1.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
            </select>
          </div>
        </section>

        {/* Dated Consultations & Investigation Results */}
        {visibleConsults.length > 0 ? (
          <div className="flex flex-col gap-4">
            {visibleConsults.map((cons, idx) => (
              <article
                key={cons.id}
                className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-5 flex flex-col gap-4"
              >
                <header className="flex flex-wrap items-center justify-between gap-3 border-b border-light-outline-variant pb-3">
                  <div className="flex flex-wrap items-center gap-3 min-w-0">
                    <span
                      className={`font-mono text-mono-md px-2.5 py-1 rounded tabular-nums shrink-0 ${
                        idx === 0 && sortOrder === 'newest'
                          ? 'text-light-primary bg-light-primary-container'
                          : 'text-light-on-surface-variant bg-light-surface-container-low'
                      }`}
                    >
                      {formatDate(cons.date)}
                    </span>
                    <div className="min-w-0">
                      <h2 className="font-title text-title-md text-light-on-surface">
                        {cons.title}
                      </h2>
                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        {cons.doctorName} • {cons.doctorSpeciality} • {cons.clinic}
                      </p>
                    </div>
                  </div>
                  <Badge variant={cons.source === 'Doctor Added' ? 'status' : 'neutral'}>
                    {cons.source}
                  </Badge>
                </header>

                <p className="font-body text-body-md text-light-on-surface">
                  <span className="font-semibold">Diagnosis:</span> {cons.diagnosis}
                </p>

                {cons.attachments.length > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {cons.attachments.map((att) => (
                      <div
                        key={att.id}
                        className="p-3.5 rounded bg-light-surface border border-light-outline-variant flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <Icon
                            name={att.kind === 'prescription' ? 'prescriptions' : 'lab_profile'}
                            size={20}
                            className="text-light-primary"
                          />
                          <div className="min-w-0">
                            <p className="font-label text-label-md text-light-on-surface truncate">
                              {att.title}
                            </p>
                            <p className="font-body text-body-sm text-light-on-surface-variant truncate">
                              {att.summary}
                            </p>
                          </div>
                        </div>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() =>
                            setPreviewAttachment({ consultation: cons, attachment: att })
                          }
                        >
                          {att.kind === 'report' ? 'View PDF' : 'View'}
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </article>
            ))}
          </div>
        ) : (
          <EmptyState
            title="No matching consultations or reports"
            description="Try clearing your search term or selecting a different doctor."
            actionLabel="Clear filters"
            onAction={() => {
              setSearchQuery('');
              setDoctorFilter('all');
              setSortOrder('newest');
            }}
          />
        )}
      </div>

      {/* Preview Attachment Modal */}
      <Modal
        open={previewAttachment !== null}
        onClose={() => setPreviewAttachment(null)}
        title={previewAttachment?.attachment.title || 'Document Preview'}
        subtitle={
          previewAttachment
            ? `${formatDate(previewAttachment.consultation.date)} • ${previewAttachment.consultation.doctorName} • ${previewAttachment.consultation.clinic}`
            : undefined
        }
        footer={
          <>
            <Button variant="secondary" onClick={() => window.print()}>
              <Icon name="print" size={16} />
              <span>Print</span>
            </Button>
            <Button onClick={() => setPreviewAttachment(null)}>Close</Button>
          </>
        }
      >
        {previewAttachment && (
          <div className="flex flex-col gap-4">
            <div className="p-3 rounded bg-light-surface-container-low border border-light-outline-variant flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <Icon name="description" size={18} className="text-light-primary" />
                <span className="font-mono text-mono-sm text-light-on-surface truncate">
                  {previewAttachment.attachment.fileName || 'record-summary.pdf'}
                </span>
              </div>
              <Badge variant="neutral">Demo Preview</Badge>
            </div>

            <div className="border border-light-outline-variant rounded divide-y divide-light-outline-variant">
              {previewAttachment.attachment.details.map((line, i) => (
                <div key={i} className="px-4 py-2.5 font-body text-body-md text-light-on-surface">
                  {line}
                </div>
              ))}
            </div>

            {previewAttachment.consultation.clinicalAdvice && (
              <div className="p-3.5 rounded bg-light-primary-container border border-light-outline-variant">
                <p className="font-label text-label-sm text-light-on-primary-container">
                  Clinical Advice
                </p>
                <p className="font-body text-body-sm text-light-on-surface mt-0.5">
                  {previewAttachment.consultation.clinicalAdvice}
                </p>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Upload Record Modal */}
      <Modal
        open={uploadOpen}
        onClose={closeUploadModal}
        title="Upload Medical Record"
        subtitle="Add a prescription or diagnostic report to your SwasthyaLink timeline (demo localStorage)."
        maxWidth="lg"
        footer={
          <>
            <Button variant="destructive" onClick={closeUploadModal} disabled={uploading}>
              Cancel
            </Button>
            <Button
              type="submit"
              form="upload-record-form"
              loading={uploading}
            >
              Save Record
            </Button>
          </>
        }
      >
        <form id="upload-record-form" className="flex flex-col gap-4" onSubmit={handleUploadSubmit} noValidate>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">Record type</span>
              <select
                value={uploadKind}
                onChange={(e) => setUploadKind(e.target.value as 'prescription' | 'report')}
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest pl-3 pr-9 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              >
                <option value="report">Diagnostic / Lab Report</option>
                <option value="prescription">Prescription</option>
              </select>
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">Visit / Report Date</span>
              <input
                type="date"
                value={uploadDate}
                onChange={(e) => setUploadDate(e.target.value)}
                className={`w-full rounded border bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface tabular-nums focus:border-light-primary focus:ring-1 focus:ring-light-primary ${
                  uploadErrors.date ? 'border-light-error' : 'border-light-outline-variant'
                }`}
              />
              {uploadErrors.date && (
                <span className="font-body text-body-sm text-light-error">{uploadErrors.date}</span>
              )}
            </label>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface">Record Title</span>
            <input
              type="text"
              value={uploadTitle}
              onChange={(e) => setUploadTitle(e.target.value)}
              placeholder="e.g. Complete Blood Count (CBC)"
              className={`w-full rounded border bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary ${
                uploadErrors.title ? 'border-light-error' : 'border-light-outline-variant'
              }`}
            />
            {uploadErrors.title && (
              <span className="font-body text-body-sm text-light-error">{uploadErrors.title}</span>
            )}
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">Doctor</span>
              <select
                value={uploadDoctor}
                onChange={(e) => setUploadDoctor(e.target.value)}
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest pl-3 pr-9 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              >
                {doctorOptions.map((doc) => (
                  <option key={doc} value={doc}>
                    {doc}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">Clinic / Lab</span>
              <input
                type="text"
                value={uploadClinic}
                onChange={(e) => setUploadClinic(e.target.value)}
                placeholder="Sahyadri Diagnostic Centre"
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              />
            </label>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface">Diagnosis / Purpose</span>
            <input
              type="text"
              value={uploadDiagnosis}
              onChange={(e) => setUploadDiagnosis(e.target.value)}
              placeholder="e.g. Routine quarterly screening"
              className={`w-full rounded border bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary ${
                uploadErrors.diagnosis ? 'border-light-error' : 'border-light-outline-variant'
              }`}
            />
            {uploadErrors.diagnosis && (
              <span className="font-body text-body-sm text-light-error">
                {uploadErrors.diagnosis}
              </span>
            )}
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface">
              Summary / Key Values
            </span>
            <textarea
              rows={2}
              value={uploadSummary}
              onChange={(e) => setUploadSummary(e.target.value)}
              placeholder="e.g. Haemoglobin 13.4 g/dL, WBC normal"
              className={`w-full rounded border bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary ${
                uploadErrors.summary ? 'border-light-error' : 'border-light-outline-variant'
              }`}
            />
            {uploadErrors.summary && (
              <span className="font-body text-body-sm text-light-error">
                {uploadErrors.summary}
              </span>
            )}
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface">
              Attachment file (optional demo metadata)
            </span>
            <input
              type="file"
              accept=".pdf,.jpg,.jpeg,.png"
              onChange={(e) => setUploadFileName(e.target.files?.[0]?.name || '')}
              className="w-full rounded border border-light-outline-variant bg-light-surface-container-low px-3 py-2 font-body text-body-sm text-light-on-surface file:mr-3 file:py-1 file:px-3 file:rounded file:border file:border-light-outline-variant file:bg-light-surface-container-lowest file:text-light-primary file:font-label file:text-label-sm"
            />
            {uploadFileName && (
              <span className="font-mono text-mono-sm text-light-primary">
                Selected: {uploadFileName}
              </span>
            )}
          </label>
        </form>
      </Modal>
    </PortalLayout>
  );
}

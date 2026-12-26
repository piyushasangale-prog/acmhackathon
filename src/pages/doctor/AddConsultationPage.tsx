import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { PortalLayout } from '../../components/layout/PortalLayout';
import { Alert } from '../../components/ui/Alert';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { Icon } from '../../components/ui/Icon';
import { useApp } from '../../context/AppContext';
import type { PrescribedMedicine } from '../../types';
import { formatDate, getTodayISO, uid } from '../../utils/formatters';

function createEmptyMedicine(): PrescribedMedicine {
  return {
    id: uid('med'),
    name: '',
    dosage: '',
    frequency: '',
    timing: '',
    mealTiming: 'After food',
    startDate: getTodayISO(),
    endDate: '2027-01-22',
    instructions: '',
  };
}

export function AddConsultationPage() {
  const { patientId } = useParams<{ patientId: string }>();
  const navigate = useNavigate();
  const { state, session, saveConsultationByDoctor } = useApp();

  const doctor =
    state.doctors.find((d) => d.id === session?.userId) || state.doctors[0];
  const hasAccess = Boolean(
    patientId &&
      state.accessGrants.some(
        (g) => g.patientId === patientId && g.doctorId === doctor.id && g.status === 'allowed'
      )
  );
  const patient = hasAccess ? state.patients.find((p) => p.id === patientId) : undefined;

  const [consultDate, setConsultDate] = useState('2026-12-23');
  const [reasonForVisit, setReasonForVisit] = useState(
    'Routine glycaemic review & mild afternoon fatigue'
  );
  const [diagnosis, setDiagnosis] = useState(
    `${patient?.primaryCondition || 'General review'} — routine follow-up`
  );
  const [symptomsObserved, setSymptomsObserved] = useState(
    'Mild afternoon fatigue; occasional morning thirst.'
  );
  const [testsRecommended, setTestsRecommended] = useState(
    'Fasting Blood Glucose, Post-Prandial Blood Glucose, HbA1c'
  );
  const [treatmentPlan, setTreatmentPlan] = useState(
    'Continue ongoing therapy and review lab trends.'
  );
  const [clinicalAdvice, setClinicalAdvice] = useState(
    'Continue 30-minute morning walk; maintain low-GI diet.'
  );
  const [followUpDate, setFollowUpDate] = useState('2027-01-12');
  const [followUpInstructions, setFollowUpInstructions] = useState(
    'Bring fasting & PP glucose report to the next review.'
  );

  const [medicines, setMedicines] = useState<PrescribedMedicine[]>([
    {
      id: uid('med'),
      name: 'Metformin',
      dosage: '500 mg',
      frequency: 'Twice daily (1-0-1)',
      timing: 'Morning & Night',
      mealTiming: 'After food',
      startDate: '2026-12-23',
      endDate: '2027-01-22',
      instructions: 'Swallow whole with water; do not skip evening dose.',
    },
  ]);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);

  if (!patient || !hasAccess) {
    return (
      <PortalLayout portal="doctor">
        <div className="max-w-3xl">
          <EmptyState
            title="Access denied"
            description="An approved patient access grant is required before adding consultations."
            actionLabel="Back to My Patients"
            onAction={() => navigate('/doctor/patients')}
          />
        </div>
      </PortalLayout>
    );
  }

  const updateMedicine = (
    index: number,
    field: keyof PrescribedMedicine,
    value: string
  ) => {
    setMedicines((prev) =>
      prev.map((m, i) => (i === index ? { ...m, [field]: value } : m))
    );
  };

  const addMedicineCard = () => {
    setMedicines((prev) => [...prev, createEmptyMedicine()]);
  };

  const removeMedicineCard = (index: number) => {
    setMedicines((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== index) : prev));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (!consultDate) nextErrors.consultDate = 'Select consultation date.';
    if (!reasonForVisit.trim()) nextErrors.reasonForVisit = 'Enter reason for visit.';
    if (!diagnosis.trim()) nextErrors.diagnosis = 'Enter diagnosis.';

    const firstMed = medicines[0];
    if (firstMed && !firstMed.name.trim()) {
      nextErrors.medicine = 'Enter at least one medicine name or remove blank cards.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setSaving(true);
    try {
      const validMeds = medicines.filter((m) => m.name.trim());
      await saveConsultationByDoctor(
        {
          patientId: patient.id,
          date: consultDate,
          title: diagnosis.split('—')[0].trim() || reasonForVisit.trim(),
          doctorId: doctor.id,
          doctorName: doctor.name,
          doctorSpeciality: doctor.speciality,
          clinic: doctor.clinic.split(',')[0] || doctor.clinic,
          source: 'Doctor Added',
          reasonForVisit: reasonForVisit.trim(),
          diagnosis: diagnosis.trim(),
          symptomsObserved: symptomsObserved.trim(),
          testsRecommended: testsRecommended.trim(),
          treatmentPlan: treatmentPlan.trim(),
          clinicalAdvice: clinicalAdvice.trim(),
          followUpDate,
          followUpInstructions: followUpInstructions.trim(),
          medicines: validMeds,
          attachments: [
            ...validMeds.map((m) => ({
              id: uid('att'),
              kind: 'prescription' as const,
              title: `Prescription — ${m.name} ${m.dosage}`.trim(),
              summary: `${m.frequency} • ${m.mealTiming}`,
              fileName: `Rx_${patient.fullName.replace(/\s+/g, '')}_${consultDate}.pdf`,
              details: [
                `Medicine: ${m.name} ${m.dosage}`,
                `Frequency: ${m.frequency} (${m.timing})`,
                `Meal Timing: ${m.mealTiming}`,
                `Duration: ${formatDate(m.startDate)} – ${formatDate(m.endDate)}`,
                `Instructions: ${m.instructions || 'As directed'}`,
              ],
            })),
            ...(testsRecommended.trim()
              ? [
                  {
                    id: uid('att'),
                    kind: 'report' as const,
                    title: 'Recommended Diagnostic Tests',
                    summary: testsRecommended.trim(),
                    details: [
                      `Tests Recommended: ${testsRecommended.trim()}`,
                      `Ordered by: ${doctor.name}`,
                      `Follow-up Date: ${formatDate(followUpDate)}`,
                    ],
                  },
                ]
              : []),
          ],
        },
        followUpDate
          ? { date: followUpDate, instructions: followUpInstructions.trim() }
          : undefined
      );
      setSavedBanner(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <PortalLayout portal="doctor">
      <div className="max-w-4xl flex flex-col gap-6">
        <header className="border-b border-light-outline-variant pb-4">
          <div className="flex items-center gap-2 mb-1">
            <Link
              to={`/doctor/patients/${patient.id}`}
              className="font-label text-label-md text-light-primary hover:underline inline-flex items-center gap-1"
            >
              <Icon name="arrow_back" size={16} />
              <span>Back to Patient History</span>
            </Link>
          </div>
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Add Consultation
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant mt-0.5">
            Record clinical findings, prescriptions, tests, and follow-up instructions.
          </p>
        </header>

        {/* Red Allergy Warning on Top */}
        {patient.allergies.length > 0 && (
          <Alert variant="allergy">
            <span className="font-label text-label-lg text-light-on-error-container">
              Allergy Warning: {patient.allergies.join(', ')}
            </span>
          </Alert>
        )}

        {/* Save Success Message */}
        {savedBanner && (
          <Alert
            variant="success"
            action={
              <Link
                to={`/doctor/patients/${patient.id}`}
                className="font-label text-label-sm text-light-primary hover:underline"
              >
                View Patient History
              </Link>
            }
          >
            <span className="font-label text-label-md">
              Consultation and prescription saved to {patient.fullName}&apos;s medical history.
            </span>
          </Alert>
        )}

        {/* Consultation Form */}
        <form className="flex flex-col gap-6" onSubmit={handleSubmit} noValidate>
          <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-5 sm:p-6 flex flex-col gap-4">
            <h2 className="font-title text-title-lg text-light-on-surface">
              Consultation Details
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">
                  Patient ID
                </span>
                <input
                  type="text"
                  value={patient.id}
                  readOnly
                  className="w-full rounded border border-light-outline-variant bg-light-surface-container-low px-3 py-2 font-mono text-mono-md text-light-on-surface-variant"
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">
                  Patient Name
                </span>
                <input
                  type="text"
                  value={patient.fullName}
                  readOnly
                  className="w-full rounded border border-light-outline-variant bg-light-surface-container-low px-3 py-2 font-body text-body-md text-light-on-surface-variant"
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">
                  Consultation Date
                </span>
                <input
                  type="date"
                  value={consultDate}
                  onChange={(e) => setConsultDate(e.target.value)}
                  className={`w-full rounded border bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface tabular-nums focus:border-light-primary focus:ring-1 focus:ring-light-primary ${
                    errors.consultDate ? 'border-light-error' : 'border-light-outline-variant'
                  }`}
                />
                {errors.consultDate && (
                  <span className="font-body text-body-sm text-light-error">
                    {errors.consultDate}
                  </span>
                )}
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">
                  Reason for Visit
                </span>
                <input
                  type="text"
                  value={reasonForVisit}
                  onChange={(e) => setReasonForVisit(e.target.value)}
                  className={`w-full rounded border bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary ${
                    errors.reasonForVisit
                      ? 'border-light-error'
                      : 'border-light-outline-variant'
                  }`}
                />
                {errors.reasonForVisit && (
                  <span className="font-body text-body-sm text-light-error">
                    {errors.reasonForVisit}
                  </span>
                )}
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">
                  Diagnosis
                </span>
                <input
                  type="text"
                  value={diagnosis}
                  onChange={(e) => setDiagnosis(e.target.value)}
                  className={`w-full rounded border bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary ${
                    errors.diagnosis ? 'border-light-error' : 'border-light-outline-variant'
                  }`}
                />
                {errors.diagnosis && (
                  <span className="font-body text-body-sm text-light-error">
                    {errors.diagnosis}
                  </span>
                )}
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">
                  Symptoms Observed
                </span>
                <textarea
                  rows={2}
                  value={symptomsObserved}
                  onChange={(e) => setSymptomsObserved(e.target.value)}
                  className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">
                  Tests Recommended
                </span>
                <textarea
                  rows={2}
                  value={testsRecommended}
                  onChange={(e) => setTestsRecommended(e.target.value)}
                  className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">
                  Treatment Plan
                </span>
                <textarea
                  rows={2}
                  value={treatmentPlan}
                  onChange={(e) => setTreatmentPlan(e.target.value)}
                  className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">
                  Clinical Advice
                </span>
                <textarea
                  rows={2}
                  value={clinicalAdvice}
                  onChange={(e) => setClinicalAdvice(e.target.value)}
                  className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">
                  Follow-up Date
                </span>
                <input
                  type="date"
                  value={followUpDate}
                  onChange={(e) => setFollowUpDate(e.target.value)}
                  className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface tabular-nums focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                />
              </label>
              <label className="md:col-span-2 flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">
                  Follow-up Instructions
                </span>
                <input
                  type="text"
                  value={followUpInstructions}
                  onChange={(e) => setFollowUpInstructions(e.target.value)}
                  className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                />
              </label>
            </div>
          </section>

          {/* Medicine Cards */}
          <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-5 sm:p-6 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-title text-title-lg text-light-on-surface">
                Prescribed Medicines
              </h2>
              <Button variant="soft" size="sm" onClick={addMedicineCard}>
                <Icon name="add" size={18} />
                <span>Add Medicine</span>
              </Button>
            </div>

            {errors.medicine && (
              <Alert variant="allergy" compact>
                <span className="font-body text-body-sm">{errors.medicine}</span>
              </Alert>
            )}

            <div className="flex flex-col gap-4">
              {medicines.map((med, idx) => (
                <div
                  key={med.id}
                  className="p-4 rounded bg-light-surface border border-light-outline-variant flex flex-col gap-3"
                >
                  {medicines.length > 1 && (
                    <div className="flex items-center justify-between gap-2 pb-1 border-b border-light-outline-variant">
                      <span className="font-label text-label-sm text-light-on-surface-variant">
                        Medicine #{idx + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeMedicineCard(idx)}
                        className="font-label text-label-sm text-light-on-surface-variant hover:text-light-on-surface hover:underline"
                      >
                        Remove
                      </button>
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                    <label className="md:col-span-2 flex flex-col gap-1">
                      <span className="font-label text-label-sm text-light-on-surface">
                        Medicine Name
                      </span>
                      <input
                        type="text"
                        value={med.name}
                        onChange={(e) => updateMedicine(idx, 'name', e.target.value)}
                        placeholder="e.g. Metformin"
                        className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-1.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                      />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="font-label text-label-sm text-light-on-surface">
                        Dosage
                      </span>
                      <input
                        type="text"
                        value={med.dosage}
                        onChange={(e) => updateMedicine(idx, 'dosage', e.target.value)}
                        placeholder="500 mg"
                        className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-1.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                      />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="font-label text-label-sm text-light-on-surface">
                        Frequency
                      </span>
                      <input
                        type="text"
                        value={med.frequency}
                        onChange={(e) => updateMedicine(idx, 'frequency', e.target.value)}
                        placeholder="Twice daily (1-0-1)"
                        className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-1.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                    <label className="flex flex-col gap-1">
                      <span className="font-label text-label-sm text-light-on-surface">
                        Timing
                      </span>
                      <input
                        type="text"
                        value={med.timing}
                        onChange={(e) => updateMedicine(idx, 'timing', e.target.value)}
                        placeholder="Morning & Night"
                        className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-1.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                      />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="font-label text-label-sm text-light-on-surface">
                        Meal Timing
                      </span>
                      <select
                        value={med.mealTiming}
                        onChange={(e) =>
                          updateMedicine(
                            idx,
                            'mealTiming',
                            e.target.value as PrescribedMedicine['mealTiming']
                          )
                        }
                        className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest pl-3 pr-9 py-1.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                      >
                        <option value="Before food">Before food</option>
                        <option value="After food">After food</option>
                        <option value="With food">With food</option>
                      </select>
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="font-label text-label-sm text-light-on-surface">
                        Start Date
                      </span>
                      <input
                        type="date"
                        value={med.startDate}
                        onChange={(e) => updateMedicine(idx, 'startDate', e.target.value)}
                        className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-1.5 font-body text-body-md text-light-on-surface tabular-nums focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                      />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="font-label text-label-sm text-light-on-surface">
                        End Date
                      </span>
                      <input
                        type="date"
                        value={med.endDate}
                        onChange={(e) => updateMedicine(idx, 'endDate', e.target.value)}
                        className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-1.5 font-body text-body-md text-light-on-surface tabular-nums focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                      />
                    </label>
                  </div>

                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-sm text-light-on-surface">
                      Instructions
                    </span>
                    <input
                      type="text"
                      value={med.instructions}
                      onChange={(e) => updateMedicine(idx, 'instructions', e.target.value)}
                      placeholder="Swallow whole with water; do not skip dose."
                      className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-1.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                    />
                  </label>
                </div>
              ))}
            </div>
          </section>

          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" size="lg" loading={saving}>
              Save Consultation
            </Button>
            <Link
              to={`/doctor/patients/${patient.id}`}
              className="inline-flex items-center justify-center px-4 py-2 rounded bg-light-surface-container-lowest text-light-primary border border-light-outline-variant hover:bg-light-primary-container hover:border-light-primary transition-colors duration-state-change font-label text-label-lg"
            >
              Cancel
            </Link>
          </div>
        </form>
      </div>
    </PortalLayout>
  );
}

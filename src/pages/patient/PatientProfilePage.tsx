import { useState } from 'react';
import { PortalLayout } from '../../components/layout/PortalLayout';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Icon } from '../../components/ui/Icon';
import { Modal } from '../../components/ui/Modal';
import { useApp } from '../../context/AppContext';
import type { TreatmentCategory, TreatmentRecord } from '../../types';
import {
  formatDate,
  formatTreatmentCategory,
  getTodayISO,
  isValidEmail,
  isValidPhone,
} from '../../utils/formatters';

interface TreatmentFormState {
  title: string;
  category: TreatmentCategory;
  notes: string;
  startDate: string;
  endDate: string;
  status: 'current' | 'past';
}

const EMPTY_TREATMENT_FORM = (): TreatmentFormState => ({
  title: '',
  category: 'medication',
  notes: '',
  startDate: getTodayISO(),
  endDate: '',
  status: 'current',
});

interface ProfileFormState {
  fullName: string;
  email: string;
  dateOfBirth: string;
  age: string;
  bloodGroup: string;
  phone: string;
  conditionsSummary: string;
  deficiencies: string;
  otherConditions: string;
  medicationAllergiesText: string;
  otherAllergiesText: string;
  precautions: string;
  importantNotes: string;
  pastTreatmentHistory: string;
  currentTreatment: string;
  currentPassword: string;
  newPassword: string;
}

export function PatientProfilePage() {
  const { state, session, updatePatientProfile, addTreatment, updateTreatment, pushToast } =
    useApp();
  const patient =
    state.patients.find((p) => p.id === session?.userId) || state.patients[0];

  const buildSnapshot = (): ProfileFormState => ({
    fullName: patient.fullName,
    email: patient.email,
    dateOfBirth: patient.dateOfBirth,
    age: String(patient.age),
    bloodGroup: patient.bloodGroup,
    phone: patient.phone,
    conditionsSummary: patient.conditionsSummary,
    deficiencies: patient.deficiencies,
    otherConditions: patient.otherConditions,
    medicationAllergiesText: patient.medicationAllergiesText,
    otherAllergiesText: patient.otherAllergiesText,
    precautions: patient.precautions,
    importantNotes: patient.importantNotes,
    pastTreatmentHistory: patient.pastTreatmentHistory || '',
    currentTreatment: patient.currentTreatment || '',
    currentPassword: '',
    newPassword: '',
  });

  const [isEditing, setIsEditing] = useState(false);
  const [form, setForm] = useState<ProfileFormState>(() => buildSnapshot());
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Add / Edit Treatment Modal state
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<TreatmentRecord | null>(null);
  const [txForm, setTxForm] = useState<TreatmentFormState>(() => EMPTY_TREATMENT_FORM());
  const [txErrors, setTxErrors] = useState<Record<string, string>>({});
  const [txSaving, setTxSaving] = useState(false);

  const openAddTreatment = () => {
    setEditingTx(null);
    setTxForm(EMPTY_TREATMENT_FORM());
    setTxErrors({});
    setTxModalOpen(true);
  };

  const openEditTreatment = (tx: TreatmentRecord) => {
    setEditingTx(tx);
    setTxForm({
      title: tx.title,
      category: tx.category,
      notes: tx.notes || '',
      startDate: tx.startDate || '',
      endDate: tx.status === 'current' ? '' : tx.endDate || '',
      status: tx.status,
    });
    setTxErrors({});
    setTxModalOpen(true);
  };

  const handleSaveTreatment = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (!txForm.title.trim()) nextErrors.title = 'Treatment name is required.';
    if (!txForm.category) nextErrors.category = 'Category is required.';
    if (!txForm.startDate) nextErrors.startDate = 'Start date is required.';
    if (txForm.status !== 'current' && txForm.status !== 'past') {
      nextErrors.status = 'Status is required.';
    }
    if (txForm.status === 'current' && txForm.endDate) {
      nextErrors.endDate = 'Ongoing treatments cannot have an end date.';
    } else if (txForm.endDate && txForm.startDate && txForm.endDate < txForm.startDate) {
      nextErrors.endDate = 'End date cannot be before start date.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setTxErrors(nextErrors);
      return;
    }

    setTxErrors({});
    setTxSaving(true);
    try {
      const payload = {
        title: txForm.title.trim(),
        provider: editingTx?.provider || 'Patient Added',
        period: '',
        category: txForm.category,
        status: txForm.status,
        notes: txForm.notes.trim() || undefined,
        startDate: txForm.startDate,
        endDate: txForm.status === 'current' ? undefined : txForm.endDate || undefined,
      };
      if (editingTx) {
        await updateTreatment(editingTx.id, payload);
      } else {
        await addTreatment({ ...payload, patientId: patient.id });
      }
      setTxModalOpen(false);
    } catch (err) {
      setTxErrors({
        form: err instanceof Error ? err.message : 'Unable to save treatment.',
      });
    } finally {
      setTxSaving(false);
    }
  };

  const patientTreatments = state.treatments.filter((t) => t.patientId === patient.id);
  const currentTreatments = patientTreatments.filter((t) => t.status === 'current');
  const pastTreatments = patientTreatments.filter((t) => t.status === 'past');

  const handleEdit = () => {
    setForm(buildSnapshot());
    setErrors({});
    setSaveSuccess(false);
    setIsEditing(true);
  };

  const handleCancel = () => {
    setForm(buildSnapshot());
    setErrors({});
    setIsEditing(false);
  };

  const handleSave = async () => {
    const nextErrors: Record<string, string> = {};
    if (form.fullName.trim().length < 2) nextErrors.fullName = 'Enter a valid full name.';
    if (!isValidEmail(form.email)) nextErrors.email = 'Enter a valid email address.';
    const numericAge = Number(form.age);
    if (!Number.isFinite(numericAge) || numericAge < 0 || numericAge > 125) {
      nextErrors.age = 'Age must be between 0 and 125.';
    }
    if (!isValidPhone(form.phone)) {
      nextErrors.phone = 'Enter a valid 10-digit phone number.';
    }
    if (form.newPassword.length > 0) {
      if (form.newPassword.length < 6) {
        nextErrors.newPassword = 'New password must be at least 6 characters.';
      }
      if (!form.currentPassword) {
        nextErrors.currentPassword = 'Enter your current password to set a new one.';
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    const parsedAllergies = form.medicationAllergiesText
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s && s.toLowerCase() !== 'none' && s.toLowerCase() !== 'none reported');

    setSaving(true);
    setErrors({});
    try {
      await updatePatientProfile(patient.id, {
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        dateOfBirth: form.dateOfBirth,
        age: numericAge,
        bloodGroup: form.bloodGroup,
        phone: form.phone.trim(),
        conditionsSummary: form.conditionsSummary.trim(),
        primaryCondition:
          form.conditionsSummary.split('(')[0]?.trim() || patient.primaryCondition,
        deficiencies: form.deficiencies.trim(),
        otherConditions: form.otherConditions.trim(),
        medicationAllergiesText: form.medicationAllergiesText.trim() || 'None reported',
        otherAllergiesText: form.otherAllergiesText.trim() || 'None reported',
        allergies: parsedAllergies,
        precautions: form.precautions.trim(),
        importantNotes: form.importantNotes.trim(),
        pastTreatmentHistory: form.pastTreatmentHistory.trim(),
        currentTreatment: form.currentTreatment.trim(),
        currentPassword: form.newPassword ? form.currentPassword : undefined,
        newPassword: form.newPassword || undefined,
      });
      setIsEditing(false);
      setSaveSuccess(true);
      pushToast('Patient profile updated and saved', 'success');
    } catch (err) {
      setErrors({
        form: err instanceof Error ? err.message : 'Unable to save profile.',
      });
    } finally {
      setSaving(false);
    }
  };

  const fieldBg = isEditing
    ? 'bg-light-surface-container-lowest'
    : 'bg-light-surface-container-low';

  return (
    <PortalLayout portal="patient">
      <div className="max-w-5xl flex flex-col gap-6">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-light-outline-variant pb-4">
          <div>
            <h1 className="font-headline text-headline-lg text-light-on-surface">
              Patient Profile
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant mt-0.5">
              Personal details, medical conditions, allergies, precautions, and treatments.
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            {!isEditing ? (
              <Button variant="secondary" onClick={handleEdit}>
                <Icon name="edit" size={18} />
                <span>Edit</span>
              </Button>
            ) : (
              <>
                <Button variant="destructive" onClick={handleCancel} disabled={saving}>
                  Cancel
                </Button>
                <Button loading={saving} onClick={handleSave}>
                  Save
                </Button>
              </>
            )}
          </div>
        </header>

        {/* Save Success Banner */}
        {saveSuccess && (
          <Alert
            variant="success"
            action={
              <button
                type="button"
                onClick={() => setSaveSuccess(false)}
                className="font-label text-label-sm text-light-primary hover:underline"
              >
                Dismiss
              </button>
            }
          >
            <span className="font-label text-label-md">
              Patient profile updated and saved.
            </span>
          </Alert>
        )}

        {/* Save Error Banner */}
        {errors.form && (
          <Alert variant="allergy" compact>
            <span className="font-body text-body-sm">{errors.form}</span>
          </Alert>
        )}

        {/* Personal Details */}
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-5 sm:p-6 flex flex-col gap-4">
          <h2 className="font-title text-title-lg text-light-on-surface">Personal Details</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">Full name</span>
              <input
                type="text"
                value={isEditing ? form.fullName : patient.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                disabled={!isEditing}
                className={`w-full rounded border px-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary ${fieldBg} ${
                  errors.fullName ? 'border-light-error' : 'border-light-outline-variant'
                }`}
              />
              {errors.fullName && (
                <span className="font-body text-body-sm text-light-error">
                  {errors.fullName}
                </span>
              )}
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">Email address</span>
              <input
                type="email"
                value={isEditing ? form.email : patient.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                disabled={!isEditing}
                className={`w-full rounded border px-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary ${fieldBg} ${
                  errors.email ? 'border-light-error' : 'border-light-outline-variant'
                }`}
              />
              {errors.email && (
                <span className="font-body text-body-sm text-light-error">
                  {errors.email}
                </span>
              )}
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">Patient ID</span>
              <input
                type="text"
                value={patient.id}
                readOnly
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-low px-3 py-2 font-mono text-mono-md text-light-on-surface-variant"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">
                Date of Birth
              </span>
              <input
                type="date"
                value={isEditing ? form.dateOfBirth : patient.dateOfBirth}
                onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
                disabled={!isEditing}
                className={`w-full rounded border border-light-outline-variant px-3 py-2 font-body text-body-md text-light-on-surface tabular-nums focus:border-light-primary focus:ring-1 focus:ring-light-primary ${fieldBg}`}
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">Age</span>
              <input
                type="number"
                value={isEditing ? form.age : String(patient.age)}
                onChange={(e) => setForm({ ...form, age: e.target.value })}
                disabled={!isEditing}
                className={`w-full rounded border px-3 py-2 font-body text-body-md text-light-on-surface tabular-nums focus:border-light-primary focus:ring-1 focus:ring-light-primary ${fieldBg} ${
                  errors.age ? 'border-light-error' : 'border-light-outline-variant'
                }`}
              />
              {errors.age && (
                <span className="font-body text-body-sm text-light-error">{errors.age}</span>
              )}
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">
                Blood group
              </span>
              <select
                value={isEditing ? form.bloodGroup : patient.bloodGroup}
                onChange={(e) => setForm({ ...form, bloodGroup: e.target.value })}
                disabled={!isEditing}
                className={`w-full rounded border border-light-outline-variant pl-3 pr-9 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary ${fieldBg}`}
              >
                {['B+', 'A+', 'O+', 'AB+', 'B-', 'A-', 'O-', 'AB-'].map((bg) => (
                  <option key={bg} value={bg}>
                    {bg}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">
                Phone number
              </span>
              <input
                type="tel"
                value={isEditing ? form.phone : patient.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                disabled={!isEditing}
                className={`w-full rounded border px-3 py-2 font-body text-body-md text-light-on-surface tabular-nums focus:border-light-primary focus:ring-1 focus:ring-light-primary ${fieldBg} ${
                  errors.phone ? 'border-light-error' : 'border-light-outline-variant'
                }`}
              />
              {errors.phone && (
                <span className="font-body text-body-sm text-light-error">{errors.phone}</span>
              )}
            </label>
          </div>
        </section>

        {/* Conditions, Allergies & Deficiencies */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
          <section className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-5 sm:p-6 flex flex-col gap-4">
            <h2 className="font-title text-title-lg text-light-on-surface">
              Medical Conditions &amp; Deficiencies
            </h2>
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">
                Existing Conditions
              </span>
              <input
                type="text"
                value={isEditing ? form.conditionsSummary : patient.conditionsSummary}
                onChange={(e) => setForm({ ...form, conditionsSummary: e.target.value })}
                disabled={!isEditing}
                className={`w-full rounded border border-light-outline-variant px-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary ${fieldBg}`}
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">
                Deficiencies
              </span>
              <input
                type="text"
                value={isEditing ? form.deficiencies : patient.deficiencies}
                onChange={(e) => setForm({ ...form, deficiencies: e.target.value })}
                disabled={!isEditing}
                className={`w-full rounded border border-light-outline-variant px-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary ${fieldBg}`}
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">
                Other Health Conditions
              </span>
              <input
                type="text"
                value={isEditing ? form.otherConditions : patient.otherConditions}
                onChange={(e) => setForm({ ...form, otherConditions: e.target.value })}
                disabled={!isEditing}
                className={`w-full rounded border border-light-outline-variant px-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary ${fieldBg}`}
              />
            </label>
          </section>

          <section className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-5 sm:p-6 flex flex-col gap-4">
            <h2 className="font-title text-title-lg text-light-on-surface">
              Allergies &amp; Medication Allergies
            </h2>
            {patient.allergies.length > 0 ? (
              <Alert variant="allergy" compact>
                <p className="font-label text-label-md text-light-on-error-container">
                  {patient.allergies.join(', ')}
                </p>
              </Alert>
            ) : (
              <Alert variant="info" compact>
                <p className="font-label text-label-md">No known medication allergies</p>
              </Alert>
            )}
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">
                Medication Allergies
              </span>
              <input
                type="text"
                value={
                  isEditing ? form.medicationAllergiesText : patient.medicationAllergiesText
                }
                onChange={(e) =>
                  setForm({ ...form, medicationAllergiesText: e.target.value })
                }
                disabled={!isEditing}
                placeholder="Comma-separated (e.g. Penicillin, Sulfa)"
                className={`w-full rounded border border-light-outline-variant px-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary ${fieldBg}`}
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">
                Other Allergies
              </span>
              <input
                type="text"
                value={isEditing ? form.otherAllergiesText : patient.otherAllergiesText}
                onChange={(e) => setForm({ ...form, otherAllergiesText: e.target.value })}
                disabled={!isEditing}
                className={`w-full rounded border border-light-outline-variant px-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary ${fieldBg}`}
              />
            </label>
          </section>
        </div>

        {/* Precautions & Important Medical Notes */}
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-5 sm:p-6 flex flex-col gap-4">
          <h2 className="font-title text-title-lg text-light-on-surface">
            Precautions &amp; Important Medical Notes
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">
                Precautions
              </span>
              <textarea
                rows={2}
                value={isEditing ? form.precautions : patient.precautions}
                onChange={(e) => setForm({ ...form, precautions: e.target.value })}
                disabled={!isEditing}
                className={`w-full rounded border border-light-outline-variant px-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary ${fieldBg}`}
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">
                Important Medical Notes
              </span>
              <textarea
                rows={2}
                value={isEditing ? form.importantNotes : patient.importantNotes}
                onChange={(e) => setForm({ ...form, importantNotes: e.target.value })}
                disabled={!isEditing}
                className={`w-full rounded border border-light-outline-variant px-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary ${fieldBg}`}
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">
                Past treatment history
              </span>
              <textarea
                rows={2}
                value={
                  isEditing
                    ? form.pastTreatmentHistory
                    : patient.pastTreatmentHistory || ''
                }
                placeholder="No past treatment history recorded"
                onChange={(e) =>
                  setForm({ ...form, pastTreatmentHistory: e.target.value })
                }
                disabled={!isEditing}
                className={`w-full rounded border border-light-outline-variant px-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary ${fieldBg}`}
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">
                Current treatment
              </span>
              <textarea
                rows={2}
                value={
                  isEditing ? form.currentTreatment : patient.currentTreatment || ''
                }
                placeholder="No current treatment recorded"
                onChange={(e) => setForm({ ...form, currentTreatment: e.target.value })}
                disabled={!isEditing}
                className={`w-full rounded border border-light-outline-variant px-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary ${fieldBg}`}
              />
            </label>
          </div>
          {isEditing && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-light-outline-variant">
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">
                  Current password (only to change password)
                </span>
                <input
                  type="password"
                  value={form.currentPassword}
                  onChange={(e) => setForm({ ...form, currentPassword: e.target.value })}
                  autoComplete="current-password"
                  className={`w-full rounded border px-3 py-2 font-body text-body-md text-light-on-surface bg-light-surface-container-lowest focus:border-light-primary focus:ring-1 focus:ring-light-primary ${
                    errors.currentPassword ? 'border-light-error' : 'border-light-outline-variant'
                  }`}
                />
                {errors.currentPassword && (
                  <span className="font-body text-body-sm text-light-error">
                    {errors.currentPassword}
                  </span>
                )}
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">
                  New password (optional)
                </span>
                <input
                  type="password"
                  value={form.newPassword}
                  onChange={(e) => setForm({ ...form, newPassword: e.target.value })}
                  autoComplete="new-password"
                  placeholder="At least 6 characters"
                  className={`w-full rounded border px-3 py-2 font-body text-body-md text-light-on-surface bg-light-surface-container-lowest focus:border-light-primary focus:ring-1 focus:ring-light-primary ${
                    errors.newPassword ? 'border-light-error' : 'border-light-outline-variant'
                  }`}
                />
                {errors.newPassword && (
                  <span className="font-body text-body-sm text-light-error">
                    {errors.newPassword}
                  </span>
                )}
              </label>
            </div>
          )}
        </section>

        {/* Current & Past Treatments */}
        <section className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Treatments
            </h2>
            <Button variant="secondary" size="sm" onClick={openAddTreatment}>
              <Icon name="add" size={18} />
              <span>Add Treatment</span>
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
            <section className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-5 sm:p-6 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2 border-b border-light-outline-variant pb-2.5">
                <h3 className="font-title text-title-lg text-light-on-surface">
                  Current Treatments
                </h3>
                <Badge variant="status">Ongoing</Badge>
              </div>
              {currentTreatments.length > 0 ? (
                currentTreatments.map((tx) => (
                  <div
                    key={tx.id}
                    className="p-3.5 rounded bg-light-surface border border-light-outline-variant flex flex-col gap-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-label text-label-md text-light-on-surface">{tx.title}</p>
                      <span className="font-label text-label-sm text-light-primary shrink-0">
                        {formatTreatmentCategory(tx.category)}
                      </span>
                    </div>
                    <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                      {tx.startDate ? `Started ${formatDate(tx.startDate)} • Ongoing` : tx.period}
                    </p>
                    {tx.notes && (
                      <p className="font-body text-body-sm text-light-on-surface">
                        {tx.notes}
                      </p>
                    )}
                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={() => openEditTreatment(tx)}
                        className="font-label text-label-sm text-light-primary hover:underline inline-flex items-center gap-1"
                      >
                        <Icon name="edit" size={14} />
                        <span>Edit</span>
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  No ongoing treatments listed.
                </p>
              )}
            </section>

            <section className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-5 sm:p-6 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2 border-b border-light-outline-variant pb-2.5">
                <h3 className="font-title text-title-lg text-light-on-surface">
                  Past Treatments
                </h3>
                <Badge variant="neutral">Completed</Badge>
              </div>
              {pastTreatments.length > 0 ? (
                pastTreatments.map((tx) => (
                  <div
                    key={tx.id}
                    className="p-3.5 rounded bg-light-surface border border-light-outline-variant flex flex-col gap-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-label text-label-md text-light-on-surface">{tx.title}</p>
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
                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={() => openEditTreatment(tx)}
                        className="font-label text-label-sm text-light-primary hover:underline inline-flex items-center gap-1"
                      >
                        <Icon name="edit" size={14} />
                        <span>Edit</span>
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  No past treatments listed.
                </p>
              )}
            </section>
          </div>
        </section>
      </div>

      {/* Add / Edit Treatment Modal */}
      <Modal
        open={txModalOpen}
        onClose={() => setTxModalOpen(false)}
        title={editingTx ? 'Edit Treatment' : 'Add Treatment'}
        subtitle="Ongoing treatments appear under Current Treatments; Completed treatments appear under Past Treatments."
        maxWidth="md"
        footer={
          <>
            <Button
              variant="destructive"
              onClick={() => setTxModalOpen(false)}
              disabled={txSaving}
            >
              Cancel
            </Button>
            <Button type="submit" form="treatment-form" loading={txSaving}>
              {editingTx ? 'Save Changes' : 'Add Treatment'}
            </Button>
          </>
        }
      >
        <form id="treatment-form" onSubmit={handleSaveTreatment} className="flex flex-col gap-4" noValidate>
          {txErrors.form && (
            <Alert variant="allergy" compact>
              <span className="font-body text-body-sm">{txErrors.form}</span>
            </Alert>
          )}

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface">
              Treatment Name *
            </span>
            <input
              type="text"
              value={txForm.title}
              onChange={(e) => setTxForm({ ...txForm, title: e.target.value })}
              placeholder="e.g. Metformin 500 mg (BD after food)"
              className={`w-full rounded border bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary ${
                txErrors.title ? 'border-light-error' : 'border-light-outline-variant'
              }`}
            />
            {txErrors.title && (
              <span className="font-body text-body-sm text-light-error">{txErrors.title}</span>
            )}
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">
                Category *
              </span>
              <select
                value={txForm.category}
                onChange={(e) =>
                  setTxForm({ ...txForm, category: e.target.value as TreatmentCategory })
                }
                className={`w-full rounded border bg-light-surface-container-lowest pl-3 pr-9 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary ${
                  txErrors.category ? 'border-light-error' : 'border-light-outline-variant'
                }`}
              >
                <option value="medication">Medication</option>
                <option value="chemotherapy">Chemotherapy</option>
                <option value="radiotherapy">Radiotherapy</option>
                <option value="physiotherapy">Physiotherapy</option>
                <option value="other">Other</option>
              </select>
              {txErrors.category && (
                <span className="font-body text-body-sm text-light-error">{txErrors.category}</span>
              )}
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">
                Status *
              </span>
              <select
                value={txForm.status}
                onChange={(e) => {
                  const nextStatus = e.target.value as 'current' | 'past';
                  setTxForm({
                    ...txForm,
                    status: nextStatus,
                    endDate: nextStatus === 'current' ? '' : txForm.endDate,
                  });
                  if (nextStatus === 'current' && txErrors.endDate) {
                    setTxErrors({ ...txErrors, endDate: '' });
                  }
                }}
                className={`w-full rounded border bg-light-surface-container-lowest pl-3 pr-9 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary ${
                  txErrors.status ? 'border-light-error' : 'border-light-outline-variant'
                }`}
              >
                <option value="current">Ongoing</option>
                <option value="past">Completed</option>
              </select>
              {txErrors.status && (
                <span className="font-body text-body-sm text-light-error">{txErrors.status}</span>
              )}
            </label>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface">
              Description
            </span>
            <textarea
              rows={2}
              value={txForm.notes}
              onChange={(e) => setTxForm({ ...txForm, notes: e.target.value })}
              placeholder="Optional dosage details, clinic notes, or instructions"
              className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">
                Start Date *
              </span>
              <input
                type="date"
                value={txForm.startDate}
                onChange={(e) => setTxForm({ ...txForm, startDate: e.target.value })}
                className={`w-full rounded border bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface tabular-nums focus:border-light-primary focus:ring-1 focus:ring-light-primary ${
                  txErrors.startDate ? 'border-light-error' : 'border-light-outline-variant'
                }`}
              />
              {txErrors.startDate && (
                <span className="font-body text-body-sm text-light-error">{txErrors.startDate}</span>
              )}
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">
                End Date {txForm.status === 'current' ? '(none for Ongoing)' : '(optional)'}
              </span>
              <input
                type="date"
                min={txForm.startDate || undefined}
                disabled={txForm.status === 'current'}
                value={txForm.status === 'current' ? '' : txForm.endDate}
                onChange={(e) => setTxForm({ ...txForm, endDate: e.target.value })}
                className={`w-full rounded border px-3 py-2 font-body text-body-md text-light-on-surface tabular-nums focus:border-light-primary focus:ring-1 focus:ring-light-primary ${
                  txForm.status === 'current'
                    ? 'bg-light-surface-container-low text-light-on-surface-variant'
                    : 'bg-light-surface-container-lowest'
                } ${txErrors.endDate ? 'border-light-error' : 'border-light-outline-variant'}`}
              />
              {txErrors.endDate && (
                <span className="font-body text-body-sm text-light-error">{txErrors.endDate}</span>
              )}
            </label>
          </div>
        </form>
      </Modal>
    </PortalLayout>
  );
}

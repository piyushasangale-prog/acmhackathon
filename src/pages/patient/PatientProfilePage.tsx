import { useState } from 'react';
import { PortalLayout } from '../../components/layout/PortalLayout';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Icon } from '../../components/ui/Icon';
import { useApp } from '../../context/AppContext';
import { formatTreatmentCategory, isValidEmail, isValidPhone } from '../../utils/formatters';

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
  const { state, session, updatePatientProfile, pushToast } = useApp();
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
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
          <section className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-5 sm:p-6 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2 border-b border-light-outline-variant pb-2.5">
              <h2 className="font-title text-title-lg text-light-on-surface">
                Current Treatments
              </h2>
              <Badge variant="status">Ongoing</Badge>
            </div>
            {currentTreatments.length > 0 ? (
              currentTreatments.map((tx) => (
                <div
                  key={tx.id}
                  className="p-3.5 rounded bg-light-surface border border-light-outline-variant flex flex-col gap-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-label text-label-md text-light-on-surface">{tx.title}</p>
                    <span className="font-label text-label-sm text-light-primary shrink-0">
                      {formatTreatmentCategory(tx.category)}
                    </span>
                  </div>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    {tx.period}
                  </p>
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
              <h2 className="font-title text-title-lg text-light-on-surface">
                Past Treatments
              </h2>
              <Badge variant="neutral">Completed</Badge>
            </div>
            {pastTreatments.length > 0 ? (
              pastTreatments.map((tx) => (
                <div
                  key={tx.id}
                  className="p-3.5 rounded bg-light-surface border border-light-outline-variant flex flex-col gap-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-label text-label-md text-light-on-surface">{tx.title}</p>
                    <span className="font-label text-label-sm text-light-on-surface-variant shrink-0">
                      {formatTreatmentCategory(tx.category)}
                    </span>
                  </div>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    {tx.period}
                  </p>
                </div>
              ))
            ) : (
              <p className="font-body text-body-sm text-light-on-surface-variant">
                No past treatments listed.
              </p>
            )}
          </section>
        </div>
      </div>
    </PortalLayout>
  );
}

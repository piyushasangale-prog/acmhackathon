import React, { useState } from 'react';
import { PortalLayout } from '../../components/layout/PortalLayout';
import { Alert } from '../../components/ui/Alert';
import { Button } from '../../components/ui/Button';
import { useApp } from '../../context/AppContext';
import { isValidEmail } from '../../utils/formatters';

export function DoctorProfilePage() {
  const { state, session, updateDoctorProfile, pushToast } = useApp();
  const doctor =
    state.doctors.find((d) => d.id === session?.userId) || state.doctors[0];

  const [name, setName] = useState(doctor.name);
  const [email, setEmail] = useState(doctor.email);
  const [phone, setPhone] = useState(doctor.phone || '');
  const [consultationHours, setConsultationHours] = useState(doctor.consultationHours || '');
  const [qualification, setQualification] = useState(doctor.qualification);
  const [speciality, setSpeciality] = useState(doctor.speciality);
  const [clinic, setClinic] = useState(doctor.clinic);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (name.trim().length < 3) nextErrors.name = 'Enter the doctor full name.';
    if (!isValidEmail(email)) nextErrors.email = 'Enter a valid email address.';
    if (!qualification.trim()) nextErrors.qualification = 'Enter qualification details.';
    if (!speciality.trim()) nextErrors.speciality = 'Enter speciality.';
    if (!clinic.trim()) nextErrors.clinic = 'Enter hospital or clinic name.';
    if (newPassword.length > 0) {
      if (newPassword.length < 6) nextErrors.newPassword = 'New password must be at least 6 characters.';
      if (!currentPassword) nextErrors.currentPassword = 'Enter your current password to change it.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      setSaved(false);
      return;
    }

    setErrors({});
    setSaving(true);
    try {
      await updateDoctorProfile(doctor.id, {
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        consultationHours: consultationHours.trim(),
        qualification: qualification.trim(),
        speciality: speciality.trim(),
        clinic: clinic.trim(),
        currentPassword: newPassword ? currentPassword : undefined,
        newPassword: newPassword || undefined,
      });
      setCurrentPassword('');
      setNewPassword('');
      setSaved(true);
      pushToast('Doctor profile updated', 'success');
    } catch (err) {
      setErrors({
        form: err instanceof Error ? err.message : 'Unable to save doctor profile.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <PortalLayout portal="doctor">
      <div className="max-w-3xl flex flex-col gap-6">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-light-outline-variant pb-4">
          <div>
            <h1 className="font-headline text-headline-lg text-light-on-surface">
              Doctor Profile
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant mt-0.5">
              Qualification, speciality, and clinic or hospital details.
            </p>
          </div>
          <Button type="submit" form="doctor-profile-form" loading={saving}>
            Save Changes
          </Button>
        </header>

        {saved && (
          <Alert
            variant="success"
            action={
              <button
                type="button"
                onClick={() => setSaved(false)}
                className="font-label text-label-sm text-light-primary hover:underline"
              >
                Dismiss
              </button>
            }
          >
            <span className="font-label text-label-md">
              Doctor profile saved successfully.
            </span>
          </Alert>
        )}

        {errors.form && (
          <Alert variant="allergy" compact>
            <span className="font-body text-body-sm">{errors.form}</span>
          </Alert>
        )}

        <form
          id="doctor-profile-form"
          onSubmit={handleSave}
          noValidate
          className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-5 sm:p-6 flex flex-col gap-4"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">
                Doctor name
              </span>
              <input
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setSaved(false);
                }}
                className={`w-full rounded border bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary ${
                  errors.name ? 'border-light-error' : 'border-light-outline-variant'
                }`}
              />
              {errors.name && (
                <span className="font-body text-body-sm text-light-error">{errors.name}</span>
              )}
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">
                Registration ID
              </span>
              <input
                type="text"
                value={doctor.registrationId}
                readOnly
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-low px-3 py-2 font-mono text-mono-md text-light-on-surface-variant"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">
                Email address
              </span>
              <input
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setSaved(false);
                }}
                className={`w-full rounded border bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary ${
                  errors.email ? 'border-light-error' : 'border-light-outline-variant'
                }`}
              />
              {errors.email && (
                <span className="font-body text-body-sm text-light-error">{errors.email}</span>
              )}
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">
                Phone number
              </span>
              <input
                type="tel"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  setSaved(false);
                }}
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">
                Qualification
              </span>
              <input
                type="text"
                value={qualification}
                onChange={(e) => {
                  setQualification(e.target.value);
                  setSaved(false);
                }}
                className={`w-full rounded border bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary ${
                  errors.qualification
                    ? 'border-light-error'
                    : 'border-light-outline-variant'
                }`}
              />
              {errors.qualification && (
                <span className="font-body text-body-sm text-light-error">
                  {errors.qualification}
                </span>
              )}
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">
                Speciality
              </span>
              <input
                type="text"
                value={speciality}
                onChange={(e) => {
                  setSpeciality(e.target.value);
                  setSaved(false);
                }}
                className={`w-full rounded border bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary ${
                  errors.speciality ? 'border-light-error' : 'border-light-outline-variant'
                }`}
              />
              {errors.speciality && (
                <span className="font-body text-body-sm text-light-error">
                  {errors.speciality}
                </span>
              )}
            </label>

            <label className="md:col-span-2 flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">
                Hospital / Clinic
              </span>
              <input
                type="text"
                value={clinic}
                onChange={(e) => {
                  setClinic(e.target.value);
                  setSaved(false);
                }}
                className={`w-full rounded border bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary ${
                  errors.clinic ? 'border-light-error' : 'border-light-outline-variant'
                }`}
              />
              {errors.clinic && (
                <span className="font-body text-body-sm text-light-error">
                  {errors.clinic}
                </span>
              )}
            </label>
            <label className="md:col-span-2 flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">
                Consultation hours
              </span>
              <input
                type="text"
                value={consultationHours}
                onChange={(e) => {
                  setConsultationHours(e.target.value);
                  setSaved(false);
                }}
                placeholder="Mon–Sat, 09:30 AM – 01:30 PM"
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">
                Current password (only to change password)
              </span>
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                autoComplete="current-password"
                className={`w-full rounded border bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary ${
                  errors.currentPassword ? 'border-light-error' : 'border-light-outline-variant'
                }`}
              />
              {errors.currentPassword && (
                <span className="font-body text-body-sm text-light-error">{errors.currentPassword}</span>
              )}
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">
                New password (optional)
              </span>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                autoComplete="new-password"
                placeholder="At least 6 characters"
                className={`w-full rounded border bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary ${
                  errors.newPassword ? 'border-light-error' : 'border-light-outline-variant'
                }`}
              />
              {errors.newPassword && (
                <span className="font-body text-body-sm text-light-error">{errors.newPassword}</span>
              )}
            </label>
          </div>
        </form>
      </div>
    </PortalLayout>
  );
}

import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PublicLayout } from '../components/layout/PublicLayout';
import { Alert } from '../components/ui/Alert';
import { Button } from '../components/ui/Button';
import { Icon } from '../components/ui/Icon';
import { useApp } from '../context/AppContext';
import type { UserRole } from '../types';
import { isValidEmail, isValidPhone } from '../utils/formatters';

export function LoginPage() {
  const { login, register } = useApp();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [role, setRole] = useState<UserRole>('patient');

  // Login fields
  const [email, setEmail] = useState('priya.patil@example.in');
  const [password, setPassword] = useState('password123');

  // Register fields
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [bloodGroup, setBloodGroup] = useState('B+');
  const [speciality, setSpeciality] = useState('General Physician');
  const [clinic, setClinic] = useState('');
  const [pastTreatmentHistory, setPastTreatmentHistory] = useState('');
  const [currentTreatment, setCurrentTreatment] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const handleRoleSelect = (nextRole: UserRole) => {
    setRole(nextRole);
    setErrorMsg('');
    setFieldErrors({});
    if (mode === 'login') {
      setEmail(
        nextRole === 'patient'
          ? 'priya.patil@example.in'
          : 'dr.kulkarni@sahyadriclinic.in'
      );
      setPassword('password123');
    }
  };

  const handleToggleMode = (nextMode: 'login' | 'register') => {
    setMode(nextMode);
    setErrorMsg('');
    setFieldErrors({});
    if (nextMode === 'login') {
      setEmail(
        role === 'patient' ? 'priya.patil@example.in' : 'dr.kulkarni@sahyadriclinic.in'
      );
      setPassword('password123');
    } else {
      setEmail('');
      setPassword('');
      setConfirmPassword('');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const nextErrors: Record<string, string> = {};

    if (!isValidEmail(email)) {
      nextErrors.email = 'Please enter a valid email address.';
    }

    if (mode === 'login') {
      if (!password.trim()) {
        nextErrors.password = 'Please enter your password.';
      }
    } else {
      if (fullName.trim().length < 2) {
        nextErrors.fullName = 'Please enter your full name.';
      }
      if (!isValidPhone(phone)) {
        nextErrors.phone = 'Enter a valid 10-digit mobile number.';
      }
      if (password.length < 6) {
        nextErrors.password = 'Password must be at least 6 characters.';
      }
      if (password !== confirmPassword) {
        nextErrors.confirmPassword = 'Passwords do not match.';
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    setLoading(true);
    try {
      if (mode === 'login') {
        const auth = await login({ role, email, password });
        navigate(auth.role === 'patient' ? '/patient/dashboard' : '/doctor/dashboard');
      } else {
        const auth = await register({
          role,
          fullName,
          email,
          password,
          phone,
          bloodGroup,
          speciality,
          clinic,
          pastTreatmentHistory: role === 'patient' ? pastTreatmentHistory : undefined,
          currentTreatment: role === 'patient' ? currentTreatment : undefined,
        });
        navigate(auth.role === 'patient' ? '/patient/dashboard' : '/doctor/dashboard');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to complete sign in.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <PublicLayout>
      <div className="flex-1 flex items-center justify-center px-4 sm:px-6 py-10 sm:py-12">
        <section className="w-full max-w-md md:max-w-4xl bg-light-surface-container-lowest border border-light-outline-variant rounded overflow-hidden grid grid-cols-1 md:grid-cols-2 text-left">
          <div
            className="hidden md:flex items-center justify-center overflow-hidden"
            style={{
              background: 'linear-gradient(to right, #CEE2E1 0%, #CEE2E1 86.18%, #FFFFFF 86.18%, #FFFFFF 100%)',
            }}
          >
            <div
              className="relative w-full aspect-[680/760] overflow-hidden"
              style={{
                maskImage: 'linear-gradient(to bottom, transparent 0%, black 10%, black 90%, transparent 100%)',
                WebkitMaskImage: 'linear-gradient(to bottom, transparent 0%, black 10%, black 90%, transparent 100%)',
              }}
            >
              <img
                src={`${import.meta.env.BASE_URL}images/login-medical.png`}
                alt="CareRecords stethoscope illustration"
                className="absolute max-w-none h-auto select-none pointer-events-none"
                style={{
                  width: '223.53%',
                  left: '-5.88%',
                  top: '-22.63%',
                }}
              />
            </div>
          </div>

          <div className="p-6 sm:p-8 text-left">
          <header className="mb-5">
            <h1 className="font-headline text-headline-lg text-light-on-surface">
              {mode === 'login' ? 'Sign in to CareRecords' : 'Create demo account'}
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant mt-1">
              One patient. One connected medical history.
            </p>
          </header>

          {/* Demo Auth Notice */}
          <div className="mb-5 px-3 py-2.5 rounded bg-light-surface-container-low border border-light-outline-variant text-left">
            <p className="font-label text-label-sm text-light-on-surface">
              Demo Mode (localStorage)
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
              {role === 'patient'
                ? 'Patient demo: priya.patil@example.in / password123'
                : 'Doctor demo: dr.kulkarni@sahyadriclinic.in / password123'}
            </p>
          </div>

          {/* Patient / Doctor Choice */}
          <div className="mb-5">
            <span className="block font-label text-label-md text-light-on-surface mb-2">
              Account type
            </span>
            <div
              className="grid grid-cols-2 gap-2 p-1 bg-light-surface-container-low border border-light-outline-variant rounded"
              role="tablist"
              aria-label="Account type"
            >
              <button
                type="button"
                role="tab"
                aria-selected={role === 'patient'}
                onClick={() => handleRoleSelect('patient')}
                className={`flex items-center justify-center gap-2 py-2 px-3 rounded font-label text-label-md transition-colors duration-state-change ease-state-change ${
                  role === 'patient'
                    ? 'bg-light-primary text-light-on-primary'
                    : 'bg-light-surface-container-low text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                <Icon name="person" size={18} />
                <span>Patient</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={role === 'doctor'}
                onClick={() => handleRoleSelect('doctor')}
                className={`flex items-center justify-center gap-2 py-2 px-3 rounded font-label text-label-md transition-colors duration-state-change ease-state-change ${
                  role === 'doctor'
                    ? 'bg-light-primary text-light-on-primary'
                    : 'bg-light-surface-container-low text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                <Icon name="stethoscope" size={18} />
                <span>Doctor</span>
              </button>
            </div>
          </div>

          {errorMsg && (
            <Alert variant="allergy" compact className="mb-4">
              <p className="font-body text-body-sm text-light-on-error-container">{errorMsg}</p>
            </Alert>
          )}

          <form className="flex flex-col gap-4" onSubmit={handleSubmit} noValidate>
            {mode === 'register' && (
              <>
                <label className="flex flex-col gap-1.5 text-left">
                  <span className="font-label text-label-md text-light-on-surface">
                    {role === 'doctor' ? 'Doctor full name' : 'Full name'}
                  </span>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder={role === 'doctor' ? 'Dr. Rohan Deshmukh' : 'Ananya Kulkarni'}
                    className={`w-full rounded border bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary ${
                      fieldErrors.fullName
                        ? 'border-light-error'
                        : 'border-light-outline-variant'
                    }`}
                  />
                  {fieldErrors.fullName && (
                    <span className="font-body text-body-sm text-light-error">
                      {fieldErrors.fullName}
                    </span>
                  )}
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1.5 text-left">
                    <span className="font-label text-label-md text-light-on-surface">
                      Phone number
                    </span>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98204 00000"
                      className={`w-full rounded border bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary ${
                        fieldErrors.phone
                          ? 'border-light-error'
                          : 'border-light-outline-variant'
                      }`}
                    />
                    {fieldErrors.phone && (
                      <span className="font-body text-body-sm text-light-error">
                        {fieldErrors.phone}
                      </span>
                    )}
                  </label>

                  {role === 'patient' ? (
                    <label className="flex flex-col gap-1.5 text-left">
                      <span className="font-label text-label-md text-light-on-surface">
                        Blood group
                      </span>
                      <select
                        value={bloodGroup}
                        onChange={(e) => setBloodGroup(e.target.value)}
                        className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest pl-3 pr-9 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                      >
                        {['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'].map((bg) => (
                          <option key={bg} value={bg}>
                            {bg}
                          </option>
                        ))}
                      </select>
                    </label>
                  ) : (
                    <label className="flex flex-col gap-1.5 text-left">
                      <span className="font-label text-label-md text-light-on-surface">
                        Speciality
                      </span>
                      <input
                        type="text"
                        value={speciality}
                        onChange={(e) => setSpeciality(e.target.value)}
                        placeholder="General Physician"
                        className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                      />
                    </label>
                  )}
                </div>

                {role === 'patient' && (
                  <>
                    <label className="flex flex-col gap-1.5 text-left">
                      <span className="font-label text-label-md text-light-on-surface">
                        Past treatment history
                      </span>
                      <textarea
                        rows={2}
                        value={pastTreatmentHistory}
                        onChange={(e) => setPastTreatmentHistory(e.target.value)}
                        placeholder="Optional: previous surgeries, therapies, or completed medications"
                        className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                      />
                    </label>

                    <label className="flex flex-col gap-1.5 text-left">
                      <span className="font-label text-label-md text-light-on-surface">
                        Current treatment
                      </span>
                      <textarea
                        rows={2}
                        value={currentTreatment}
                        onChange={(e) => setCurrentTreatment(e.target.value)}
                        placeholder="Optional: ongoing medications, therapies, or care plans"
                        className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                      />
                    </label>
                  </>
                )}

                {role === 'doctor' && (
                  <label className="flex flex-col gap-1.5 text-left">
                    <span className="font-label text-label-md text-light-on-surface">
                      Hospital / Clinic
                    </span>
                    <input
                      type="text"
                      value={clinic}
                      onChange={(e) => setClinic(e.target.value)}
                      placeholder="City Clinic, Pune"
                      className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                    />
                  </label>
                )}
              </>
            )}

            <label className="flex flex-col gap-1.5 text-left">
              <span className="font-label text-label-md text-light-on-surface">Email address</span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.in"
                autoComplete="email"
                className={`w-full rounded border bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary ${
                  fieldErrors.email ? 'border-light-error' : 'border-light-outline-variant'
                }`}
              />
              {fieldErrors.email && (
                <span className="font-body text-body-sm text-light-error">
                  {fieldErrors.email}
                </span>
              )}
            </label>

            <label className="flex flex-col gap-1.5 text-left">
              <span className="font-label text-label-md text-light-on-surface">Password</span>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                className={`w-full rounded border bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary ${
                  fieldErrors.password ? 'border-light-error' : 'border-light-outline-variant'
                }`}
              />
              {fieldErrors.password && (
                <span className="font-body text-body-sm text-light-error">
                  {fieldErrors.password}
                </span>
              )}
            </label>

            {mode === 'register' && (
              <label className="flex flex-col gap-1.5 text-left">
                <span className="font-label text-label-md text-light-on-surface">
                  Confirm password
                </span>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your password"
                  autoComplete="new-password"
                  className={`w-full rounded border bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary ${
                    fieldErrors.confirmPassword
                      ? 'border-light-error'
                      : 'border-light-outline-variant'
                  }`}
                />
                {fieldErrors.confirmPassword && (
                  <span className="font-body text-body-sm text-light-error">
                    {fieldErrors.confirmPassword}
                  </span>
                )}
              </label>
            )}

            <Button type="submit" size="lg" fullWidth loading={loading} className="mt-2">
              {mode === 'login' ? 'Sign In' : 'Register Demo Account'}
            </Button>
          </form>

          <div className="mt-6 pt-5 border-t border-light-outline-variant flex items-center justify-between gap-2">
            <span className="font-body text-body-md text-light-on-surface-variant">
              {mode === 'login' ? 'New to CareRecords?' : 'Already have an account?'}
            </span>
            <button
              type="button"
              onClick={() => handleToggleMode(mode === 'login' ? 'register' : 'login')}
              className="font-label text-label-md text-light-primary hover:underline"
            >
              {mode === 'login' ? 'Register new account' : 'Back to sign in'}
            </button>
          </div>
          </div>
        </section>
      </div>
    </PublicLayout>
  );
}

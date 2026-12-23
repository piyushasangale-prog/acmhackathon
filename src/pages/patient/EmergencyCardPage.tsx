import { useState } from 'react';
import { PortalLayout } from '../../components/layout/PortalLayout';
import { Alert } from '../../components/ui/Alert';
import { Button } from '../../components/ui/Button';
import { Icon } from '../../components/ui/Icon';
import { QrCodeSvg } from '../../components/ui/QrCodeSvg';
import { useApp } from '../../context/AppContext';

export function EmergencyCardPage() {
  const { state, session, pushToast } = useApp();
  const [copied, setCopied] = useState(false);

  const patient =
    state.patients.find((p) => p.id === session?.userId) || state.patients[0];

  const activeMed = state.treatments.find(
    (t) => t.patientId === patient.id && t.status === 'current' && t.category === 'medication'
  );

  const qrPayload = JSON.stringify({
    id: patient.id,
    name: patient.fullName,
    bloodGroup: patient.bloodGroup,
    allergies: patient.allergies,
    condition: patient.primaryCondition,
    emergencyContact: `${patient.emergencyContact.name} (${patient.emergencyContact.relation}) ${patient.emergencyContact.phone}`,
  });

  const handleCopySummary = async () => {
    const text = [
      `SwasthyaLink Emergency Medical Card`,
      `ID: ${patient.id}`,
      `Name: ${patient.fullName} (${patient.age} yrs, ${patient.gender})`,
      `Blood Group: ${patient.bloodGroup}`,
      `Allergies: ${patient.allergies.length > 0 ? patient.allergies.join(', ') : 'None reported'}`,
      `Condition: ${patient.primaryCondition}`,
      `Regular Medicine: ${activeMed?.title || 'None listed'}`,
      `Emergency Contact: ${patient.emergencyContact.name} (${patient.emergencyContact.relation}) — ${patient.emergencyContact.phone}`,
    ].join('\n');

    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      pushToast('Emergency card details copied', 'success');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      pushToast('Copy not supported in this browser context', 'info');
    }
  };

  return (
    <PortalLayout portal="patient">
      <div className="max-w-3xl flex flex-col gap-6">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-light-outline-variant pb-4 no-print">
          <div>
            <h1 className="font-headline text-headline-lg text-light-on-surface">
              Emergency Card
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant mt-0.5">
              ID-card layout for emergency responders and hospital intake desks.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Button variant="secondary" onClick={handleCopySummary}>
              <Icon name={copied ? 'check' : 'content_copy'} size={18} />
              <span>{copied ? 'Copied' : 'Copy Details'}</span>
            </Button>
            <Button onClick={() => window.print()}>
              <Icon name="print" size={18} />
              <span>Print Card</span>
            </Button>
          </div>
        </header>

        {/* ID Card Layout */}
        <article className="print-card bg-light-surface-container-lowest border border-light-outline-variant rounded overflow-hidden">
          {/* Card Top Header */}
          <div className="bg-light-primary text-light-on-primary px-5 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Icon name="medical_information" size={22} />
              <span className="font-headline text-title-lg">
                SwasthyaLink Emergency Medical Card
              </span>
            </div>
            <span className="font-mono text-mono-sm bg-light-surface-container-lowest text-light-on-surface px-2.5 py-1 rounded">
              ID: {patient.id}
            </span>
          </div>

          {/* Card Body */}
          <div className="p-5 sm:p-6 grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
            <div className="md:col-span-8 flex flex-col gap-4">
              <div className="flex items-center justify-between gap-3 border-b border-light-outline-variant pb-3">
                <div className="min-w-0">
                  <h2 className="font-headline text-headline-md text-light-on-surface">
                    {patient.fullName}
                  </h2>
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    Age {patient.age} • {patient.gender}
                  </p>
                </div>
                <div className="text-left bg-light-primary-container border border-light-outline-variant rounded px-3.5 py-1.5 shrink-0">
                  <span className="block font-label text-label-sm text-light-on-primary-container">
                    Blood Group
                  </span>
                  <span className="font-headline text-headline-md text-light-primary">
                    {patient.bloodGroup}
                  </span>
                </div>
              </div>

              {/* Allergy Warning */}
              {patient.allergies.length > 0 ? (
                <Alert variant="allergy">
                  <span className="font-label text-label-lg text-light-on-error-container">
                    Allergy: {patient.allergies.join(', ')}
                  </span>
                </Alert>
              ) : (
                <Alert variant="info" compact>
                  <span className="font-label text-label-md">
                    Allergy: None reported
                  </span>
                </Alert>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-3.5 rounded bg-light-surface-container-low border border-light-outline-variant">
                  <span className="block font-label text-label-sm text-light-on-surface-variant">
                    Medical Condition
                  </span>
                  <span className="font-label text-label-md text-light-on-surface">
                    {patient.primaryCondition}
                  </span>
                </div>
                <div className="p-3.5 rounded bg-light-surface-container-low border border-light-outline-variant">
                  <span className="block font-label text-label-sm text-light-on-surface-variant">
                    Regular Medicine
                  </span>
                  <span className="font-label text-label-md text-light-on-surface">
                    {activeMed ? activeMed.title : 'None recorded'}
                  </span>
                </div>
              </div>

              <div className="pt-3 border-t border-light-outline-variant flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <span className="block font-label text-label-sm text-light-on-surface-variant">
                    Emergency Contact
                  </span>
                  <p className="font-label text-label-md text-light-on-surface tabular-nums break-words">
                    {patient.emergencyContact.name} ({patient.emergencyContact.relation}) —{' '}
                    {patient.emergencyContact.phone}
                  </p>
                </div>
                <a
                  href={`tel:${patient.emergencyContact.phone.replace(/\s+/g, '')}`}
                  aria-label="Call emergency contact"
                  className="p-2 rounded border border-light-outline-variant text-light-primary hover:bg-light-primary-container transition-colors shrink-0 no-print"
                >
                  <Icon name="call" size={20} />
                </a>
              </div>
            </div>

            {/* QR Code Block */}
            <div className="md:col-span-4 flex flex-col items-start gap-2.5 p-4 rounded bg-light-primary-container border border-light-outline-variant">
              <div className="w-40 h-40 max-w-full bg-light-surface-container-lowest border border-light-outline-variant rounded flex items-center justify-center p-2">
                <QrCodeSvg
                  value={qrPayload}
                  label={`Emergency QR Code for ${patient.id}`}
                />
              </div>
              <div className="flex items-center gap-1.5 text-light-on-primary-container">
                <Icon name="qr_code_scanner" size={16} className="text-light-primary" />
                <span className="font-label text-label-sm">
                  Scan at clinic or casualty desk
                </span>
              </div>
              <span className="font-body text-body-sm text-light-on-surface-variant">
                Encodes ID, blood group, allergy &amp; emergency contact.
              </span>
            </div>
          </div>
        </article>
      </div>
    </PortalLayout>
  );
}

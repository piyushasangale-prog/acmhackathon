import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { PortalLayout } from '../../components/layout/PortalLayout';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { useApp } from '../../context/AppContext';
import { formatDate, isValidPatientId } from '../../utils/formatters';

export function AccessRequestsPage() {
  const { state, session, sendAccessRequest } = useApp();
  const doctor =
    state.doctors.find((d) => d.id === session?.userId) || state.doctors[0];

  const [patientIdInput, setPatientIdInput] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const doctorRequests = state.accessRequests
    .filter((r) => r.doctorId === doctor.id)
    .sort((a, b) => b.requestedOn.localeCompare(a.requestedOn));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    const trimmed = patientIdInput.trim().toUpperCase();
    if (!trimmed) {
      setErrorMsg('Please enter a Patient ID (e.g. SL-IN-64208).');
      return;
    }
    if (!isValidPatientId(trimmed)) {
      setErrorMsg('Invalid format. Use SwasthyaLink Patient ID format SL-IN-XXXXX.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await sendAccessRequest(doctor.id, trimmed);
      setSuccessMsg(
        `Access request sent to ${created.patientName} (${created.patientId}). Switch to the Patient demo account to approve or decline.`
      );
      setPatientIdInput('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to send access request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PortalLayout portal="doctor">
      <div className="max-w-5xl flex flex-col gap-6">
        <header className="border-b border-light-outline-variant pb-4">
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Access Requests
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant mt-0.5">
            Request access to a patient&apos;s medical history using their Patient ID.
          </p>
        </header>

        {/* Request by Patient ID */}
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-5 flex flex-col gap-3">
          <h2 className="font-title text-title-md text-light-on-surface">
            Request by Patient ID
          </h2>
          <form
            className="flex flex-wrap items-center gap-3"
            onSubmit={handleSubmit}
            noValidate
          >
            <input
              type="text"
              value={patientIdInput}
              onChange={(e) => setPatientIdInput(e.target.value)}
              placeholder="Enter Patient ID (e.g. SL-IN-64208)"
              aria-label="Patient ID"
              className={`flex-1 min-w-[220px] rounded border bg-light-surface-container-lowest px-3 py-2 font-mono text-mono-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary ${
                errorMsg ? 'border-light-error' : 'border-light-outline-variant'
              }`}
            />
            <Button type="submit" loading={submitting}>
              Send Request
            </Button>
          </form>

          {errorMsg && (
            <Alert variant="allergy" compact>
              <span className="font-body text-body-sm">{errorMsg}</span>
            </Alert>
          )}
          {successMsg && (
            <Alert variant="success" compact>
              <span className="font-body text-body-sm">{successMsg}</span>
            </Alert>
          )}
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Sample unlinked Patient IDs to try:{' '}
            <button
              type="button"
              onClick={() => setPatientIdInput('SL-IN-64208')}
              className="font-mono text-mono-sm text-light-primary hover:underline"
            >
              SL-IN-64208
            </button>{' '}
            (Rohan Joshi),{' '}
            <button
              type="button"
              onClick={() => setPatientIdInput('SL-IN-72310')}
              className="font-mono text-mono-sm text-light-primary hover:underline"
            >
              SL-IN-72310
            </button>{' '}
            (Kavita Bhosale)
          </p>
        </section>

        {/* Pending and Approved List */}
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[640px]">
              <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                <tr>
                  <th
                    scope="col"
                    className="px-5 py-3 font-label text-label-md text-light-on-surface-variant"
                  >
                    Patient
                  </th>
                  <th
                    scope="col"
                    className="px-5 py-3 font-label text-label-md text-light-on-surface-variant"
                  >
                    Patient ID
                  </th>
                  <th
                    scope="col"
                    className="px-5 py-3 font-label text-label-md text-light-on-surface-variant"
                  >
                    Requested On
                  </th>
                  <th
                    scope="col"
                    className="px-5 py-3 font-label text-label-md text-light-on-surface-variant"
                  >
                    Status
                  </th>
                  <th
                    scope="col"
                    className="px-5 py-3 font-label text-label-md text-light-on-surface-variant"
                  >
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {doctorRequests.map((req) => (
                  <tr
                    key={req.id}
                    className="hover:bg-light-surface-container-low transition-colors duration-state-change ease-state-change"
                  >
                    <td className="px-5 py-3.5 font-label text-label-md text-light-on-surface">
                      {req.patientName}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-mono-sm text-light-on-surface-variant whitespace-nowrap">
                      {req.patientId}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-mono-sm text-light-on-surface-variant tabular-nums whitespace-nowrap">
                      {formatDate(req.requestedOn)}
                    </td>
                    <td className="px-5 py-3.5">
                      {req.status === 'approved' ? (
                        <Badge variant="status">Approved</Badge>
                      ) : req.status === 'declined' ? (
                        <Badge variant="neutral">Declined</Badge>
                      ) : (
                        <Badge variant="neutral">Pending</Badge>
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      {req.status === 'approved' ? (
                        <Link
                          to={`/doctor/patients/${req.patientId}`}
                          className="font-label text-label-md text-light-primary hover:underline"
                        >
                          View History
                        </Link>
                      ) : req.status === 'declined' ? (
                        <span className="font-body text-body-sm text-light-on-surface-variant">
                          Declined by patient
                        </span>
                      ) : (
                        <span className="font-body text-body-sm text-light-on-surface-variant">
                          Awaiting patient
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </PortalLayout>
  );
}

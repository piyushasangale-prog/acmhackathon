import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { PortalLayout } from '../../components/layout/PortalLayout';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { Icon } from '../../components/ui/Icon';
import { Modal } from '../../components/ui/Modal';
import { useApp } from '../../context/AppContext';
import { apiService } from '../../services/api';
import { formatDate, getTodayISO } from '../../utils/formatters';

const TIME_SLOTS = [
  '09:30 AM',
  '10:00 AM',
  '10:30 AM',
  '11:00 AM',
  '11:15 AM',
  '11:30 AM',
  '12:00 PM',
  '02:00 PM',
  '03:00 PM',
  '04:00 PM',
  '05:00 PM',
  '06:00 PM',
];

export function MyDoctorsPage() {
  const { state, session, bookAppointment } = useApp();
  const patient =
    state.patients.find((p) => p.id === session?.userId) || state.patients[0];

  const [query, setQuery] = useState('');
  const [speciality, setSpeciality] = useState('all');

  // Booking modal state
  const [bookingOpen, setBookingOpen] = useState(false);
  const [bookDoctorId, setBookDoctorId] = useState('');
  const [bookDate, setBookDate] = useState(getTodayISO());
  const [bookTime, setBookTime] = useState('10:00 AM');
  const [bookReason, setBookReason] = useState('');
  const [bookedSlots, setBookedSlots] = useState<string[]>([]);
  const [bookError, setBookError] = useState('');
  const [booking, setBooking] = useState(false);

  const openBooking = (doctorId: string) => {
    setBookDoctorId(doctorId);
    setBookDate(getTodayISO());
    setBookTime('10:00 AM');
    setBookReason('');
    setBookError('');
    setBookingOpen(true);
  };

  useEffect(() => {
    if (!bookingOpen || !bookDoctorId || !bookDate) return;
    let active = true;
    apiService
      .getBookedSlots(bookDoctorId, bookDate)
      .then((slots) => {
        if (active) setBookedSlots(slots);
      })
      .catch(() => {
        if (active) setBookedSlots([]);
      });
    return () => {
      active = false;
    };
  }, [bookingOpen, bookDoctorId, bookDate]);

  const handleBookSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBookError('');
    if (!bookDoctorId) {
      setBookError('Please select a doctor.');
      return;
    }
    if (!bookDate || bookDate < getTodayISO()) {
      setBookError('Cannot book an appointment in the past.');
      return;
    }
    if (!bookTime) {
      setBookError('Please select a time slot.');
      return;
    }
    if (bookedSlots.includes(bookTime)) {
      setBookError('That time slot is already booked. Choose another time.');
      return;
    }
    if (!bookReason.trim()) {
      setBookError('Please enter the reason for your visit.');
      return;
    }

    setBooking(true);
    try {
      await bookAppointment({
        doctorId: bookDoctorId,
        date: bookDate,
        time: bookTime,
        reason: bookReason.trim(),
      });
      setBookingOpen(false);
    } catch (err) {
      setBookError(err instanceof Error ? err.message : 'Unable to book appointment.');
      // Refresh slots in case of conflict
      apiService
        .getBookedSlots(bookDoctorId, bookDate)
        .then(setBookedSlots)
        .catch(() => undefined);
    } finally {
      setBooking(false);
    }
  };

  const specialities = useMemo(
    () => Array.from(new Set(state.doctors.map((d) => d.speciality))),
    [state.doctors]
  );

  const doctors = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.doctors.filter((d) => {
      const matchesSpec = speciality === 'all' || d.speciality === speciality;
      if (!matchesSpec) return false;
      if (!q) return true;
      return `${d.name} ${d.speciality} ${d.clinic} ${d.registrationId}`
        .toLowerCase()
        .includes(q);
    });
  }, [state.doctors, query, speciality]);

  return (
    <PortalLayout portal="patient">
      <div className="max-w-5xl flex flex-col gap-6">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-light-outline-variant pb-4">
          <div>
            <h1 className="font-headline text-headline-lg text-light-on-surface">
              My Doctors
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant mt-0.5">
              Doctors connected to your SwasthyaLink record and their current access status.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {state.doctors.length > 0 && (
              <Button variant="secondary" onClick={() => openBooking(state.doctors[0].id)}>
                <Icon name="event" size={18} />
                <span>Book Appointment</span>
              </Button>
            )}
            <Link
              to="/patient/share-access"
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-light-primary text-light-on-primary border border-light-primary hover:bg-light-on-primary-container transition-colors duration-state-change font-label text-label-lg"
            >
              <Icon name="share" size={18} />
              <span>Manage Access</span>
            </Link>
          </div>
        </header>

        {/* Search & Filter */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Icon
              name="search"
              size={18}
              className="text-light-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search doctors, clinics, or registration ID..."
              className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest pl-9 pr-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
            />
          </div>
          <select
            value={speciality}
            onChange={(e) => setSpeciality(e.target.value)}
            aria-label="Filter by speciality"
            className="rounded border border-light-outline-variant bg-light-surface-container-lowest pl-3 pr-9 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
          >
            <option value="all">All Specialities</option>
            {specialities.map((spec) => (
              <option key={spec} value={spec}>
                {spec}
              </option>
            ))}
          </select>
        </div>

        {doctors.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-stretch">
            {doctors.map((doc) => {
              const grant = state.accessGrants.find(
                (g) => g.patientId === patient.id && g.doctorId === doc.id && g.status === 'allowed'
              );
              const pendingReq = state.accessRequests.find(
                (r) => r.patientId === patient.id && r.doctorId === doc.id && r.status === 'pending'
              );
              const lastConsult = state.consultations
                .filter((c) => c.patientId === patient.id && c.doctorId === doc.id)
                .sort((a, b) => b.date.localeCompare(a.date))[0];

              return (
                <article
                  key={doc.id}
                  className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-5 flex flex-col justify-between gap-4"
                >
                  <div className="flex flex-col gap-3">
                    <div className="flex items-start justify-between gap-3 border-b border-light-outline-variant pb-3">
                      <div className="min-w-0">
                        <h2 className="font-title text-title-md text-light-on-surface">
                          {doc.name}
                        </h2>
                        <p className="font-body text-body-sm text-light-on-surface-variant">
                          {doc.speciality} • {doc.qualification}
                        </p>
                      </div>
                      {grant ? (
                        <Badge variant="status">Allowed</Badge>
                      ) : pendingReq ? (
                        <Badge variant="neutral">Request Pending</Badge>
                      ) : (
                        <Badge variant="neutral">No Access</Badge>
                      )}
                    </div>

                    <div className="flex flex-col gap-1.5 font-body text-body-sm text-light-on-surface-variant">
                      <p className="flex items-start gap-2">
                        <Icon name="local_hospital" size={16} className="text-light-primary mt-0.5" />
                        <span>{doc.clinic}</span>
                      </p>
                      <p className="flex items-start gap-2">
                        <Icon name="badge" size={16} className="text-light-primary mt-0.5" />
                        <span className="font-mono text-mono-sm">{doc.registrationId}</span>
                      </p>
                      {doc.consultationHours && (
                        <p className="flex items-start gap-2">
                          <Icon name="schedule" size={16} className="text-light-primary mt-0.5" />
                          <span>{doc.consultationHours}</span>
                        </p>
                      )}
                      {lastConsult && (
                        <p className="flex items-start gap-2">
                          <Icon name="event" size={16} className="text-light-primary mt-0.5" />
                          <span>Last visit: {formatDate(lastConsult.date)}</span>
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-light-outline-variant flex flex-wrap items-center gap-2.5">
                    <Button size="sm" onClick={() => openBooking(doc.id)}>
                      Book Appointment
                    </Button>
                    <Link
                      to={`/patient/share-access?doctor=${doc.id}`}
                      className="inline-flex items-center justify-center px-3 py-1.5 rounded bg-light-surface-container-lowest text-light-primary border border-light-outline-variant hover:bg-light-primary-container hover:border-light-primary font-label text-label-md transition-colors duration-state-change"
                    >
                      {grant ? 'Update Permissions' : 'Grant Access'}
                    </Link>
                    <Link
                      to="/patient/access-history"
                      className="font-label text-label-md text-light-on-surface-variant hover:text-light-primary hover:underline px-2 py-1"
                    >
                      View audit log
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <EmptyState
            title="No doctors match your search"
            description="Try a different speciality or clear the search input."
            actionLabel="Clear filters"
            onAction={() => {
              setQuery('');
              setSpeciality('all');
            }}
          />
        )}
      </div>

      {/* Book Appointment Modal */}
      <Modal
        open={bookingOpen}
        onClose={() => setBookingOpen(false)}
        title="Book Appointment"
        subtitle="Select a doctor, date, and available time slot."
        maxWidth="md"
        footer={
          <>
            <Button
              variant="destructive"
              onClick={() => setBookingOpen(false)}
              disabled={booking}
            >
              Cancel
            </Button>
            <Button type="submit" form="book-appointment-form" loading={booking}>
              Confirm Booking
            </Button>
          </>
        }
      >
        <form id="book-appointment-form" onSubmit={handleBookSubmit} className="flex flex-col gap-4" noValidate>
          {bookError && (
            <Alert variant="allergy" compact>
              <span className="font-body text-body-sm">{bookError}</span>
            </Alert>
          )}
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface">Doctor</span>
            <select
              value={bookDoctorId}
              onChange={(e) => {
                setBookDoctorId(e.target.value);
                setBookError('');
              }}
              className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest pl-3 pr-9 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
            >
              {state.doctors.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} — {d.speciality}
                </option>
              ))}
            </select>
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">Date</span>
              <input
                type="date"
                min={getTodayISO()}
                value={bookDate}
                onChange={(e) => {
                  setBookDate(e.target.value);
                  setBookError('');
                }}
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface tabular-nums focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">Time slot</span>
              <select
                value={bookTime}
                onChange={(e) => {
                  setBookTime(e.target.value);
                  setBookError('');
                }}
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest pl-3 pr-9 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              >
                {TIME_SLOTS.map((slot) => {
                  const taken = bookedSlots.includes(slot);
                  return (
                    <option key={slot} value={slot} disabled={taken}>
                      {taken ? `${slot} (Booked)` : slot}
                    </option>
                  );
                })}
              </select>
            </label>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface">Reason for visit</span>
            <input
              type="text"
              value={bookReason}
              onChange={(e) => {
                setBookReason(e.target.value);
                setBookError('');
              }}
              placeholder="e.g. Routine check-up, follow-up review"
              className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
            />
          </label>
        </form>
      </Modal>
    </PortalLayout>
  );
}

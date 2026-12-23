import { Link } from 'react-router-dom';
import { PublicLayout } from '../components/layout/PublicLayout';
import { Alert } from '../components/ui/Alert';
import { Icon } from '../components/ui/Icon';
import { useApp } from '../context/AppContext';
import { formatDate } from '../utils/formatters';

export function HomePage() {
  const { state } = useApp();
  const samplePatient = state.patients[0];
  const latestConsult = state.consultations
    .filter((c) => c.patientId === samplePatient.id)
    .sort((a, b) => b.date.localeCompare(a.date))[0];

  const scrollToHowItWorks = () => {
    const el = document.getElementById('how-it-works');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <PublicLayout showFooter>
      {/* Hero Section */}
      <section
        id="home"
        className="bg-light-surface-container-lowest border-b border-light-outline-variant scroll-mt-16"
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-8 py-10 sm:py-14 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          <div className="lg:col-span-7 flex flex-col items-start gap-5 text-left">
            <h1 className="font-headline text-display-lg text-light-on-surface text-balance">
              One patient. One connected medical history.
            </h1>
            <p className="font-body text-body-lg text-light-on-surface-variant max-w-prose">
              SwasthyaLink keeps prescriptions, lab reports, allergies, and clinic visits in one
              place for patients and doctors across India.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to="/login"
                className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-light-primary text-light-on-primary border border-light-primary hover:bg-light-on-primary-container transition-colors duration-state-change ease-state-change font-label text-label-lg"
              >
                Patient &amp; Doctor Login
              </Link>
              <button
                type="button"
                onClick={scrollToHowItWorks}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-light-surface-container-lowest text-light-primary border border-light-outline-variant hover:bg-light-primary-container hover:border-light-primary transition-colors duration-state-change ease-state-change font-label text-label-lg"
              >
                How It Works
              </button>
            </div>
          </div>

          {/* Sample Record Preview Card */}
          <div className="lg:col-span-5">
            <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-5 flex flex-col gap-4 text-left">
              <div className="flex items-start justify-between gap-3 border-b border-light-outline-variant pb-3">
                <div className="min-w-0">
                  <p className="font-title text-title-md text-light-on-surface">
                    {samplePatient.fullName}
                  </p>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    {samplePatient.age} yrs, {samplePatient.gender} • Blood Group{' '}
                    {samplePatient.bloodGroup}
                  </p>
                </div>
                <span className="font-mono text-mono-sm text-light-on-surface-variant bg-light-surface-container-lowest border border-light-outline-variant px-2 py-1 rounded shrink-0">
                  {samplePatient.id}
                </span>
              </div>

              {samplePatient.allergies.length > 0 && (
                <Alert variant="allergy" compact>
                  <span className="font-label text-label-md text-light-on-error-container">
                    Allergy: {samplePatient.allergies.join(', ')}
                  </span>
                </Alert>
              )}

              <div className="grid grid-cols-1 gap-2">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="font-label text-label-md text-light-on-surface-variant shrink-0">
                    Condition
                  </span>
                  <span className="font-body text-body-md text-light-on-surface text-right">
                    {samplePatient.primaryCondition}
                  </span>
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="font-label text-label-md text-light-on-surface-variant shrink-0">
                    Medication
                  </span>
                  <span className="font-body text-body-md text-light-on-surface text-right">
                    Metformin 500 mg (BD after food)
                  </span>
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="font-label text-label-md text-light-on-surface-variant shrink-0">
                    Last visit
                  </span>
                  <span className="font-body text-body-md text-light-on-surface text-right">
                    {latestConsult
                      ? `${latestConsult.doctorName} • ${formatDate(latestConsult.date)}`
                      : `Dr. Amit Kulkarni • ${formatDate(samplePatient.lastVisitDate)}`}
                  </span>
                </div>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* 3 Steps: How It Works */}
      <section
        id="how-it-works"
        className="w-full max-w-6xl mx-auto px-4 sm:px-8 py-10 sm:py-12 scroll-mt-16"
      >
        <div className="mb-6 text-left">
          <h2 className="font-headline text-headline-lg text-light-on-surface">How it works</h2>
          <p className="font-body text-body-md text-light-on-surface-variant mt-1">
            Three steps from paper files to a connected clinic record.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
          <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-5 flex flex-col gap-3 text-left">
            <div className="flex items-center gap-2.5 text-light-primary">
              <Icon name="upload_file" size={22} />
              <span className="font-label text-label-md text-light-primary">Step 1</span>
            </div>
            <h3 className="font-title text-title-md text-light-on-surface">Upload records</h3>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Patients add prescriptions, lab reports, discharge summaries, and allergy details to
              their timeline.
            </p>
          </article>

          <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-5 flex flex-col gap-3 text-left">
            <div className="flex items-center gap-2.5 text-light-primary">
              <Icon name="verified_user" size={22} />
              <span className="font-label text-label-md text-light-primary">Step 2</span>
            </div>
            <h3 className="font-title text-title-md text-light-on-surface">Give access</h3>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Select a doctor and choose which records they can view. Permissions can be removed at
              any time.
            </p>
          </article>

          <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-5 flex flex-col gap-3 text-left">
            <div className="flex items-center gap-2.5 text-light-primary">
              <Icon name="clinical_notes" size={22} />
              <span className="font-label text-label-md text-light-primary">Step 3</span>
            </div>
            <h3 className="font-title text-title-md text-light-on-surface">
              Doctor views history
            </h3>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Doctors see allergy warnings, active medicines, and past visits before writing a new
              consultation.
            </p>
          </article>
        </div>
      </section>

      {/* For Patients & For Doctors */}
      <section className="w-full max-w-6xl mx-auto px-4 sm:px-8 pb-14 grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
        <article
          id="for-patients"
          className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-6 flex flex-col gap-3 text-left scroll-mt-20"
        >
          <div className="flex items-center gap-2 text-light-primary">
            <Icon name="person" size={20} />
            <h2 className="font-headline text-headline-md text-light-on-surface">For patients</h2>
          </div>
          <ul className="flex flex-col gap-2 font-body text-body-md text-light-on-surface-variant">
            <li className="flex items-start gap-2">
              <Icon name="check" size={18} className="text-light-primary mt-0.5" />
              <span>Keep every prescription and lab report organised by visit date.</span>
            </li>
            <li className="flex items-start gap-2">
              <Icon name="check" size={18} className="text-light-primary mt-0.5" />
              <span>
                Carry a printable Emergency Card with blood group, allergies, and QR code.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <Icon name="check" size={18} className="text-light-primary mt-0.5" />
              <span>Track every doctor who viewed your records in Access History.</span>
            </li>
          </ul>
        </article>

        <article
          id="for-doctors"
          className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-6 flex flex-col gap-3 text-left scroll-mt-20"
        >
          <div className="flex items-center gap-2 text-light-primary">
            <Icon name="stethoscope" size={20} />
            <h2 className="font-headline text-headline-md text-light-on-surface">For doctors</h2>
          </div>
          <ul className="flex flex-col gap-2 font-body text-body-md text-light-on-surface-variant">
            <li className="flex items-start gap-2">
              <Icon name="check" size={18} className="text-light-primary mt-0.5" />
              <span>See allergy warnings immediately at the top of every patient record.</span>
            </li>
            <li className="flex items-start gap-2">
              <Icon name="check" size={18} className="text-light-primary mt-0.5" />
              <span>Request patient records by Patient ID and manage today&apos;s follow-ups.</span>
            </li>
            <li className="flex items-start gap-2">
              <Icon name="check" size={18} className="text-light-primary mt-0.5" />
              <span>Record diagnosis, dosage instructions, duration, and next follow-up date.</span>
            </li>
          </ul>
        </article>
      </section>
    </PublicLayout>
  );
}

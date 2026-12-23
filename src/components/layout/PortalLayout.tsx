import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { Icon } from '../ui/Icon';

export interface NavItem {
  label: string;
  to: string;
  icon: string;
  matchPrefix?: string;
}

const PATIENT_NAV: NavItem[] = [
  { label: 'Dashboard', to: '/patient/dashboard', icon: 'dashboard' },
  { label: 'Records & Timeline', to: '/patient/records', icon: 'folder_open' },
  { label: 'Symptom Tracker', to: '/patient/symptoms', icon: 'vital_signs' },
  { label: 'My Doctors', to: '/patient/doctors', icon: 'stethoscope' },
  { label: 'Share Access', to: '/patient/share-access', icon: 'share' },
  { label: 'Emergency Card', to: '/patient/emergency-card', icon: 'badge' },
  { label: 'Access History', to: '/patient/access-history', icon: 'history' },
  { label: 'Profile', to: '/patient/profile', icon: 'person' },
];

const DOCTOR_NAV: NavItem[] = [
  { label: 'Dashboard', to: '/doctor/dashboard', icon: 'dashboard' },
  { label: 'My Patients', to: '/doctor/patients', icon: 'groups', matchPrefix: '/doctor/patients' },
  { label: 'Access Requests', to: '/doctor/access-requests', icon: 'person_add' },
  { label: 'Profile', to: '/doctor/profile', icon: 'person' },
];

interface PortalLayoutProps {
  portal: 'patient' | 'doctor';
  children: React.ReactNode;
}

export function PortalLayout({ portal, children }: PortalLayoutProps) {
  const { state, session, logout } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [drawerOpen]);

  const navItems = portal === 'patient' ? PATIENT_NAV : DOCTOR_NAV;

  const activePatient =
    state.patients.find((p) => p.id === session?.userId) || state.patients[0];
  const activeDoctor =
    state.doctors.find((d) => d.id === session?.userId) || state.doctors[0];

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const renderSidebarContent = (showClose = false) => (
    <div className="flex flex-col justify-between h-full p-4">
      <div className="flex flex-col gap-6">
        <div className="flex items-center justify-between gap-2 px-2 py-1">
          <Link to="/" className="flex items-center gap-2.5 min-w-0">
            <Icon name="medical_information" size={24} className="text-light-primary" />
            <div className="text-left min-w-0">
              <p className="font-headline text-title-md text-light-on-surface leading-tight">
                SwasthyaLink
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant leading-tight">
                {portal === 'patient' ? 'Patient Portal' : 'Doctor Portal'}
              </p>
            </div>
          </Link>
          {showClose && (
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label="Close sidebar menu"
              className="p-1.5 rounded text-light-on-surface-variant hover:bg-light-surface-container-low lg:hidden"
            >
              <Icon name="close" size={20} />
            </button>
          )}
        </div>

        <nav
          className="flex flex-col gap-1"
          aria-label={portal === 'patient' ? 'Patient navigation' : 'Doctor navigation'}
        >
          {navItems.map((item) => {
            const customActive = item.matchPrefix
              ? location.pathname.startsWith(item.matchPrefix)
              : undefined;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={!item.matchPrefix}
                className={({ isActive }) => {
                  const active = customActive ?? isActive;
                  return `flex items-center gap-3 px-3 py-2 rounded font-label text-label-lg transition-colors duration-state-change ease-state-change ${
                    active
                      ? 'bg-light-primary-container text-light-on-primary-container'
                      : 'text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface'
                  }`;
                }}
              >
                <Icon name={item.icon} size={20} />
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="pt-4 border-t border-light-outline-variant flex flex-col gap-3">
        <div className="px-2 text-left">
          {portal === 'patient' ? (
            <>
              <p className="font-label text-label-md text-light-on-surface truncate">
                {activePatient.fullName}
              </p>
              <p className="font-mono text-mono-sm text-light-on-surface-variant truncate">
                ID: {activePatient.id}
              </p>
            </>
          ) : (
            <>
              <p className="font-label text-label-md text-light-on-surface truncate">
                {activeDoctor.name}
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant truncate">
                {activeDoctor.speciality}
              </p>
            </>
          )}
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="flex items-center gap-3 px-3 py-2 rounded text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface font-label text-label-lg transition-colors duration-state-change ease-state-change w-full text-left"
        >
          <Icon name="logout" size={20} />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-light-surface text-light-on-surface">
      {/* Mobile / Tablet Header */}
      <header className="lg:hidden sticky top-0 z-30 h-14 bg-light-surface-container-lowest border-b border-light-outline-variant px-4 flex items-center justify-between gap-3 no-print">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open navigation menu"
            aria-expanded={drawerOpen}
            className="p-1.5 rounded border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low"
          >
            <Icon name="menu" size={20} />
          </button>
          <Link to="/" className="flex items-center gap-2 min-w-0">
            <Icon name="medical_information" size={22} className="text-light-primary" />
            <span className="font-headline text-title-md text-light-on-surface truncate">
              SwasthyaLink
            </span>
          </Link>
        </div>
        <span className="font-label text-label-sm px-2.5 py-1 rounded bg-light-primary-container text-light-on-primary-container shrink-0">
          {portal === 'patient' ? 'Patient' : 'Doctor'}
        </span>
      </header>

      {/* Mobile Drawer Overlay */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-40 lg:hidden flex no-print"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation sidebar"
        >
          <div
            className="fixed inset-0 bg-[#181C1C]/40"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[82vw] h-full bg-light-surface-container-lowest border-r border-light-outline-variant overflow-y-auto">
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block w-60 shrink-0 bg-light-surface-container-lowest border-r border-light-outline-variant no-print">
        <div className="sticky top-0 h-screen overflow-y-auto">
          {renderSidebarContent(false)}
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 text-left">{children}</main>
    </div>
  );
}

import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { Icon } from '../ui/Icon';

interface PublicLayoutProps {
  children: React.ReactNode;
  showFooter?: boolean;
}

export function PublicLayout({ children, showFooter = false }: PublicLayoutProps) {
  const { pathname, hash } = useLocation();
  const { session } = useApp();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isHome = pathname === '/';
  const isLogin = pathname === '/login';

  const navItems = [
    { label: 'Home', to: '/#home', active: isHome && (!hash || hash === '#home') },
    { label: 'How It Works', to: '/#how-it-works', active: isHome && hash === '#how-it-works' },
    { label: 'For Patients', to: '/#for-patients', active: isHome && hash === '#for-patients' },
    { label: 'For Doctors', to: '/#for-doctors', active: isHome && hash === '#for-doctors' },
  ];

  const handleAnchorClick = (to: string) => {
    setMobileMenuOpen(false);
    if (isHome && to.startsWith('/#')) {
      const id = to.slice(2);
      const el = document.getElementById(id);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  };

  const portalPath =
    session?.role === 'doctor' ? '/doctor/dashboard' : '/patient/dashboard';

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
      <header className="sticky top-0 z-30 bg-light-surface-container-lowest border-b border-light-outline-variant">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
          <Link
            to="/"
            onClick={() => handleAnchorClick('/#home')}
            className="flex items-center gap-2.5 text-light-on-surface shrink-0"
          >
            <Icon name="medical_information" size={24} className="text-light-primary" />
            <span className="font-headline text-title-lg text-light-on-surface">
              SwasthyaLink
            </span>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-6" aria-label="Primary navigation">
            {navItems.map((item) => (
              <Link
                key={item.label}
                to={item.to}
                onClick={() => handleAnchorClick(item.to)}
                className={`font-label text-label-lg py-5 border-b-2 transition-colors duration-state-change ease-state-change whitespace-nowrap ${
                  item.active
                    ? 'text-light-primary border-light-primary'
                    : 'text-light-on-surface-variant border-transparent hover:text-light-on-surface'
                }`}
              >
                {item.label}
              </Link>
            ))}

            {session ? (
              <Link
                to={portalPath}
                className="inline-flex items-center justify-center px-4 py-2 rounded bg-light-primary text-light-on-primary border border-light-primary hover:bg-light-on-primary-container transition-colors duration-state-change ease-state-change font-label text-label-lg whitespace-nowrap"
              >
                Open Portal
              </Link>
            ) : (
              <Link
                to="/login"
                className={`inline-flex items-center justify-center px-4 py-2 rounded bg-light-primary text-light-on-primary border border-light-primary hover:bg-light-on-primary-container transition-colors duration-state-change ease-state-change font-label text-label-lg whitespace-nowrap ${
                  isLogin ? 'bg-light-on-primary-container border-light-on-primary-container' : ''
                }`}
              >
                Login
              </Link>
            )}
          </nav>

          {/* Mobile Controls */}
          <div className="flex md:hidden items-center gap-2">
            <Link
              to={session ? portalPath : '/login'}
              className="inline-flex items-center justify-center px-3 py-1.5 rounded bg-light-primary text-light-on-primary border border-light-primary font-label text-label-md"
            >
              {session ? 'Portal' : 'Login'}
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="p-2 rounded border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low"
            >
              <Icon name={mobileMenuOpen ? 'close' : 'menu'} size={20} />
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Menu */}
        {mobileMenuOpen && (
          <nav
            className="md:hidden border-t border-light-outline-variant bg-light-surface-container-lowest px-4 py-3 flex flex-col gap-1"
            aria-label="Mobile navigation"
          >
            {navItems.map((item) => (
              <Link
                key={item.label}
                to={item.to}
                onClick={() => handleAnchorClick(item.to)}
                className={`px-3 py-2 rounded font-label text-label-lg ${
                  item.active
                    ? 'bg-light-primary-container text-light-on-primary-container'
                    : 'text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface'
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        )}
      </header>

      <main className="flex-1 flex flex-col">{children}</main>

      {showFooter && (
        <footer className="bg-light-surface-container-lowest border-t border-light-outline-variant">
          <div className="max-w-6xl mx-auto px-4 sm:px-8 py-5 flex flex-wrap items-center justify-between gap-4 text-left">
            <span className="font-body text-body-sm text-light-on-surface-variant">
              SwasthyaLink — Connected Medical Records Platform
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              One patient. One connected medical history.
            </span>
          </div>
        </footer>
      )}
    </div>
  );
}

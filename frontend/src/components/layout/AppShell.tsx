import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import type { NavKey } from '../../constants/status';
import { useProfileSummary } from '../../context/ProfileContext';

export interface NavItem {
  key: NavKey;
  label: string;
  to: string;
  iconClass: string;
}

export const NAV_ITEMS: readonly NavItem[] = [
  { key: 'dashboard', label: 'Dashboard', to: '/', iconClass: 'fa-solid fa-table-cells-large' },
  { key: 'cari', label: 'Cari Lowongan', to: '/cari', iconClass: 'fa-solid fa-magnifying-glass' },
  {
    key: 'screenshot',
    label: 'Tambah dari Screenshot',
    to: '/screenshot',
    iconClass: 'fa-solid fa-image',
  },
  { key: 'tracker', label: 'Tracker', to: '/tracker', iconClass: 'fa-solid fa-columns' },
  { key: 'profil', label: 'Profil', to: '/profil', iconClass: 'fa-solid fa-user' },
  { key: 'pengaturan', label: 'Pengaturan', to: '/pengaturan', iconClass: 'fa-solid fa-gear' },
] as const;

export interface AppShellProps {
  children: ReactNode;
  activeNavOverride?: NavKey;
  userInitials?: string;
  userName?: string;
  userHeadline?: string;
}

function resolveActiveNav(pathname: string, override?: NavKey): NavKey {
  if (override) return override;
  if (pathname === '/') return 'dashboard';
  if (pathname.startsWith('/cari')) return 'cari';
  if (pathname.startsWith('/screenshot')) return 'screenshot';
  if (pathname.startsWith('/tracker')) return 'tracker';
  if (pathname.startsWith('/profil')) return 'profil';
  if (pathname.startsWith('/pengaturan')) return 'pengaturan';
  return 'cari';
}

export function AppShell({
  children,
  activeNavOverride,
  userInitials,
  userName,
  userHeadline,
}: AppShellProps) {
  const profileSummary = useProfileSummary();
  const resolvedInitials = userInitials ?? profileSummary.initials;
  const resolvedName = userName ?? profileSummary.fullName;
  const resolvedHeadline = userHeadline ?? profileSummary.headline;
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const closeDrawerButtonRef = useRef<HTMLButtonElement>(null);
  const activeNav = resolveActiveNav(location.pathname, activeNavOverride);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileMenuOpen) return;

    const previousActive =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeDrawerButtonRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
      previousActive?.focus();
    };
  }, [mobileMenuOpen]);

  function renderNavContent(onNavigate?: () => void) {
    return (
      <nav aria-label="Menu utama" className="flex-1 p-3 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const isActive = activeNav === item.key;
          return (
            <Link
              key={item.key}
              to={item.to}
              onClick={onNavigate}
              aria-current={isActive ? 'page' : undefined}
              className={`h-10 px-3 rounded-lg flex items-center gap-3 text-sm transition-colors focus:outline-none focus:ring-2 focus:ring-brand-line ${
                isActive
                  ? 'bg-brand-soft text-brand font-medium'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <i
                className={`${item.iconClass} w-4 text-center text-sm shrink-0`}
                aria-hidden="true"
              />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>
    );
  }

  const footerContent = (
    <div className="p-4 border-t border-slate-200 flex items-center gap-3">
      <div
        className="w-9 h-9 rounded-full bg-brand-soft text-brand text-xs font-semibold flex items-center justify-center shrink-0"
        aria-hidden="true"
      >
        {resolvedInitials}
      </div>
      <div className="min-w-0">
        <p className="text-sm font-medium text-slate-900 truncate">{resolvedName}</p>
        <p className="text-xs text-slate-500 truncate">{resolvedHeadline}</p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 lg:flex">
      <aside
        data-testid="desktop-sidebar"
        className="hidden lg:flex lg:flex-col w-60 sticky top-0 h-screen bg-white border-r border-slate-200 shrink-0"
      >
        <div className="h-16 px-4 border-b border-slate-200 flex items-center gap-3 shrink-0">
          <div className="w-8 h-8 rounded-lg bg-brand text-white flex items-center justify-center shrink-0">
            <i className="fa-solid fa-briefcase text-sm" aria-hidden="true" />
          </div>
          <span className="text-base font-semibold text-slate-900">JobTrack</span>
        </div>
        {renderNavContent()}
        {footerContent}
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="lg:hidden sticky top-0 z-30 h-14 bg-white border-b border-slate-200 px-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-brand text-white flex items-center justify-center shrink-0">
              <i className="fa-solid fa-briefcase text-xs" aria-hidden="true" />
            </div>
            <span className="text-sm font-semibold text-slate-900">JobTrack</span>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Buka menu navigasi"
            className="w-9 h-9 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 inline-flex items-center justify-center focus:outline-none focus:ring-2 focus:ring-brand-line"
          >
            <i className="fa-solid fa-bars text-sm" aria-hidden="true" />
          </button>
        </header>

        {mobileMenuOpen ? (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div
              data-testid="mobile-drawer-backdrop"
              className="fixed inset-0 bg-slate-900/30"
              onClick={() => setMobileMenuOpen(false)}
              aria-hidden="true"
            />
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Menu navigasi"
              className="relative z-10 w-64 max-w-[85vw] bg-white border-r border-slate-200 shadow-sm flex flex-col h-full"
            >
              <div className="h-14 px-4 border-b border-slate-200 flex items-center justify-between shrink-0">
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-brand text-white flex items-center justify-center shrink-0">
                    <i className="fa-solid fa-briefcase text-xs" aria-hidden="true" />
                  </div>
                  <span className="text-sm font-semibold text-slate-900">JobTrack</span>
                </div>
                <button
                  ref={closeDrawerButtonRef}
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Tutup menu navigasi"
                  className="w-9 h-9 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 inline-flex items-center justify-center focus:outline-none focus:ring-2 focus:ring-brand-line"
                >
                  <i className="fa-solid fa-xmark text-base" aria-hidden="true" />
                </button>
              </div>
              {renderNavContent(() => setMobileMenuOpen(false))}
              {footerContent}
            </div>
          </div>
        ) : null}

        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8">
          <div className="max-w-[1200px] mx-auto">{children}</div>
        </main>
      </div>
    </div>
  );
}

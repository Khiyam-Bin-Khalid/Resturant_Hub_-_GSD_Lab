import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  ChevronDown,
  Clock,
  Cloud,
  CreditCard,
  Image,
  LayoutGrid,
  LogOut,
  Menu as MenuIcon,
  Monitor,
  Moon,
  Server,
  Store,
  Sun,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { Logo } from './ui';
import ErrorBoundary from './ErrorBoundary';
import NotificationBell from './NotificationBell';
import { homeFor, isAdmin, useAuth } from '../lib/auth';
import { useApi } from '../lib/useApi';
import { useTheme } from '../lib/theme';

const ADMIN_NAV = [
  { to: '/', label: 'Overview', icon: LayoutGrid, end: true },
  { to: '/restaurants', label: 'Restaurants', icon: Store },
  { to: '/menus', label: 'Menus', icon: Image },
  { to: '/subscriptions', label: 'Subscriptions', icon: CreditCard },
  { to: '/displays', label: 'Displays', icon: Monitor },
];
const SYSTEM = [
  { to: '/cloud', label: 'Cloud resources', icon: Cloud, hint: 'VM, database, storage' },
  { to: '/monitoring', label: 'Monitoring', icon: Activity, hint: 'CPU, memory, health' },
  { to: '/activity', label: 'Activity log', icon: Clock, hint: 'Every change, recorded' },
];

const MANAGER_NAV = [
  { to: '/manager', label: 'Overview', icon: LayoutGrid, end: true },
  { to: '/manager/menu', label: 'Menu & prices', icon: UtensilsCrossed },
  { to: '/manager/display', label: 'Profile & display', icon: Monitor },
  { to: '/manager/subscription', label: 'Subscription', icon: CreditCard },
];

/** Restaurant detail and upload pages belong to the "Menus" section. */
function isActive(item, pathname) {
  if (item.end) return pathname === item.to;
  if (item.to === '/menus') return pathname.startsWith('/menus') || /^\/restaurants\/REST/i.test(pathname);
  if (item.to === '/restaurants') return pathname === '/restaurants' || pathname === '/restaurants/new';
  return pathname.startsWith(item.to);
}

function useClickOutside(ref, onOutside) {
  useEffect(() => {
    const h = (e) => !ref.current?.contains(e.target) && onOutside();
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [ref, onOutside]);
}

const pillClass = (active) =>
  [
    'flex h-9 items-center gap-2 rounded-full px-3.5 text-[14px] font-medium transition-colors whitespace-nowrap',
    active ? 'bg-brand-500 text-on-brand shadow-[0_8px_20px_-12px_var(--glow)]' : 'text-muted hover:bg-ink-700 hover:text-cream',
  ].join(' ');

function SystemMenu({ pathname }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const close = useCallback(() => setOpen(false), []);
  useClickOutside(ref, close);
  const active = SYSTEM.some((s) => isActive(s, pathname));
  return (
    <div className="relative" ref={ref}>
      <button className={pillClass(active)} aria-expanded={open} aria-haspopup="menu" onClick={() => setOpen((o) => !o)}>
        <Server className="size-4" strokeWidth={1.8} />
        System
        <ChevronDown className={`size-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div
          role="menu"
          className="animate-rise absolute left-1/2 top-12 z-50 w-[280px] -translate-x-1/2 rounded-2xl border border-line bg-ink-800 p-2 shadow-2xl shadow-shade"
        >
          {SYSTEM.map(({ to, label, icon: Icon, hint }) => (
            <Link
              key={to}
              to={to}
              role="menuitem"
              onClick={close}
              className={`flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors ${
                isActive({ to }, pathname) ? 'bg-brand-900 text-brand-300' : 'text-cream hover:bg-ink-700'
              }`}
            >
              <span className="grid size-9 place-items-center rounded-lg bg-ink-700 text-brand-400">
                <Icon className="size-4" />
              </span>
              <span>
                <span className="block text-[14px] font-medium">{label}</span>
                <span className="block text-[12px] text-faint">{hint}</span>
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

function AccountMenu({ user, onSignOut }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const close = useCallback(() => setOpen(false), []);
  useClickOutside(ref, close);
  const initials = (user?.name || 'Admin')
    .split(' ')
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label="Account menu"
        aria-expanded={open}
        className="flex items-center gap-2 rounded-full p-1 pr-2 ring-1 ring-line transition-colors hover:ring-line-strong"
      >
        <span className="grid size-8 place-items-center rounded-full bg-brand-500 font-display text-[13px] font-bold text-on-brand">
          {initials}
        </span>
        <ChevronDown className="size-3.5 text-muted" />
      </button>
      {open && (
        <div className="animate-rise absolute right-0 top-12 z-50 w-[260px] rounded-2xl border border-line bg-ink-800 p-2 shadow-2xl shadow-shade">
          <div className="px-3 py-3">
            <p className="text-[14px] font-medium text-cream">{user?.name}</p>
            <p className="mt-0.5 truncate text-[12px] text-faint">{user?.email}</p>
            <p className="mt-1 text-[12px] text-muted">{isAdmin(user) ? 'Super admin' : `Restaurant manager · ${user?.restaurantId}`}</p>
          </div>
          <div className="my-1 h-px bg-line" />
          <button
            onClick={onSignOut}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] text-cream transition-colors hover:bg-ink-700"
          >
            <LogOut className="size-4 text-muted" /> Sign out
          </button>
        </div>
      )}
    </div>
  );
}

/** Sun / moon switch: flips the whole UI between the light and dark palettes. */
function ThemeToggle() {
  const { theme, toggle } = useTheme();
  const light = theme === 'light';
  const label = light ? 'Switch to dark theme' : 'Switch to light theme';
  return (
    <button
      type="button"
      role="switch"
      aria-checked={light}
      aria-label={label}
      title={label}
      onClick={toggle}
      className="relative flex h-9 w-[68px] shrink-0 items-center rounded-full bg-ink-800 p-1 ring-1 ring-line transition-colors hover:ring-line-strong"
    >
      <span
        className={`absolute top-1 grid size-7 place-items-center rounded-full bg-brand-500 text-on-brand shadow-[0_6px_14px_-8px_var(--glow)] transition-transform duration-300 ease-out motion-reduce:transition-none ${
          light ? 'translate-x-[32px]' : 'translate-x-0'
        }`}
      >
        {light ? <Sun className="size-4" strokeWidth={2} /> : <Moon className="size-4" strokeWidth={2} />}
      </span>
      <span className="flex w-full items-center justify-between px-1.5 text-faint">
        <Moon className={`size-3.5 transition-opacity ${light ? 'opacity-100' : 'opacity-0'}`} />
        <Sun className={`size-3.5 transition-opacity ${light ? 'opacity-0' : 'opacity-100'}`} />
      </span>
    </button>
  );
}

function HealthPill() {
  const { data, error } = useApi('/health', { interval: 30000 });
  const ok = data?.status === 'ok';
  const known = data || error;
  return (
    <span
      className="hidden items-center gap-2 rounded-full bg-ink-800 px-3 py-1.5 text-[12px] font-medium text-muted ring-1 ring-line md:flex"
      title={known ? (ok ? 'API and database online' : 'Service problem detected') : 'Checking services'}
    >
      <span className={`size-2 rounded-full ${known ? (ok ? 'bg-ok' : 'bg-bad') : 'bg-faint'}`} />
      {known ? (ok ? 'All systems live' : 'Degraded') : 'Checking'}
    </span>
  );
}

/** The workspace frame for both roles: the super admin's sections or the manager's. */
export default function AdminLayout() {
  const { user, logout } = useAuth();
  const admin = isAdmin(user);
  const primary = admin ? ADMIN_NAV : MANAGER_NAV;
  const system = admin ? SYSTEM : [];
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const signOut = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="flex min-h-full flex-col">
      <header className="sticky top-0 z-40 border-b border-line/70 bg-ink-950/85 backdrop-blur-xl">
        <div className="flex h-[68px] w-full items-center gap-6 px-5 lg:px-8 2xl:px-12">
          <Link to={homeFor(user)} aria-label="Restaurant HUB home" className="mr-4 shrink-0 xl:mr-12">
            <Logo size={34} />
          </Link>

          <nav aria-label="Primary" className="hidden flex-1 items-center justify-center gap-1 xl:flex">
            {primary.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.end} className={() => pillClass(isActive(item, pathname))}>
                <item.icon className="size-4" strokeWidth={1.8} />
                {item.label}
              </NavLink>
            ))}
            {admin && <SystemMenu pathname={pathname} />}
          </nav>

          <div className="ml-auto flex items-center gap-3 xl:ml-12">
            {admin && <HealthPill />}
            <NotificationBell />
            <ThemeToggle />
            <AccountMenu user={user} onSignOut={signOut} />
            <button
              className="grid size-10 place-items-center rounded-xl text-cream ring-1 ring-line xl:hidden"
              onClick={() => setMobileOpen((o) => !o)}
              aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileOpen}
            >
              {mobileOpen ? <X className="size-5" /> : <MenuIcon className="size-5" />}
            </button>
          </div>
        </div>
        {/* thin orange-to-gold rule, like the "MENU" bar on the boards */}
        <div className="h-[2px] bg-gradient-to-r from-brand-500 via-brand-300/50 to-transparent" />

        {mobileOpen && (
          <nav aria-label="Mobile" className="animate-rise border-b border-line bg-ink-900 px-5 py-4 xl:hidden">
            <div className="mx-auto grid max-w-[1280px] gap-1 sm:grid-cols-2">
              {[...primary, ...system].map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setMobileOpen(false)}
                  className={() =>
                    `flex h-11 items-center gap-3 rounded-xl px-3 text-[15px] ${
                      isActive(item, pathname) ? 'bg-brand-500 font-medium text-on-brand' : 'text-muted hover:bg-ink-700 hover:text-cream'
                    }`
                  }
                >
                  <item.icon className="size-[18px]" strokeWidth={1.8} />
                  {item.label}
                </NavLink>
              ))}
            </div>
          </nav>
        )}
      </header>

      <main className="flex-1 px-5 py-10 lg:px-8">
        <div className="mx-auto max-w-[1280px]">
          <ErrorBoundary resetKey={pathname}>
            <Outlet />
          </ErrorBoundary>
        </div>
      </main>

      <footer className="border-t border-line/60">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-2 px-5 py-5 text-[12px] text-faint lg:px-8">
          <span>
            <span className="font-display font-semibold uppercase tracking-[0.08em] text-muted">Restaurant HUB</span> · Multi-restaurant menu
            management
          </span>
          <span>Cloud Computing / Semester project</span>
        </div>
      </footer>
    </div>
  );
}

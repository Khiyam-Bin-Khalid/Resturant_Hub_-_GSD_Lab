import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, Loader2, TriangleAlert, X } from 'lucide-react';
import { SUB_LABEL } from '../lib/format';

/* ---------- Brand ---------- */
/** Serving cloche on a black tile: the Restaurant HUB mark. */
export function LogoMark({ size = 48 }) {
  return (
    <span
      className="inline-grid shrink-0 place-items-center rounded-[10px] bg-ink-950 ring-1 ring-brand-500/60"
      style={{ width: size, height: size }}
    >
      <svg viewBox="0 0 48 48" width={size * 0.7} height={size * 0.7} aria-hidden="true">
        <g fill="none" stroke="var(--color-brand-500)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
          <path d="M9 32a15 15 0 0 1 30 0Z" fill="var(--color-brand-500)" fillOpacity="0.18" />
          <path d="M6 36h36" />
          <path d="M24 13v4" />
          <circle cx="24" cy="11.5" r="1.6" fill="var(--color-brand-500)" />
        </g>
        <path d="M15.5 27a9 9 0 0 1 5-5.5" fill="none" stroke="var(--color-brand-300)" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
    </span>
  );
}

export function Logo({ size = 36, className = '' }) {
  return (
    <span className={`flex items-center gap-3 ${className}`}>
      <LogoMark size={size} />
      <span className="flex items-center gap-1.5 font-display text-[21px] font-bold uppercase leading-none tracking-[0.02em]">
        <span className="text-cream">Restaurant</span>
        <span className="rounded-[4px] bg-brand-500 px-1.5 py-[3px] text-on-brand">Hub</span>
      </span>
    </span>
  );
}

/* ---------- Buttons ---------- */
const VARIANTS = {
  primary:
    'bg-brand-500 text-on-brand shadow-[0_10px_28px_-14px_var(--glow)] hover:bg-brand-400 hover:-translate-y-px active:translate-y-0 active:bg-brand-600',
  secondary: 'bg-ink-700/80 text-cream hover:bg-ink-600 ring-1 ring-inset ring-line hover:ring-line-strong',
  danger: 'bg-bad-bg text-bad hover:bg-bad-hover ring-1 ring-inset ring-bad-ring',
  ghost: 'text-brand-300 hover:text-brand-200',
  soft: 'bg-brand-500/10 text-brand-300 ring-1 ring-inset ring-brand-500/40 hover:bg-brand-500 hover:text-on-brand hover:ring-brand-500',
};

function buttonClass(variant, className, full) {
  return [
    'group inline-flex h-11 items-center justify-between gap-6 rounded-xl px-4 text-[15px] font-semibold transition-all duration-150',
    'disabled:cursor-not-allowed disabled:opacity-50',
    full ? 'w-full' : '',
    VARIANTS[variant],
    className,
  ].join(' ');
}

export function Button({ variant = 'primary', arrow = true, loading, full, className = '', children, ...props }) {
  return (
    <button className={buttonClass(variant, className, full)} disabled={loading || props.disabled} {...props}>
      <span>{children}</span>
      {loading ? (
        <Loader2 className="size-[18px] animate-spin" />
      ) : arrow ? (
        <ArrowRight className="size-[18px] transition-transform group-hover:translate-x-0.5" />
      ) : null}
    </button>
  );
}

export function LinkButton({ to, href, variant = 'primary', arrow = true, full, className = '', children, ...props }) {
  const cls = buttonClass(variant, className, full);
  const inner = (
    <>
      <span>{children}</span>
      {arrow && <ArrowRight className="size-[18px] transition-transform group-hover:translate-x-0.5" />}
    </>
  );
  if (href)
    return (
      <a href={href} className={cls} {...props}>
        {inner}
      </a>
    );
  return (
    <Link to={to} className={cls} {...props}>
      {inner}
    </Link>
  );
}

export function TextLink({ to, children, className = '' }) {
  return (
    <Link to={to} className={`inline-flex items-center gap-1 text-[14px] text-cream hover:text-brand-300 ${className}`}>
      {children} <ArrowRight className="size-3.5" />
    </Link>
  );
}

/* ---------- Layout pieces ---------- */
/**
 * Page title in the menu-board style: an optional light orange kicker above a
 * bold condensed title (like "FRIED / SPECIALS" on the boards).
 */
export function PageHeader({ crumbs, kicker, title, subtitle, action }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-6">
      <div className="min-w-0">
        {crumbs && <p className="eyebrow mb-3 text-faint">{crumbs}</p>}
        {kicker && <p className="font-script text-[28px] leading-none text-flame sm:text-[32px]">{kicker}</p>}
        <h1 className={`${kicker ? 'mt-1.5' : ''} text-[34px] leading-[1.05] tracking-[0.05em] text-cream sm:text-[42px]`}>{title}</h1>
        {subtitle && <div className="mt-3 text-[15px] text-muted">{subtitle}</div>}
      </div>
      {action}
    </div>
  );
}

/** Two-tone board heading: a light line above a bold one, both red-orange ("FRIED / SPECIALS"). */
export function BoardHeading({ light, children, className = '', size = 'md' }) {
  const big = size === 'lg';
  return (
    <h2 className={`font-display uppercase leading-[1.02] text-flame ${className}`}>
      {light && <span className={`block font-light tracking-[0.02em] ${big ? 'text-[26px]' : 'text-[17px]'}`}>{light}</span>}
      <span className={`block font-bold tracking-[0.03em] ${big ? 'text-[30px]' : 'text-[21px]'}`}>{children}</span>
    </h2>
  );
}

export function Card({ className = '', children, ...props }) {
  return (
    <section className={`card ${className}`} {...props}>
      {children}
    </section>
  );
}

/** Section title in the board style: optional light kicker over a bold red-orange title. */
export function CardTitle({ children, kicker, aside, className = '' }) {
  return (
    <div className={`mb-6 flex items-end justify-between gap-4 ${className}`}>
      <BoardHeading light={kicker}>{children}</BoardHeading>
      {aside}
    </div>
  );
}

export function Stat({ label, value, hint, icon: Icon }) {
  return (
    <Card className="group flex items-center gap-5 px-5 py-5 transition-colors hover:border-brand-500/40">
      {Icon && (
        <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-brand-900 text-brand-400 ring-1 ring-inset ring-brand-500/20">
          <Icon className="size-[22px]" />
        </span>
      )}
      <div className="min-w-0">
        <p className="eyebrow truncate text-muted">{label}</p>
        <p className="mt-1.5 font-display text-[34px] font-semibold leading-none text-brand-300 tabular-nums">{value}</p>
        {hint && <p className="mt-2 truncate text-[12px] text-faint">{hint}</p>}
      </div>
    </Card>
  );
}

export function Detail({ label, children, upper = false }) {
  return (
    <div>
      <p className={upper ? 'eyebrow text-faint' : 'eyebrow text-faint'}>{label}</p>
      <div className="mt-1.5 text-[15px] text-cream break-words">{children}</div>
    </div>
  );
}

/** "Label ········ value", the menu item / price pattern. */
export function Leader({ label, children, className = '' }) {
  return (
    <div className={`leader text-[14px] ${className}`}>
      <span className="item-name">{label}</span>
      <span className="text-right">{children}</span>
    </div>
  );
}

/* ---------- Feedback ---------- */
const BANNER = {
  success: 'bg-ok-bg text-ok ring-ok-ring',
  warning: 'bg-warn-bg text-warn ring-warn-ring',
  danger: 'bg-bad-bg text-bad ring-bad-ring',
  info: 'bg-ink-700 text-cream ring-line',
};

export function Banner({ tone = 'info', title, children, onClose, className = '' }) {
  return (
    <div role={tone === 'danger' ? 'alert' : 'status'} className={`animate-rise flex items-start gap-3 rounded-xl px-5 py-4 ring-1 ring-inset ${BANNER[tone]} ${className}`}>
      {tone === 'success' && <Check className="mt-0.5 size-4 shrink-0" />}
      <div className="min-w-0 flex-1 text-[14px] leading-relaxed">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={title ? 'mt-1 text-[13px] opacity-90' : ''}>{children}</div>}
      </div>
      {onClose && (
        <button onClick={onClose} className="opacity-70 hover:opacity-100" aria-label="Dismiss">
          <X className="size-4" />
        </button>
      )}
    </div>
  );
}

export function StatusDot({ ok = true, label, className = '' }) {
  return (
    <span className={`inline-flex items-center gap-1.5 text-[13px] ${ok ? 'text-ok' : 'text-bad'} ${className}`}>
      <span className={`size-2 rounded-full ${ok ? 'bg-ok' : 'bg-bad'}`} />
      {label}
    </span>
  );
}

export function LabelBar({ children, className = '' }) {
  return <span className={`label-bar ${className}`}>{children}</span>;
}

const PILL = {
  ok: 'bg-ok-bg text-ok',
  gold: 'bg-brand-900 text-brand-300',
  neutral: 'bg-ink-700 text-muted',
  bad: 'bg-bad-bg text-bad',
};
export function Pill({ tone = 'neutral', children }) {
  return <span className={`inline-flex h-7 items-center rounded-full px-3 text-[12px] font-medium ${PILL[tone]}`}>{children}</span>;
}

const SUB_TONE = { active: 'ok', paused: 'gold', expired: 'bad' };
export function SubscriptionPill({ status }) {
  return <Pill tone={SUB_TONE[status]}>{SUB_LABEL[status] || status}</Pill>;
}

/** On / off switch with a label; `hint` explains what it does. */
export function Toggle({ checked, onChange, label, hint, disabled }) {
  return (
    <label className={`flex items-start justify-between gap-5 ${disabled ? 'opacity-50' : 'cursor-pointer'}`}>
      <span>
        <span className="block text-[14px] text-cream">{label}</span>
        {hint && <span className="mt-1 block text-[12px] text-faint">{hint}</span>}
      </span>
      <input type="checkbox" role="switch" className="peer sr-only" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span
        aria-hidden="true"
        className="relative mt-0.5 h-6 w-11 shrink-0 rounded-full bg-ink-600 ring-1 ring-inset ring-line-strong transition-colors after:absolute after:left-1 after:top-1 after:size-4 after:rounded-full after:bg-cream after:transition-transform peer-checked:bg-brand-500 peer-checked:ring-brand-500 peer-checked:after:translate-x-5 peer-checked:after:bg-on-brand peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand-400"
      />
    </label>
  );
}

export function Spinner({ label = 'Loading' }) {
  return (
    <div className="flex items-center gap-3 py-16 text-muted" role="status">
      <Loader2 className="size-5 animate-spin text-brand-400" /> {label}…
    </div>
  );
}

export function ErrorState({ error, onRetry }) {
  return (
    <Banner tone="danger" title="Something went wrong">
      {error?.message || 'Could not load this page.'}{' '}
      {onRetry && (
        <button className="underline underline-offset-2" onClick={onRetry}>
          Try again
        </button>
      )}
    </Banner>
  );
}

export function Field({ label, hint, children }) {
  return (
    <label className="block">
      <span className="mb-2.5 block text-[14px] text-cream">{label}</span>
      {children}
      {hint && <span className="mt-3 block text-[12px] text-faint">{hint}</span>}
    </label>
  );
}

/* ---------- Modal ---------- */
export function Modal({ open, onClose, children, width = 'max-w-[560px]' }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === 'Escape' && onClose?.();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="animate-fade-in fixed inset-0 z-50 grid place-items-center bg-scrim p-4 backdrop-blur-[2px]" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        className={`animate-rise max-h-[92vh] w-full overflow-y-auto ${width} rounded-3xl border border-line bg-ink-800 p-7 shadow-2xl shadow-shade`}
        onMouseDown={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}

/** "Are you sure?" for anything that removes data. onConfirm may be async; its error is shown here. */
export function ConfirmModal({ title, children, confirmLabel, onConfirm, onClose }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const confirm = async () => {
    setBusy(true);
    setError(null);
    try {
      await onConfirm();
      onClose();
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  };
  return (
    <Modal open onClose={onClose}>
      <h2 className="text-[24px] font-semibold text-cream">{title}</h2>
      <div className="mt-4 text-[15px] leading-relaxed text-muted">{children}</div>
      {error && <Banner tone="danger" className="mt-5">{error.message}</Banner>}
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-[1.4fr_1fr]">
        <Button variant="danger" loading={busy} onClick={confirm}>{confirmLabel}</Button>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
      </div>
    </Modal>
  );
}

export function ConfirmDeactivate({ restaurant, open, onCancel, onConfirm, loading }) {
  if (!restaurant) return null;
  return (
    <Modal open={open} onClose={onCancel}>
      <TriangleAlert className="size-6 text-muted" />
      <h2 className="mt-5 text-[24px] font-semibold text-cream">Deactivate {restaurant.name}?</h2>
      <p className="mt-4 text-[15px] leading-relaxed text-muted">
        This pauses {restaurant.displayPath}. Guests will see a temporary unavailability screen instead of the menu.
      </p>
      <Banner tone="warning" title="Your menu is safe" className="mt-5">
        Menus, images and history are kept. The expiry date does not change.
      </Banner>
      <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-[1.4fr_1fr]">
        <Button variant="danger" onClick={onConfirm} loading={loading}>
          Deactivate subscription
        </Button>
        <Button variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </Modal>
  );
}

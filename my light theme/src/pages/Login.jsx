import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Check } from 'lucide-react';
import { Banner, Button, Field, Logo, Modal } from '../components/ui';
import { useAuth } from '../lib/auth';

function RecoveryModal({ open, onClose, email }) {
  return (
    <Modal open={open} onClose={onClose}>
      <h2 className="text-[24px] font-semibold text-cream">Recover administrator access</h2>
      <p className="mt-4 text-[15px] text-muted">Use your administrator email to request access help.</p>
      <div className="mt-6">
        <Field label="Email address">
          <input className="input" defaultValue={email} type="email" />
        </Field>
      </div>
      <p className="mt-4 text-[12px] leading-relaxed text-faint">
        Administrator credentials are managed in the server environment configuration. Contact your system administrator
        to reset them; no email is sent from this screen.
      </p>
      <Button variant="secondary" full className="mt-6" onClick={onClose}>
        Back to sign in
      </Button>
    </Modal>
  );
}

export default function Login() {
  const { admin, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(false);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [recovery, setRecovery] = useState(false);

  if (admin) return <Navigate to={location.state?.from || '/'} replace />;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await login(email, password, remember);
      navigate(location.state?.from || '/', { replace: true });
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid min-h-full lg:grid-cols-2">
      {/* Brand side */}
      <div className="flex flex-col bg-ink-950 px-8 py-12 sm:px-14">
        <Logo size={48} />
        <p className="eyebrow mt-12 text-brand-400">One workspace. Every menu.</p>
        <h1 className="mt-10 text-[44px] font-semibold leading-[1.45] tracking-[-0.015em] text-cream sm:text-[54px] sm:leading-[1.4]">
          Fresh menus.
          <br />
          Every screen.
          <br />
          Instantly.
        </h1>
        <p className="mt-10 max-w-[380px] text-[17px] leading-relaxed text-muted">
          Manage restaurant menus in the cloud. Publish once. Keep every display in sync.
        </p>
        <div className="mt-8 max-w-[608px] overflow-hidden rounded-2xl ring-1 ring-line">
          <img src="/hero-burger.jpg" alt="Double cheeseburger with fries" className="aspect-[608/350] w-full object-cover" />
        </div>
        <p className="mt-auto pt-10 text-[12px] text-faint">Built for restaurants. Powered by the cloud.</p>
      </div>

      {/* Form side */}
      <div className="flex items-center bg-ink-850 px-8 py-12 sm:px-14 lg:px-[88px]">
        <form onSubmit={submit} className="w-full max-w-[544px]" noValidate>
          <p className="eyebrow text-brand-400">Administrator access</p>
          <h2 className="mt-8 text-[36px] font-semibold tracking-[-0.01em] text-cream">Welcome back.</h2>
          <p className="mt-3 text-[15px] text-muted">Sign in to manage your restaurant network.</p>

          {error && (
            <Banner tone="danger" title={error.status === 429 ? 'Too many attempts.' : 'Email or password is incorrect.'} className="mt-10">
              {error.status === 429 ? error.message : 'Check your credentials and try again.'}
            </Banner>
          )}

          <div className={`${error ? 'mt-8' : 'mt-16'} space-y-7`}>
            <Field label="Email address">
              <input
                className="input"
                type="email"
                autoComplete="username"
                placeholder="Administrator email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoFocus
              />
            </Field>
            <Field label="Password">
              <input
                className="input"
                type="password"
                autoComplete="current-password"
                placeholder="••••••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </Field>
          </div>

          <div className="mt-8 flex items-center justify-between text-[13px]">
            <label className="flex cursor-pointer items-center gap-2 text-muted">
              <span
                className={`grid size-3.5 place-items-center rounded-[3px] ring-1 ${remember ? 'bg-brand-500 ring-brand-500' : 'ring-muted'}`}
              >
                {remember && <Check className="size-3 text-on-brand" strokeWidth={3} />}
              </span>
              <input type="checkbox" className="sr-only" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
              Remember this device
            </label>
            <button type="button" className="text-brand-300 hover:text-brand-200" onClick={() => setRecovery(true)}>
              Forgot password?
            </button>
          </div>

          <Button type="submit" full className="mt-8" loading={busy} disabled={!email || !password}>
            Sign in to workspace
          </Button>

          <div className="mt-8 rounded-xl bg-ink-700 px-5 py-6 ring-1 ring-inset ring-line">
            <p className="text-[14px] font-semibold text-cream">Secure, centralized access</p>
            <p className="mt-2 text-[12px] leading-relaxed text-muted">
              Only authorized administrators can manage restaurants, subscriptions and published menus. Sessions use
              encrypted, http-only cookies.
            </p>
          </div>
        </form>
      </div>

      <RecoveryModal open={recovery} onClose={() => setRecovery(false)} email={email} />
    </div>
  );
}

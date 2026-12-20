import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarX2, CheckCircle2, Hourglass, PauseCircle } from 'lucide-react';
import {
  Banner,
  BoardHeading,
  Button,
  Card,
  CardTitle,
  ConfirmDeactivate,
  ErrorState,
  Field,
  PageHeader,
  Spinner,
  Stat,
  SubscriptionPill,
} from '../components/ui';
import { ActivateModal, paymentText } from '../components/subscriptions';
import { api } from '../lib/api';
import { useApi } from '../lib/useApi';
import { CURRENCY, dateUTC, durationLabel, money, relative, timeLeft } from '../lib/format';

function Requests({ rows, onApprove, onReject, busy }) {
  if (!rows.length) return null;
  return (
    <Card className="mt-6 border-brand-500/50 px-6 py-7">
      <CardTitle kicker="Waiting for you">Plan requests</CardTitle>
      <ul className="divide-y divide-line/60">
        {rows.map((row) => (
          <li key={row.request.id} className="flex flex-wrap items-center gap-x-6 gap-y-3 py-4 first:pt-0 last:pb-0">
            <div className="min-w-[200px] flex-1">
              <p className="item-name">{row.restaurant.name}</p>
              <p className="mt-1 text-[13px] text-muted">
                {row.restaurant.restaurantId} · requested {relative(row.request.requestedAt)} by {row.request.requestedBy}
              </p>
            </div>
            <div className="min-w-[150px]">
              <p className="text-[15px] font-medium text-brand-300">{row.request.requestedPlan}</p>
              <p className="mt-1 text-[13px] text-muted">
                {durationLabel(row.request.durationMonths)}
                {row.request.price != null && ` · ${money(row.request.price)}`}
              </p>
            </div>
            <div className="flex gap-3">
              <Button className="h-9 text-[14px]" onClick={() => onApprove(row)}>Approve</Button>
              <Button variant="secondary" arrow={false} className="h-9 text-[14px]" loading={busy === row.request.id} onClick={() => onReject(row)}>Reject</Button>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function PlanEditor({ plan, onSaved }) {
  const [name, setName] = useState(plan.name);
  const [price, setPrice] = useState(plan.price ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const dirty = name.trim() !== plan.name || String(price) !== String(plan.price ?? '');
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api.put(`/subscriptions/plans/${plan.durationMonths}`, { name, price: price === '' ? null : Number(price) });
      await onSaved();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={submit} className="rounded-xl bg-ink-700/60 p-5 ring-1 ring-inset ring-line">
      <p className="eyebrow mb-4 text-brand-300">{durationLabel(plan.durationMonths)}</p>
      <div className="space-y-4">
        <Field label="Plan name"><input className="input" value={name} maxLength={40} required onChange={(e) => setName(e.target.value)} /></Field>
        <Field label={`Price (${CURRENCY})`}>
          <input className="input" type="number" min="0" step="any" placeholder="Not set" value={price} onChange={(e) => setPrice(e.target.value)} />
        </Field>
      </div>
      {error && <p role="alert" className="mt-3 text-[13px] text-bad">{error.message}</p>}
      <Button type="submit" full arrow={false} variant={dirty ? 'primary' : 'secondary'} className="mt-5" loading={busy} disabled={!dirty}>
        {dirty ? 'Save plan' : 'Saved'}
      </Button>
    </form>
  );
}

export default function Subscriptions() {
  const { data, error, reload } = useApi('/subscriptions', { interval: 15000 });
  const { data: planData, reload: reloadPlans } = useApi('/subscriptions/plans');
  const [modal, setModal] = useState(null); // { row, approve }
  const [confirming, setConfirming] = useState(null);
  const [busy, setBusy] = useState(null);
  const [message, setMessage] = useState(null); // { tone, text }

  if (error && !data) return <ErrorState error={error} onRetry={reload} />;
  if (!data) return <Spinner />;

  const rows = data.subscriptions;
  const count = (status) => rows.filter((x) => x.restaurant.subscriptionStatus === status).length;
  const requests = rows.filter((x) => x.request);
  // Expired restaurants first: those are the ones to act on.
  const sorted = [...rows].sort((a, b) => (b.restaurant.subscriptionStatus === 'expired') - (a.restaurant.subscriptionStatus === 'expired'));

  const act = async (key, fn, text) => {
    setBusy(key);
    try {
      await fn();
      setMessage({ tone: 'success', text });
    } catch (err) {
      setMessage({ tone: 'danger', text: err.message });
    } finally {
      setConfirming(null);
      await reload();
      setBusy(null);
    }
  };
  const setStatus = (r, status) =>
    act(
      r.restaurantId,
      () => api.patch(`/restaurants/${r.restaurantId}/subscription`, { status }),
      status === 'active' ? `${r.name} is active again.` : `${r.name} is deactivated and its display is off. Its menus are kept.`,
    );

  return (
    <>
      <PageHeader kicker="Display access" title="Subscriptions" subtitle="Approve plans, renew and control display access. Payments are recorded by hand." />
      {message && <Banner tone={message.tone} className="mb-6" onClose={() => setMessage(null)}>{message.text}</Banner>}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat icon={CheckCircle2} label="Active" value={count('active')} hint="Displays enabled" />
        <Stat icon={Hourglass} label="Requests" value={requests.length} hint="Waiting for approval" />
        <Stat icon={CalendarX2} label="Expired" value={count('expired')} hint="Displays disabled, renew to restore" />
        <Stat icon={PauseCircle} label="Off" value={count('paused') + count('none')} hint={`${count('paused')} deactivated · ${count('none')} without a plan`} />
      </div>

      <Requests
        rows={requests}
        busy={busy}
        onApprove={(row) => setModal({ row, approve: true })}
        onReject={(row) => act(row.request.id, () => api.post(`/subscriptions/reject/${row.request.id}`), `The request from ${row.restaurant.name} was rejected.`)}
      />

      <Card className="mt-6 overflow-hidden">
        <div className="flex items-center justify-between border-b border-line px-6 py-5">
          <BoardHeading light="All">Subscriptions</BoardHeading>
          <span className="text-[13px] text-faint">{rows.length} restaurant{rows.length === 1 ? '' : 's'}</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1080px] text-left">
            <thead className="bg-ink-900/70">
              <tr className="eyebrow border-b border-line text-flame">
                {['Restaurant', 'Status', 'Plan', 'Start', 'Expiry', 'Display', 'Action'].map((h) => (
                  <th key={h} className={`px-5 py-3.5 font-medium ${h === 'Action' ? 'text-right' : ''}`}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {sorted.map((row) => {
                const { restaurant: r, subscription: s } = row;
                const status = r.subscriptionStatus;
                return (
                  <tr key={r.id} className="text-[14px] transition-colors hover:bg-ink-700/40">
                    <td className="px-5 py-4">
                      <Link to={`/restaurants/${r.restaurantId}`} className="item-name hover:text-brand-300">{r.name}</Link>
                      <p className="mt-1 font-mono text-[12px] text-faint">{r.restaurantId}</p>
                    </td>
                    <td className="px-5 py-4"><SubscriptionPill status={status} /></td>
                    <td className="px-5 py-4 text-cream">
                      {s ? s.planName : status === 'active' ? 'Open-ended' : '—'}
                      <p className="mt-1 text-[12px] text-faint">{s ? paymentText(s) : status === 'active' ? 'From before plans' : ''}</p>
                    </td>
                    <td className="px-5 py-4 text-muted">{s ? dateUTC(s.startDate) : '—'}</td>
                    <td className="px-5 py-4 text-muted">
                      {s ? dateUTC(s.endDate) : '—'}
                      {s && status !== 'expired' && <p className="mt-1 text-[12px] text-faint">{timeLeft(s.endDate)}</p>}
                    </td>
                    <td className="px-5 py-4">
                      <span className={status === 'active' ? 'text-ok' : 'text-bad'}>{status === 'active' ? 'Active' : 'Disabled'}</span>
                      <p className="mt-1 text-[12px] text-faint">{r.displayOnline ? 'Screen online' : 'No screen connected'}</p>
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex justify-end gap-2">
                        {status === 'active' && (
                          <Button variant="danger" arrow={false} className="h-9 text-[13px]" onClick={() => setConfirming(r)}>Deactivate</Button>
                        )}
                        {status === 'paused' && (
                          <Button variant="secondary" arrow={false} className="h-9 text-[13px]" loading={busy === r.restaurantId} onClick={() => setStatus(r, 'active')}>Reactivate</Button>
                        )}
                        <Button variant={status === 'expired' || status === 'none' ? 'primary' : 'soft'} arrow={false} className="h-9 text-[13px]" onClick={() => setModal({ row })}>
                          {s ? 'Renew' : 'Activate plan'}
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {!rows.length && <p className="px-6 py-8 text-[15px] text-muted">No restaurants yet.</p>}
      </Card>

      <Card className="mt-6 px-6 py-7">
        <CardTitle kicker="What managers can choose">Plans & prices</CardTitle>
        {planData ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {planData.plans.map((p) => (
              <PlanEditor key={`${p.durationMonths}:${p.name}:${p.price}`} plan={p} onSaved={reloadPlans} />
            ))}
          </div>
        ) : (
          <Spinner />
        )}
      </Card>

      {modal && (
        <ActivateModal
          {...modal}
          onClose={() => setModal(null)}
          onDone={(res) => {
            setModal(null);
            setMessage({ tone: 'success', text: `${res.restaurant.name} is active until ${dateUTC(res.subscription.endDate)}. Its display is on.` });
            reload();
          }}
        />
      )}
      <ConfirmDeactivate
        restaurant={confirming}
        open={!!confirming}
        loading={busy === confirming?.restaurantId}
        onCancel={() => setConfirming(null)}
        onConfirm={() => setStatus(confirming, 'paused')}
      />
    </>
  );
}

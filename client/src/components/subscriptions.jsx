import { useState } from 'react';
import { Banner, Button, Field, Modal, SubscriptionPill } from './ui';
import { api } from '../lib/api';
import { useApi } from '../lib/useApi';
import { CURRENCY, dateUTC, durationLabel, money } from '../lib/format';

const PAYMENT_LABEL = { pending: 'Payment pending', recorded: 'Payment recorded', waived: 'No payment needed' };
export const paymentText = (s) => [s.paymentAmount != null && money(s.paymentAmount), PAYMENT_LABEL[s.paymentStatus]].filter(Boolean).join(' · ');

export function PaymentFields({ value, onChange }) {
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <Field label={`Payment amount (${CURRENCY})`}>
        <input
          className="input"
          type="number"
          min="0"
          step="any"
          placeholder="Optional"
          value={value.paymentAmount}
          onChange={(e) => onChange({ ...value, paymentAmount: e.target.value })}
        />
      </Field>
      <Field label="Payment status">
        <select className="input" value={value.paymentStatus} onChange={(e) => onChange({ ...value, paymentStatus: e.target.value })}>
          {Object.entries(PAYMENT_LABEL).map(([v, l]) => (
            <option key={v} value={v}>{l}</option>
          ))}
        </select>
      </Field>
    </div>
  );
}

/** The four plans as a compact radio group. */
export function PlanPicker({ plans, value, onChange }) {
  return (
    <div role="radiogroup" aria-label="Subscription plan" className="grid grid-cols-2 gap-3">
      {plans.map((p) => {
        const on = p.durationMonths === value;
        return (
          <button
            key={p.durationMonths}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(p.durationMonths)}
            className={`rounded-xl px-4 py-3 text-left ring-1 ring-inset transition-colors ${on ? 'bg-brand-900 ring-brand-500' : 'bg-ink-700 ring-line hover:ring-line-strong'}`}
          >
            <span className="item-name block">{p.name}</span>
            <span className="mt-1 block text-[13px] text-muted">{durationLabel(p.durationMonths)}</span>
            <span className="mt-1 block text-[13px] text-brand-300">{p.price == null ? 'No price set' : money(p.price)}</span>
          </button>
        );
      })}
    </div>
  );
}

const asPayment = ({ paymentAmount, paymentStatus }) => ({
  paymentStatus,
  ...(paymentAmount === '' ? {} : { paymentAmount: Number(paymentAmount) }),
});

/**
 * Super admin: start or renew a subscription, or approve a manager's request.
 * `row` = { restaurant, subscription, request } as returned by /api/subscriptions.
 */
export function ActivateModal({ row, approve = false, onClose, onDone }) {
  const { restaurant, subscription, request } = row;
  const { data, error: loadError } = useApi('/subscriptions/plans');
  const [months, setMonths] = useState(approve ? request.durationMonths : request?.durationMonths || subscription?.durationMonths || 6);
  const [payment, setPayment] = useState({ paymentAmount: '', paymentStatus: 'pending' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const running = subscription && ['active', 'paused'].includes(subscription.status);
  const price = data?.plans.find((p) => p.durationMonths === months)?.price;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = approve
        ? await api.post(`/subscriptions/approve/${request.id}`, asPayment(payment))
        : await api.put(`/subscriptions/${subscription?.id || restaurant.restaurantId}/renew`, { durationMonths: months, ...asPayment(payment) });
      onDone(res);
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  };

  return (
    <Modal open onClose={onClose}>
      <form onSubmit={submit}>
        <h2 className="text-[24px] font-semibold text-cream">
          {approve ? 'Approve request' : subscription ? 'Renew subscription' : 'Activate a plan'}
        </h2>
        <p className="mt-3 text-[14px] text-muted">
          {restaurant.name} · {restaurant.restaurantId}
        </p>
        {(error || loadError) && <Banner tone="danger" className="mt-5">{(error || loadError).message}</Banner>}
        <div className="mt-6 space-y-6">
          {approve ? (
            <div className="rounded-xl bg-brand-900 px-4 py-3 ring-1 ring-inset ring-brand-500">
              <p className="item-name">{request.requestedPlan}</p>
              <p className="mt-1 text-[13px] text-muted">{durationLabel(request.durationMonths)} · requested {dateUTC(request.requestedAt)}</p>
            </div>
          ) : (
            data && <PlanPicker plans={data.plans} value={months} onChange={setMonths} />
          )}
          <PaymentFields value={payment} onChange={setPayment} />
          <p className="text-[13px] leading-relaxed text-muted">
            {price != null && payment.paymentAmount === '' ? `The plan price of ${money(price)} is used when no amount is entered. ` : ''}
            {running
              ? `The current plan runs until ${dateUTC(subscription.endDate)}; the new period is added after that date.`
              : 'The period starts today and the expiry date is calculated automatically. The customer display turns on right away.'}
          </p>
        </div>
        <div className="mt-6 grid grid-cols-2 gap-4">
          <Button type="submit" loading={busy} disabled={!data}>{approve ? 'Approve' : subscription ? 'Renew' : 'Activate'}</Button>
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
        </div>
      </form>
    </Modal>
  );
}

/** Every activation and renewal of one restaurant. */
export function SubscriptionHistory({ history, onPayment }) {
  if (!history.length) return <p className="text-[14px] text-muted">No subscriptions yet.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[620px] text-left text-[14px]">
        <thead>
          <tr className="eyebrow border-b border-line text-faint">
            {['Plan', 'Start', 'Expiry', 'Payment', 'Status'].map((h) => (
              <th key={h} className="py-3 pr-5 font-medium">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line/60">
          {history.map((s) => (
            <tr key={s.id}>
              <td className="py-3.5 pr-5 text-cream">{s.planName} <span className="text-muted">· {s.durationMonths} mo</span></td>
              <td className="py-3.5 pr-5 text-muted">{dateUTC(s.startDate)}</td>
              <td className="py-3.5 pr-5 text-muted">{dateUTC(s.endDate)}</td>
              <td className="py-3.5 pr-5 text-muted">
                {paymentText(s)}
                {onPayment && s.paymentStatus === 'pending' && (
                  <button onClick={() => onPayment(s)} className="ml-2 text-brand-300 hover:text-brand-200">Record</button>
                )}
              </td>
              <td className="py-3.5"><SubscriptionPill status={s.status} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function PaymentModal({ subscription, onClose, onDone }) {
  const [payment, setPayment] = useState({ paymentAmount: subscription.paymentAmount ?? '', paymentStatus: 'recorded' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.put(`/subscriptions/${subscription.id}/payment`, asPayment(payment));
      onDone();
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  };
  return (
    <Modal open onClose={onClose}>
      <form onSubmit={submit}>
        <h2 className="text-[24px] font-semibold text-cream">Record payment</h2>
        <p className="mt-3 text-[14px] text-muted">{subscription.planName} · {dateUTC(subscription.startDate)} to {dateUTC(subscription.endDate)}</p>
        {error && <Banner tone="danger" className="mt-5">{error.message}</Banner>}
        <div className="mt-6"><PaymentFields value={payment} onChange={setPayment} /></div>
        <div className="mt-6 grid grid-cols-2 gap-4">
          <Button type="submit" loading={busy}>Save payment</Button>
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
        </div>
      </form>
    </Modal>
  );
}

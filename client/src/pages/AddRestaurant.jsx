import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Banner, Button, Card, CardTitle, Field, LinkButton, PageHeader, Toggle } from '../components/ui';
import { api } from '../lib/api';
import { useApi } from '../lib/useApi';
import { PaymentFields, PlanPicker } from '../components/subscriptions';

const STEPS = [
  ['01', 'Create restaurant', 'An ID and display URL are assigned.'],
  ['02', 'Create a manager login', 'They add the menu, prices and background.'],
  ['03', 'Approve their plan', 'The display turns on and the expiry date is set.'],
];

export default function AddRestaurant() {
  const navigate = useNavigate();
  const { data } = useApi('/restaurants/next-id');
  const [name, setName] = useState('');
  const { data: planData } = useApi('/subscriptions/plans');
  const [activateNow, setActivateNow] = useState(false);
  const [months, setMonths] = useState(6);
  const [payment, setPayment] = useState({ paymentAmount: '', paymentStatus: 'pending' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const nextId = data?.restaurantId || '…';

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { restaurant } = await api.post('/restaurants', {
        name,
        ...(activateNow && {
          durationMonths: months,
          paymentStatus: payment.paymentStatus,
          ...(payment.paymentAmount !== '' && { paymentAmount: Number(payment.paymentAmount) }),
        }),
      });
      navigate(`/restaurants/${restaurant.restaurantId}`, { state: { created: true } });
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        crumbs="Restaurants / Add restaurant"
        title="Bring a new restaurant online"
        subtitle="Create the record first, then give its manager a login."
      />
      <div className="grid items-start gap-6 lg:grid-cols-[1.8fr_1fr]">
        <Card className="px-7 py-8">
          <form onSubmit={submit}>
            <CardTitle>Restaurant details</CardTitle>
            {error && (
              <Banner tone="danger" className="mb-6">
                {error.message}
              </Banner>
            )}
            <div className="space-y-6">
              <Field label="Restaurant name *">
                <input
                  className="input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="ABC Restaurant"
                  maxLength={120}
                  required
                  autoFocus
                />
              </Field>
              <Field label="Restaurant ID · automatically assigned" hint="The next available unique ID is reserved when you create the record.">
                <input className="input" value={nextId} readOnly />
              </Field>
              <Field label="Dedicated display address · read only">
                <input className="input" value={`/display/${nextId}`} readOnly />
              </Field>
            </div>

            <div className="mt-6 rounded-xl bg-ink-700/60 px-4 py-5 ring-1 ring-inset ring-line">
              <Toggle
                label="Activate a subscription now"
                hint="Leave this off when the manager should choose a plan and request it."
                checked={activateNow}
                onChange={setActivateNow}
              />
              {activateNow && planData && (
                <div className="mt-5 space-y-5">
                  <PlanPicker plans={planData.plans} value={months} onChange={setMonths} />
                  <PaymentFields value={payment} onChange={setPayment} />
                </div>
              )}
            </div>

            <div className="mt-6 flex flex-wrap gap-4">
              <Button type="submit" loading={busy} disabled={!name.trim() || (activateNow && !planData)} className="min-w-[260px]">
                Create restaurant
              </Button>
              <LinkButton to="/restaurants" variant="secondary" className="min-w-[160px]">
                Cancel
              </LinkButton>
            </div>
          </form>
        </Card>

        <Card className="px-7 py-8">
          <CardTitle>Ready in three steps</CardTitle>
          <ol className="space-y-12">
            {STEPS.map(([n, t, d]) => (
              <li key={n}>
                <p className="text-[15px] font-semibold text-brand-300">
                  {n}&nbsp;&nbsp;{t}
                </p>
                <p className="mt-2 text-[13px] text-muted">{d}</p>
              </li>
            ))}
          </ol>
        </Card>
      </div>
    </>
  );
}

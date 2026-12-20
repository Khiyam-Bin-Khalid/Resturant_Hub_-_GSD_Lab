import { useState } from 'react';
import { Banner, Button, Card, CardTitle, Detail, ErrorState, PageHeader, Spinner, SubscriptionPill } from '../../components/ui';
import { SubscriptionHistory } from '../../components/subscriptions';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { dateUTC, durationLabel, money, timeLeft } from '../../lib/format';
import { useApi } from '../../lib/useApi';

export default function ManagerSubscription() {
  const { user } = useAuth();
  const { data, error, reload } = useApi(`/subscriptions/${user.restaurantId}`, { interval: 15000 });
  const { data: planData, error: planError } = useApi('/subscriptions/plans');
  const [busy, setBusy] = useState(null);
  const [problem, setProblem] = useState(null);
  if ((error && !data) || (planError && !planData)) return <ErrorState error={error || planError} onRetry={reload} />;
  if (!data || !planData) return <Spinner />;

  const { restaurant: r, subscription: s, request, history } = data;
  const select = async (months) => {
    setBusy(months);
    setProblem(null);
    try {
      await api.post('/subscriptions/request', { durationMonths: months });
      await reload();
    } catch (err) {
      setProblem(err);
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <PageHeader kicker="Your plan" title="Subscription" subtitle="Choose a plan. The administrator approves it and your display turns on." />
      {problem && <Banner tone="danger" className="mb-6">{problem.message}</Banner>}
      {request && (
        <Banner tone="info" className="mb-6" title="Waiting for approval">
          You requested the {request.requestedPlan} plan ({durationLabel(request.durationMonths)}) on {dateUTC(request.requestedAt)}. You can still choose
          another plan until the administrator approves it.
        </Banner>
      )}
      {r.subscriptionStatus === 'expired' && (
        <Banner tone="danger" className="mb-6" title="Subscription expired">
          Your customer display is off. Choose a plan below to ask for a renewal. Your menu and settings are kept.
        </Banner>
      )}

      <Card className="px-6 py-7">
        <CardTitle aside={<SubscriptionPill status={r.subscriptionStatus} />}>Current status</CardTitle>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          <Detail label="Plan">{s ? `${s.planName} · ${durationLabel(s.durationMonths)}` : r.subscriptionStatus === 'active' ? 'Open-ended access' : 'No plan yet'}</Detail>
          <Detail label="Start date">{s ? dateUTC(s.startDate) : 'Not started'}</Detail>
          <Detail label="Expiry date">{s ? dateUTC(s.endDate) : 'Not set'}</Detail>
          <Detail label="Time left">{s && s.status !== 'expired' ? timeLeft(s.endDate) : s ? 'Ended' : 'Not set'}</Detail>
        </div>
      </Card>

      <h2 className="mb-5 mt-10 text-[24px] font-bold text-flame">{s ? 'Renew or change plan' : 'Choose a plan'}</h2>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {planData.plans.map((p) => {
          const requested = request?.durationMonths === p.durationMonths;
          return (
            <Card key={p.durationMonths} className={`flex flex-col px-6 py-7 ${requested ? 'border-brand-500' : ''}`}>
              <p className="item-name text-[18px]">{p.name}</p>
              <p className="mt-4 font-display text-[40px] font-bold leading-none text-cream">
                {p.durationMonths === 12 ? '1' : p.durationMonths} <span className="text-[18px] font-medium uppercase text-muted">{p.durationMonths === 12 ? 'year' : 'months'}</span>
              </p>
              <p className="mt-2 text-[13px] text-faint">{durationLabel(p.durationMonths)}</p>
              <p className="mt-5 font-display text-[22px] font-semibold text-brand-300">{p.price == null ? <span className="text-[15px] font-normal text-muted">Ask for the price</span> : money(p.price)}</p>
              <Button full className="mt-7" variant={requested ? 'secondary' : 'primary'} disabled={requested || busy !== null} loading={busy === p.durationMonths} arrow={!requested} onClick={() => select(p.durationMonths)}>
                {requested ? 'Requested' : 'Select plan'}
              </Button>
            </Card>
          );
        })}
      </div>

      <Card className="mt-6 px-6 py-7">
        <CardTitle>History</CardTitle>
        <SubscriptionHistory history={history} />
      </Card>
    </>
  );
}

import { useState } from 'react';
import { CheckCircle2, PauseCircle, Receipt } from 'lucide-react';
import { Banner, BoardHeading, Button, Card, ConfirmDeactivate, ErrorState, LinkButton, PageHeader, Spinner, Stat } from '../components/ui';
import { api } from '../lib/api';
import { useApi } from '../lib/useApi';
import { dateTimeUTC } from '../lib/format';

export default function Subscriptions() {
  const { data, error, loading, reload } = useApi('/restaurants');
  const [confirming, setConfirming] = useState(null);
  const [busy, setBusy] = useState(null);
  const [lastPaused, setLastPaused] = useState(null);

  if (loading && !data) return <Spinner />;
  if (error && !data) return <ErrorState error={error} onRetry={reload} />;

  const list = data.restaurants;
  const active = list.filter((r) => r.subscriptionStatus === 'active').length;

  const set = async (r, status) => {
    setBusy(r.restaurantId);
    try {
      await api.patch(`/restaurants/${r.restaurantId}/subscription`, { status });
      setLastPaused(status === 'paused' ? r : null);
      setConfirming(null);
      await reload();
    } finally {
      setBusy(null);
    }
  };

  const pausedNow = lastPaused && list.find((r) => r.restaurantId === lastPaused.restaurantId && r.subscriptionStatus === 'paused');

  return (
    <>
      <PageHeader kicker="Display access" title="Subscriptions" subtitle="Control restaurant display access. No payment gateway is required." />

      {pausedNow && (
        <Banner tone="warning" className="mb-6" onClose={() => setLastPaused(null)}>
          {pausedNow.name} is paused. Its menus are retained, but its customer display is disabled.
        </Banner>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat icon={CheckCircle2} label="Active" value={active} hint="Displays showing their menu" />
        <Stat icon={PauseCircle} label="Paused" value={list.length - active} hint="Displays disabled, menus kept" />
        <Stat icon={Receipt} label="Billing" value="Manual" hint="No payment gateway required" />
      </div>

      <Card className="mt-6 overflow-hidden">
        <div className="flex items-center justify-between border-b border-line px-6 py-5">
          <BoardHeading light="All">Subscriptions</BoardHeading>
          <span className="text-[13px] text-faint">{list.length} restaurant{list.length === 1 ? '' : 's'}</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left">
            <thead className="bg-ink-900/70">
              <tr className="eyebrow border-b border-line text-flame">
                {['Restaurant', 'ID', 'Status', 'Since', 'Action'].map((h) => (
                  <th key={h} className={`px-6 py-3.5 font-medium ${h === 'Action' ? 'text-right' : ''}`}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {list.map((r) => {
                const isActive = r.subscriptionStatus === 'active';
                return (
                  <tr key={r.id} className="text-[15px] transition-colors hover:bg-ink-700/40">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <span className={`h-8 w-1 rounded-full ${isActive ? 'bg-ok' : 'bg-warn'}`} />
                        <span className="item-name">{r.name}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className="rounded-md bg-ink-700 px-2 py-1 font-mono text-[12px] text-muted ring-1 ring-inset ring-line">{r.restaurantId}</span>
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-semibold ring-1 ring-inset ${
                          isActive ? 'bg-ok-bg text-ok ring-ok/30' : 'bg-warn-bg text-warn ring-warn/30'
                        }`}
                      >
                        <span className={`size-1.5 rounded-full ${isActive ? 'bg-ok' : 'bg-warn'}`} />
                        {isActive ? 'Active' : 'Paused'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-[13px] text-muted">{dateTimeUTC(r.subscriptionChangedAt, { year: false })}</td>
                    <td className="px-6 py-3 text-right">
                      {isActive ? (
                        <Button variant="danger" className="h-9 min-w-[150px] text-[14px]" onClick={() => setConfirming(r)}>
                          Deactivate
                        </Button>
                      ) : (
                        <Button className="h-9 min-w-[150px] text-[14px]" loading={busy === r.restaurantId} onClick={() => set(r, 'active')}>
                          Activate
                        </Button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {!list.length && <p className="px-6 pb-8 text-[15px] text-muted">No restaurants yet.</p>}
      </Card>

      <Card className="mt-6 px-6 py-8">
        <BoardHeading light="Access control">Not deletion</BoardHeading>
        <p className="mt-4 max-w-[740px] text-[15px] leading-relaxed text-muted">
          Deactivation disables only the selected restaurant’s customer-facing screen. The menu image, restaurant ID,
          display address and update history remain intact. Reactivation restores access to its latest published menu.
        </p>
      </Card>

      {pausedNow && (
        <div className="mt-6 flex flex-wrap gap-4">
          <LinkButton href={pausedNow.displayPath} target="_blank" rel="noreferrer" variant="soft" className="min-w-[260px]">
            View paused display
          </LinkButton>
          <Button onClick={() => set(pausedNow, 'active')} loading={busy === pausedNow.restaurantId} className="min-w-[320px]">
            Reactivate {pausedNow.name}
          </Button>
        </div>
      )}

      <ConfirmDeactivate
        restaurant={confirming}
        open={!!confirming}
        loading={busy === confirming?.restaurantId}
        onCancel={() => setConfirming(null)}
        onConfirm={() => set(confirming, 'paused')}
      />
    </>
  );
}

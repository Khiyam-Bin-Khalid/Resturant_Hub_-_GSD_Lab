import { CalendarClock, Monitor, Tag, UtensilsCrossed } from 'lucide-react';
import { Banner, Card, CardTitle, Detail, ErrorState, LinkButton, PageHeader, Spinner, Stat, SubscriptionPill } from '../../components/ui';
import { BoardPreview, toBoard } from '../../components/MenuBoard';
import { useAuth } from '../../lib/auth';
import { cld, dateTimeUTC, dateUTC, relative, timeLeft } from '../../lib/format';
import { useApi } from '../../lib/useApi';

/** The one thing the manager has to do next, if any. */
function NextStep({ r, request }) {
  if (r.subscriptionStatus === 'expired' || r.subscriptionStatus === 'none') {
    if (request)
      return (
        <Banner tone="info" className="mb-6" title="Waiting for the administrator">
          You asked for the {request.requestedPlan} plan. Your display turns on as soon as it is approved.
        </Banner>
      );
    const expired = r.subscriptionStatus === 'expired';
    return (
      <Banner tone={expired ? 'danger' : 'warning'} className="mb-6" title={expired ? 'Subscription expired' : 'Choose a plan to switch on your display'}>
        <span className="flex flex-wrap items-center justify-between gap-4">
          {expired ? 'Your customer display is off. Your menu is kept.' : 'You can prepare your menu already; guests see it once a plan is approved.'}
          <LinkButton to="/manager/subscription" className="h-9 text-[14px]">Choose a plan</LinkButton>
        </span>
      </Banner>
    );
  }
  if (r.subscriptionStatus === 'paused')
    return (
      <Banner tone="warning" className="mb-6" title="Display deactivated">
        The administrator has paused your display. Contact them to switch it back on.
      </Banner>
    );
  return null;
}

export default function ManagerHome() {
  const { user } = useAuth();
  const { data, error, reload } = useApi(`/restaurants/${user.restaurantId}`, { interval: 20000 });
  const { data: menuData } = useApi(`/menu/${user.restaurantId}`);
  const { data: sub } = useApi(`/subscriptions/${user.restaurantId}`, { interval: 20000 });
  if (error && !data) return <ErrorState error={error} onRetry={reload} />;
  if (!data || !menuData) return <Spinner />;

  const r = data.restaurant;
  const { menu } = menuData;
  const soldOut = menu.items.filter((i) => !i.available).length;

  return (
    <>
      <PageHeader
        kicker="Your restaurant"
        title={r.name}
        subtitle={`${r.restaurantId} · ${r.displayPath}`}
        action={<LinkButton to="/manager/menu" className="min-w-[200px]">Edit menu & prices</LinkButton>}
      />
      {sub && <NextStep r={r} request={sub.request} />}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat icon={Tag} label="Categories" value={menu.categories.length} />
        <Stat icon={UtensilsCrossed} label="Menu items" value={menu.items.length} hint={soldOut ? `${soldOut} sold out` : 'All available'} />
        <Stat icon={Monitor} label="Screens connected" value={data.connectedDisplays} hint={r.displayOnline ? 'Online now' : `Last seen ${relative(r.displayLastSeen)}`} />
        <Stat icon={CalendarClock} label="Plan" value={r.planName || '—'} hint={r.subscriptionEndsAt ? timeLeft(r.subscriptionEndsAt) : 'No expiry date'} />
      </div>

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[1.75fr_1fr]">
        <Card className="px-6 py-7">
          <CardTitle>Customer display</CardTitle>
          {r.shownMenu === 'image' ? (
            <img src={cld(r.activeMenu.imageUrl, 1400)} alt="Published menu" className="aspect-video w-full rounded-lg bg-media object-contain ring-1 ring-line" />
          ) : (
            <BoardPreview name={r.name} board={toBoard(menu, r.display, r.background?.url)} />
          )}
          <div className="mt-5 flex flex-wrap gap-4">
            <LinkButton href={r.displayPath} target="_blank" rel="noreferrer">Open display</LinkButton>
            <LinkButton to="/manager/display" variant="secondary">Change the look</LinkButton>
          </div>
        </Card>
        <Card className="px-6 py-7">
          <CardTitle aside={<SubscriptionPill status={r.subscriptionStatus} />}>Subscription</CardTitle>
          <div className="space-y-6">
            <Detail label="Plan">{r.planName || 'No plan'}</Detail>
            <Detail label="Expiry date">{r.subscriptionEndsAt ? dateUTC(r.subscriptionEndsAt) : 'Not set'}</Detail>
            <Detail label="Last menu change">{r.lastMenuUpdate ? dateTimeUTC(r.lastMenuUpdate) : 'None yet'}</Detail>
          </div>
          <LinkButton to="/manager/subscription" variant="secondary" full className="mt-7">View subscription</LinkButton>
        </Card>
      </div>
    </>
  );
}

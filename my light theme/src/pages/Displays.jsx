import { Monitor } from 'lucide-react';
import { Card, ErrorState, LinkButton, PageHeader, Spinner } from '../components/ui';
import { useApi } from '../lib/useApi';
import { cld, relative } from '../lib/format';

function statusLine(r) {
  const parts = [];
  if (r.subscriptionStatus !== 'active') parts.push('Paused subscription');
  parts.push(r.activeMenu ? `Published · v${r.activeMenu.version}` : 'No menu');
  parts.push(r.displayOnline ? 'Online' : `Last seen ${relative(r.displayLastSeen)}`);
  return parts.join(' · ');
}

export default function Displays() {
  const { data, error, loading, reload } = useApi('/restaurants', { interval: 10000 });
  const list = data?.restaurants || [];

  return (
    <>
      <PageHeader kicker="On every screen" title="Digital displays" subtitle="One dedicated address per restaurant. New menus arrive without a manual refresh." />

      <Card className="mb-6 bg-ink-700 px-4 py-4">
        <p className="text-[15px] text-cream">Open the restaurant URL on a TV, tablet or browser in full-screen mode.</p>
        <p className="mt-1.5 text-[12px] text-muted">
          Screens receive new menus instantly over a live connection (Server-Sent Events) and also check every 10 seconds as a
          fallback. Each screen requests only its own restaurant ID.
        </p>
      </Card>

      {loading && !data ? (
        <Spinner />
      ) : error && !data ? (
        <ErrorState error={error} onRetry={reload} />
      ) : !list.length ? (
        <Card className="px-6 py-10 text-[15px] text-muted">No restaurants yet.</Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {list.map((r) => {
            const visible = r.activeMenu && r.subscriptionStatus === 'active';
            return (
              <Card key={r.id} className="flex flex-col p-6">
                <div className="relative">
                  {visible ? (
                    <img
                      src={cld(r.activeMenu.imageUrl, 700)}
                      alt={`${r.name} display`}
                      className="aspect-video w-full rounded-lg bg-ink-700 object-cover"
                      loading="lazy"
                    />
                  ) : (
                    <div className="grid aspect-video place-items-center rounded-lg bg-ink-900">
                      <span className="flex flex-col items-center gap-2 text-[13px] text-muted">
                        <Monitor className="size-5" strokeWidth={1.5} /> Menu unavailable
                      </span>
                    </div>
                  )}
                  {r.displayOnline && (
                    <span className="absolute right-3 top-3 flex items-center gap-1.5 rounded-full bg-white/90 px-2.5 py-1 text-[11px] text-ok backdrop-blur">
                      <span className="size-1.5 animate-pulse rounded-full bg-ok" /> Live
                    </span>
                  )}
                </div>
                <p className="item-name mt-5 text-[20px]">{r.name}</p>
                <a href={r.displayPath} target="_blank" rel="noreferrer" className="mt-3 text-[14px] text-brand-300 hover:text-brand-200">
                  {r.displayPath}
                </a>
                <p className="mt-3 text-[13px] text-muted">{statusLine(r)}</p>
                <LinkButton href={r.displayPath} target="_blank" rel="noreferrer" full className="mt-6">
                  Open display
                </LinkButton>
              </Card>
            );
          })}
        </div>
      )}

      <Card className="mt-6 flex flex-wrap items-center justify-between gap-5 bg-ink-700 px-5 py-6">
        <div>
          <p className="text-[16px] font-semibold text-cream">Important display states</p>
          <p className="mt-1.5 text-[13px] text-muted">Preview connection loss or an invalid restaurant URL.</p>
        </div>
        <div className="flex flex-wrap gap-4">
          {list[0] && (
            <LinkButton href={`/display/${list[0].restaurantId}?simulate=offline`} target="_blank" rel="noreferrer" variant="secondary" className="min-w-[280px]">
              Offline cached menu
            </LinkButton>
          )}
          <LinkButton href="/display/REST999" target="_blank" rel="noreferrer" variant="secondary" className="min-w-[280px]">
            Restaurant not found
          </LinkButton>
        </div>
      </Card>
    </>
  );
}

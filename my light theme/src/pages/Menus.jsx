import { Link } from 'react-router-dom';
import { ImageIcon } from 'lucide-react';
import { Card, ErrorState, LinkButton, PageHeader, Spinner, StatusDot } from '../components/ui';
import { useApi } from '../lib/useApi';
import { cld, dateTimeUTC } from '../lib/format';

export default function Menus() {
  const { data, error, loading, reload } = useApi('/restaurants');
  const list = data?.restaurants || [];

  return (
    <>
      <PageHeader
        kicker="Upload · Preview · Publish"
        title="Menus"
        subtitle="Choose a restaurant to upload, preview, publish or replace its menu."
        action={<LinkButton to="/restaurants/new" variant="secondary" className="min-w-[188px]">Add restaurant</LinkButton>}
      />
      {loading && !data ? (
        <Spinner />
      ) : error && !data ? (
        <ErrorState error={error} onRetry={reload} />
      ) : !list.length ? (
        <Card className="px-6 py-10 text-[15px] text-muted">No restaurants yet. Add one to upload its first menu.</Card>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          {list.map((r) => (
            <Link key={r.id} to={`/restaurants/${r.restaurantId}`} className="card group flex flex-col p-6 transition-colors hover:border-brand-600">
              {r.activeMenu ? (
                <img
                  src={cld(r.activeMenu.imageUrl, 700)}
                  alt={`${r.name} menu`}
                  className="aspect-video w-full rounded-lg bg-ink-700 object-cover ring-1 ring-line"
                  loading="lazy"
                />
              ) : (
                <div className="grid aspect-video place-items-center rounded-lg bg-ink-900 text-[14px] text-muted ring-1 ring-line">
                  <span className="flex flex-col items-center gap-2">
                    <ImageIcon className="size-5" strokeWidth={1.5} /> No menu yet
                  </span>
                </div>
              )}
              <div className="mt-5 flex items-start justify-between gap-3">
                <div>
                  <p className="item-name text-[20px] group-hover:text-brand-300">{r.name}</p>
                  <p className="mt-1 text-[13px] text-muted">{r.restaurantId}</p>
                </div>
                {r.activeMenu ? <StatusDot ok label={`v${r.activeMenu.version}`} /> : <span className="text-[13px] text-faint">No menu</span>}
              </div>
              <p className="mt-4 text-[13px] text-muted">
                {r.lastMenuUpdate ? `Updated ${dateTimeUTC(r.lastMenuUpdate)}` : 'Not uploaded'}
              </p>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}

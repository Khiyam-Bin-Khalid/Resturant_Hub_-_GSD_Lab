import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Search } from 'lucide-react';
import { Card, ErrorState, LinkButton, PageHeader, Spinner, SubscriptionPill } from '../components/ui';
import { useApi } from '../lib/useApi';
import { dateTimeUTC, menuLabel } from '../lib/format';

const FILTERS = [
  ['', 'All subscriptions'],
  ['active', 'Active subscriptions'],
  ['expired', 'Expired subscriptions'],
  ['paused', 'Deactivated subscriptions'],
  ['none', 'No plan yet'],
];

function FilterMenu({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    const close = (e) => !ref.current?.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);
  const label = FILTERS.find(([v]) => v === value)?.[1];
  return (
    <div className="relative w-full sm:w-[280px]" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex h-12 w-full items-center justify-between rounded-lg bg-ink-700 px-4 text-[15px] font-medium text-cream ring-1 ring-inset ring-line hover:bg-ink-600"
      >
        {label} <ArrowRight className={`size-[18px] transition-transform ${open ? 'rotate-90' : ''}`} />
      </button>
      {open && (
        <div className="animate-rise absolute right-0 z-20 mt-2 w-[340px] max-w-[90vw] rounded-2xl border border-line bg-ink-800 p-6 shadow-2xl shadow-shade">
          <p className="mb-4 text-[18px] font-semibold text-cream">Filter restaurants</p>
          <div className="space-y-4">
            {FILTERS.map(([v, l]) => (
              <button
                key={v}
                onClick={() => {
                  onChange(v);
                  setOpen(false);
                }}
                className={`flex h-11 w-full items-center justify-between rounded-lg px-4 text-[15px] ring-1 ring-inset ${
                  v === value ? 'bg-brand-500 text-on-brand ring-brand-500' : 'bg-ink-700 text-cream ring-line hover:bg-ink-600'
                }`}
              >
                {l} <ArrowRight className="size-[18px]" />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default function Restaurants() {
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [filter, setFilter] = useState('');
  useEffect(() => {
    const t = setTimeout(() => setDebounced(search), 250);
    return () => clearTimeout(t);
  }, [search]);

  const qs = new URLSearchParams({ ...(debounced && { search: debounced }), ...(filter && { subscription: filter }) });
  const { data, error, loading, reload } = useApi(`/restaurants?${qs}`);
  const list = data?.restaurants || [];

  return (
    <>
      <PageHeader
        kicker="Your network"
        title="Restaurants"
        subtitle="Manage restaurant records, menus and display access."
        action={<LinkButton to="/restaurants/new" className="min-w-[188px]">Add restaurant</LinkButton>}
      />

      <div className="mb-6 flex flex-col gap-4 sm:flex-row">
        <label className="relative w-full sm:max-w-[480px]">
          <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted" />
          <input
            className="input pl-12"
            placeholder="Search by restaurant name or ID"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <FilterMenu value={filter} onChange={setFilter} />
      </div>

      {error && !data ? (
        <ErrorState error={error} onRetry={reload} />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left">
              <thead className="bg-ink-700/70">
                <tr className="eyebrow text-flame">
                  {['Restaurant', 'ID', 'Subscription', 'Menu', 'Last update', 'Action'].map((h) => (
                    <th key={h} className="px-6 py-4 font-semibold">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {list.map((r) => (
                  <tr key={r.id} className="border-t border-line/50 text-[15px] transition-colors hover:bg-ink-700/40">
                    <td className="px-6 py-7"><span className="item-name">{r.name}</span></td>
                    <td className="px-6 py-7 text-cream tabular-nums">{r.restaurantId}</td>
                    <td className="px-6 py-7">
                      <SubscriptionPill status={r.subscriptionStatus} />
                    </td>
                    <td className="px-6 py-7 text-cream">{menuLabel(r)}</td>
                    <td className="px-6 py-7 text-cream">
                      {r.lastMenuUpdate ? dateTimeUTC(r.lastMenuUpdate, { year: false }) : <span className="text-muted">No menu yet</span>}
                    </td>
                    <td className="px-6 py-7">
                      <div className="flex gap-5 text-[14px]">
                        <Link to={`/restaurants/${r.restaurantId}`} className="inline-flex items-center gap-1 text-cream hover:text-brand-300">
                          Manage <ArrowRight className="size-3.5" />
                        </Link>
                        <a
                          href={r.displayPath}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-brand-300 hover:text-brand-200"
                        >
                          Display <ArrowRight className="size-3.5" />
                        </a>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {loading && !data && <div className="px-6"><Spinner /></div>}
          {data && !list.length && (
            <p className="border-t border-line/50 px-6 py-10 text-[15px] text-muted">
              {debounced || filter ? 'No restaurants match this search.' : 'No restaurants yet. Add your first one to get started.'}
            </p>
          )}
          <p className="px-6 pb-4 pt-2 text-[12px] text-faint">
            {data ? `Showing ${list.length} restaurant${list.length === 1 ? '' : 's'}${filter ? ` · ${FILTERS.find(([v]) => v === filter)[1].toLowerCase()}` : ''}` : ''}
          </p>
        </Card>
      )}

      <Card className="mt-6 px-6 py-8">
        <h2 className="text-[19px] font-semibold text-cream">One restaurant. One display URL.</h2>
        <p className="mt-4 max-w-[680px] text-[15px] leading-relaxed text-muted">
          Every restaurant receives an automatically assigned ID and a dedicated /display/RESTxxx address. Menu
          and background images are stored in cloud object storage; items, prices and subscriptions in the database.
        </p>
      </Card>
    </>
  );
}

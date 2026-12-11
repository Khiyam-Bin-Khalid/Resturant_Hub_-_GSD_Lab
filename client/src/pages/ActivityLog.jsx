import { useState } from 'react';
import { Card, ErrorState, PageHeader, Spinner } from '../components/ui';
import { useApi } from '../lib/useApi';
import { dateUTC, timeUTC } from '../lib/format';

const RESULT_TONE = {
  Success: 'text-ok',
  Delivered: 'text-ok',
  Applied: 'text-brand-300',
};

export default function ActivityLog() {
  const [restaurant, setRestaurant] = useState('');
  const { data: rs } = useApi('/restaurants');
  const { data, error, loading, reload } = useApi(`/activity?limit=200${restaurant ? `&restaurantId=${restaurant}` : ''}`, {
    interval: 15000,
  });
  const items = data?.activity || [];

  return (
    <>
      <PageHeader kicker="System" title="Activity log" subtitle="Menu changes, subscription decisions and delivery checks, recorded server-side." />

      <Card className="mb-6 flex flex-wrap items-center gap-3 bg-ink-700 px-4 py-3 text-[14px] text-muted">
        <span>Showing</span>
        <select
          value={restaurant}
          onChange={(e) => setRestaurant(e.target.value)}
          className="h-9 rounded-md bg-ink-900 px-3 text-cream ring-1 ring-line focus:outline-none focus:ring-brand-500"
        >
          <option value="">All restaurants</option>
          {rs?.restaurants.map((r) => (
            <option key={r.id} value={r.restaurantId}>
              {r.restaurantId} · {r.name}
            </option>
          ))}
        </select>
        <span>/ All events / Times in UTC</span>
      </Card>

      {loading && !data ? (
        <Spinner />
      ) : error && !data ? (
        <ErrorState error={error} onRetry={reload} />
      ) : (
        <Card className="overflow-hidden px-6 py-4">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left">
              <thead>
                <tr className="eyebrow text-flame">
                  {['Time (UTC)', 'Restaurant', 'Event', 'Details', 'Result'].map((h) => (
                    <th key={h} className="pb-5 pt-2 font-semibold">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {items.map((a, i) => (
                  <tr key={a._id} className={`text-[14px] ${i % 2 ? 'bg-ink-700/40' : ''}`}>
                    <td className="py-5 pl-0 pr-4 text-cream tabular-nums" title={dateUTC(a.createdAt)}>
                      <span className="block">{timeUTC(a.createdAt)}</span>
                      <span className="text-[11px] text-faint">{dateUTC(a.createdAt)}</span>
                    </td>
                    <td className="py-5 pr-4 text-cream">{a.restaurantId || '—'}</td>
                    <td className="py-5 pr-4 font-medium text-cream">{a.event}</td>
                    <td className="py-5 pr-4 text-muted">{a.details}</td>
                    <td className={`py-5 ${RESULT_TONE[a.result] || 'text-muted'}`}>{a.result}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!items.length && <p className="py-8 text-[15px] text-muted">No events recorded yet.</p>}
        </Card>
      )}

      <Card className="mt-6 px-6 py-7">
        <h2 className="text-[19px] font-semibold text-cream">The database keeps the latest menu update timestamp.</h2>
        <p className="mt-4 text-[14px] text-muted">
          Every upload, publication and subscription change is written to MongoDB as it happens, alongside each restaurant’s
          lastMenuUpdate field.
        </p>
      </Card>
    </>
  );
}

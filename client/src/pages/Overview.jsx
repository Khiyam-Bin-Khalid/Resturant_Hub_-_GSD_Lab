import { Link } from 'react-router-dom';
import { CreditCard, Image, Monitor, Store, UtensilsCrossed } from 'lucide-react';
import { BoardHeading, Card, CardTitle, ErrorState, LinkButton, Spinner, Stat } from '../components/ui';
import { useApi } from '../lib/useApi';
import { SUB_LABEL, dateTimeUTC, menuLabel, timeUTC } from '../lib/format';

/* ---------- Menu-board building blocks ---------- */

/** Food photo on an organic orange splash with white dots, as on the reference board. */
function DishBlob({ src = '/hero-burger.jpg' }) {
  return (
    <div className="relative mx-auto aspect-square w-full max-w-[300px]">
      <span className="absolute inset-[2%] rounded-full border border-flame/50" />
      <span className="absolute bottom-[4%] right-[2%] h-[48%] w-[62%] rounded-[60%_40%_55%_45%/55%_45%_55%_45%] bg-flame" />
      <img
        src={src}
        alt=""
        className="absolute inset-[9%] h-[82%] w-[82%] rounded-[58%_42%_52%_48%/48%_56%_44%_52%] object-cover shadow-[0_20px_40px_-12px_var(--photo-shadow)]"
      />
      {[
        'left-[4%] top-[22%] size-3',
        'left-[2%] bottom-[24%] size-3.5',
        'left-[10%] bottom-[18%] size-2',
        'right-[2%] top-[56%] size-3',
        'right-[9%] top-[66%] size-1.5',
        'left-[56%] top-0 size-2',
        'left-[38%] bottom-[8%] size-1.5',
      ].map((c) => (
        <span key={c} className={`absolute rounded-full bg-cream ${c}`} />
      ))}
    </div>
  );
}

/** "NAME ———— value" with a small description underneath. */
function BoardItem({ to, name, value, note, valueClass = 'text-cream' }) {
  const body = (
    <>
      <div className="leader">
        <span className="item-name truncate transition-colors group-hover:text-brand-300">{name}</span>
        <span className={`font-display text-[15px] tracking-[0.02em] ${valueClass}`}>{value}</span>
      </div>
      {note && <p className="mt-1 truncate text-[12px] text-faint">{note}</p>}
    </>
  );
  return to ? (
    <Link to={to} className="group block py-2.5">
      {body}
    </Link>
  ) : (
    <div className="py-2.5">{body}</div>
  );
}

function BoardColumn({ light, bold, children, empty, more }) {
  const items = [children].flat().filter(Boolean);
  return (
    <div className="min-w-0">
      <BoardHeading light={light} className="mb-3">
        {bold}
      </BoardHeading>
      {items.length ? items : <p className="py-2.5 text-[13px] text-faint">{empty}</p>}
      {more}
    </div>
  );
}

/* ---------- Exports reused elsewhere ---------- */
export function ActivityRow({ item }) {
  return (
    <BoardItem
      name={item.event}
      value={timeUTC(item.createdAt)}
      valueClass="text-muted"
      note={[item.restaurantId, item.details].filter(Boolean).join(' · ')}
    />
  );
}

export default function Overview() {
  const { data, error, loading, reload } = useApi('/overview', { interval: 15000 });
  const { data: list } = useApi('/restaurants', { interval: 30000 });
  const restaurants = list?.restaurants || [];

  if (loading && !data) return <Spinner />;
  if (error && !data) return <ErrorState error={error} onRetry={reload} />;

  const published = restaurants.filter((r) => r.shownMenu).slice(0, 4);
  const access = restaurants.slice(0, 4);
  const h = data.health || {};
  const healthRows = [
    ['Application API', { ok: true }, 'Express REST API'],
    ['Cloud storage', h.storage, 'Amazon S3 menu images'],
    ['Cloud database', h.database, 'MongoDB Atlas'],
  ];

  return (
    <>
      {/* ---------- The board ---------- */}
      <section className="relative overflow-hidden rounded-3xl ring ring-line bg-ink-950/90 px-6 pb-8 pt-8 shadow-[0_30px_80px_-40px_var(--hero-shadow)] sm:px-10">
        <div
          className="pointer-events-none absolute inset-0 opacity-100"
          style={{
            backgroundImage:
              'repeating-linear-gradient(118deg, transparent 0 90px, var(--band-line-strong) 90px 94px, transparent 94px 170px), linear-gradient(118deg, transparent 55%, rgb(251 132 32 / 0.06) 55% 70%, transparent 70%)',
          }}
        />
        <UtensilsCrossed className="pointer-events-none absolute left-[38%] top-10 hidden size-7 text-flame/40 lg:block" />
        <UtensilsCrossed className="pointer-events-none absolute right-10 top-10 hidden size-7 text-flame/40 lg:block" />

        <div className="relative grid items-center gap-8 lg:grid-cols-[300px_1fr]">
          <DishBlob />
          <div className="text-center">
            <p className="font-script text-[52px] leading-none text-flame sm:text-[68px]">Restaurant Hub</p>
            <h1 className="mt-2 font-display text-[28px] font-medium uppercase leading-none tracking-[0.12em] text-cream sm:text-[36px]">Central Admin</h1>
            <p className="mx-auto mt-5 max-w-[620px] font-display text-[17px] font-light leading-relaxed tracking-[0.02em] text-muted">
              Keep every menu fresh and every screen connected. Managers change a price, and their restaurant’s
              dedicated display updates on its own.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <LinkButton to="/restaurants/new" className="min-w-[200px]">
                Add restaurant
              </LinkButton>
              <LinkButton to="/subscriptions" variant="soft" className="min-w-[200px]">
                Manage subscriptions
              </LinkButton>
            </div>
          </div>
        </div>

        <div className="dotted-rule relative mt-8" />

        <div className="relative mt-7 grid gap-x-12 gap-y-8 md:grid-cols-3">
          <BoardColumn
            light="Live"
            bold="Menus"
            empty="No published menus yet."
            more={
              restaurants.length > 4 && (
                <Link to="/menus" className="mt-2 inline-block text-[13px] text-brand-300 hover:text-brand-200">
                  All {restaurants.length} menus →
                </Link>
              )
            }
          >
            {published.map((r) => (
              <BoardItem
                key={r.id}
                to={`/restaurants/${r.restaurantId}`}
                name={r.name}
                value={menuLabel(r)}
                valueClass="text-brand-300"
                note={`${r.restaurantId} · updated ${dateTimeUTC(r.lastMenuUpdate, { year: false })}`}
              />
            ))}
          </BoardColumn>

          <BoardColumn
            light="Display"
            bold="Access"
            empty="No restaurants yet."
            more={
              restaurants.length > 4 && (
                <Link to="/subscriptions" className="mt-2 inline-block text-[13px] text-brand-300 hover:text-brand-200">
                  Manage subscriptions →
                </Link>
              )
            }
          >
            {access.map((r) => (
              <BoardItem
                key={r.id}
                to="/subscriptions"
                name={r.name}
                value={SUB_LABEL[r.subscriptionStatus]}
                valueClass={r.subscriptionStatus === 'active' ? 'text-ok' : r.subscriptionStatus === 'expired' ? 'text-bad' : 'text-warn'}
                note={`${r.displayPath} · ${r.displayOnline ? 'screen online' : 'no screen connected'}`}
              />
            ))}
          </BoardColumn>

          <BoardColumn light="System" bold="Health">
            {healthRows.map(([name, s, note]) => (
              <BoardItem
                key={name}
                name={name}
                value={s ? (s.ok ? 'Healthy' : 'Down') : 'Checking'}
                valueClass={s ? (s.ok ? 'text-ok' : 'text-bad') : 'text-faint'}
                note={s?.latencyMs != null ? `${note} · ${s.latencyMs} ms` : note}
              />
            ))}
            <Link key="more" to="/cloud" className="mt-2 inline-block text-[13px] text-brand-300 hover:text-brand-200">
              View cloud resources →
            </Link>
          </BoardColumn>
        </div>
      </section>

      {/* ---------- Numbers ---------- */}
      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat icon={Store} label="Restaurants" value={data.stats.restaurants} hint="Across your workspace" />
        <Stat icon={CreditCard} label="Active subscriptions" value={data.stats.activeSubscriptions} hint={`${data.stats.pendingRequests} waiting for approval · ${data.stats.expiredSubscriptions} expired`} />
        <Stat icon={Image} label="Published menus" value={data.stats.publishedMenus} hint="Live on a display" />
        <Stat icon={Monitor} label="Online displays" value={data.stats.onlineDisplays} hint={`Checks every ${data.pollSeconds} seconds`} />
      </div>

      {/* ---------- Activity ---------- */}
      <Card className="mt-6 px-6 py-7 sm:px-8">
        <CardTitle
          kicker="Latest"
          aside={
            <LinkButton to="/activity" variant="soft" className="h-9 gap-3 px-3 text-[13px]">
              View activity
            </LinkButton>
          }
        >
          Updates
        </CardTitle>
        {data.recentActivity.length ? (
          <div className="grid gap-x-12 md:grid-cols-2">
            {data.recentActivity.map((a) => (
              <ActivityRow key={a._id} item={a} />
            ))}
          </div>
        ) : (
          <p className="text-[14px] text-muted">No activity yet. Add your first restaurant to get started.</p>
        )}
      </Card>
    </>
  );
}

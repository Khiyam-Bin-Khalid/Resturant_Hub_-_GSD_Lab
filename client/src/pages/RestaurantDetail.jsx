import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ImageIcon, Pencil, Trash2 } from 'lucide-react';
import {
  Banner,
  Button,
  Card,
  CardTitle,
  ConfirmDeactivate,
  Detail,
  ErrorState,
  Field,
  LinkButton,
  Modal,
  PageHeader,
  Spinner,
  StatusDot,
  SubscriptionPill,
  Toggle,
} from '../components/ui';
import ManagersCard from '../components/ManagersCard';
import { BoardPreview, toBoard } from '../components/MenuBoard';
import { ActivateModal, PaymentModal, SubscriptionHistory } from '../components/subscriptions';
import { api } from '../lib/api';
import { useApi } from '../lib/useApi';
import { SUB_LABEL, bytes, cld, dateTimeUTC, dateUTC, durationLabel, plural, timeLeft } from '../lib/format';

export function MenuImage({ menu, className = '' }) {
  return (
    <div className={`overflow-hidden rounded-lg bg-media ring-1 ring-line ${className}`}>
      <img
        src={cld(menu.imageUrl, 1400)}
        alt={`Menu version ${menu.version}`}
        className="aspect-video w-full object-contain"
        loading="lazy"
      />
    </div>
  );
}

const fileMeta = (m) => [bytes(m.bytes), m.format?.toUpperCase(), m.width && `${m.width} × ${m.height}`].filter(Boolean).join(' · ');

function RenameModal({ restaurant, open, onClose, onSaved }) {
  const [name, setName] = useState(restaurant.name);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  return (
    <Modal open={open} onClose={onClose}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          try {
            await api.patch(`/restaurants/${restaurant.restaurantId}`, { name });
            onSaved();
            onClose();
          } catch (err) {
            setError(err);
          } finally {
            setBusy(false);
          }
        }}
      >
        <h2 className="text-[24px] font-semibold text-cream">Rename restaurant</h2>
        <p className="mt-3 text-[14px] text-muted">The ID {restaurant.restaurantId} and display address stay the same.</p>
        {error && <Banner tone="danger" className="mt-5">{error.message}</Banner>}
        <div className="mt-6">
          <Field label="Restaurant name">
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} autoFocus />
          </Field>
        </div>
        <div className="mt-6 grid grid-cols-2 gap-4">
          <Button type="submit" loading={busy} disabled={!name.trim()}>Save name</Button>
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
        </div>
      </form>
    </Modal>
  );
}

function DeleteModal({ restaurant, open, onClose }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState('');
  return (
    <Modal open={open} onClose={onClose}>
      <h2 className="text-[24px] font-semibold text-cream">Delete {restaurant.name}?</h2>
      <p className="mt-4 text-[15px] leading-relaxed text-muted">
        This permanently removes the restaurant record, its menus and images, manager logins and subscription history.
        {` ${restaurant.displayPath}`} will show “restaurant not found”. To pause the display instead, deactivate the subscription.
      </p>
      <div className="mt-6">
        <Field label={`Type ${restaurant.restaurantId} to confirm`}>
          <input className="input" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        </Field>
      </div>
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-[1.4fr_1fr]">
        <Button
          variant="danger"
          loading={busy}
          disabled={confirm.trim().toUpperCase() !== restaurant.restaurantId}
          onClick={async () => {
            setBusy(true);
            await api.del(`/restaurants/${restaurant.restaurantId}`);
            navigate('/restaurants', { replace: true });
          }}
        >
          Delete permanently
        </Button>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
      </div>
    </Modal>
  );
}

export default function RestaurantDetail() {
  const { rid } = useParams();
  const location = useLocation();
  const { data, error, loading, reload } = useApi(`/restaurants/${rid}`, { interval: 20000 });
  const { data: menuData } = useApi(`/menu/${rid}`);
  const { data: sub, reload: reloadSub } = useApi(`/subscriptions/${rid}`, { interval: 20000 });
  const [flash, setFlash] = useState(location.state || null);
  const [modal, setModal] = useState(null);
  const [busy, setBusy] = useState(null);

  if (loading && !data) return <Spinner />;
  if (error && !data)
    return error.status === 404 ? (
      <>
        <PageHeader title="Restaurant not found" subtitle={`No restaurant uses the ID ${rid}.`} />
        <LinkButton to="/restaurants" variant="secondary">Back to restaurants</LinkButton>
      </>
    ) : (
      <ErrorState error={error} onRetry={reload} />
    );

  const { restaurant: r, draft, history } = data;
  const menu = r.activeMenu;
  const status = r.subscriptionStatus;
  const blocked = status !== 'active';
  const boardShown = r.shownMenu === 'board';

  const setSubscription = async (status) => {
    setBusy('sub');
    try {
      await api.patch(`/restaurants/${r.restaurantId}/subscription`, { status });
      setFlash(null);
    } catch (err) {
      setFlash({ error: err.message });
    } finally {
      setModal(null);
      await refresh();
      setBusy(null);
    }
  };

  const refresh = () => Promise.all([reload(), reloadSub()]);

  const toggleLock = async (nameLocked) => {
    try {
      await api.patch(`/restaurants/${r.restaurantId}`, { nameLocked });
      await reload();
    } catch (err) {
      setFlash({ error: err.message });
    }
  };

  const rollback = async (m) => {
    setBusy(m.id);
    try {
      await api.post(`/restaurants/${r.restaurantId}/menus/${m.id}/publish`);
      setFlash({ published: m.version, rollback: true });
      await reload();
    } catch (err) {
      setFlash({ error: err.message });
    } finally {
      setBusy(null);
    }
  };

  const meta = menu
    ? `${r.restaurantId}  ·  Dedicated display  ·  Digital menu management`
    : `${r.restaurantId}  ·  Subscription: ${SUB_LABEL[status].toLowerCase()}  ·  ${r.displayPath}`;

  return (
    <>
      <PageHeader
        kicker="Restaurant profile"
        title={r.name}
        subtitle={<span className="whitespace-pre">{meta}</span>}
        action={
          <LinkButton to={`/restaurants/${r.restaurantId}/upload`} className="min-w-[220px]">
            {menu ? 'Replace menu image' : 'Upload menu image'}
          </LinkButton>
        }
      />

      {flash?.error && (
        <Banner tone="danger" className="mb-6" onClose={() => setFlash(null)}>{flash.error}</Banner>
      )}
      {flash?.created && (
        <Banner tone="success" className="mb-6" onClose={() => setFlash(null)}>
          Restaurant created. Next, create a login for its manager below.
        </Banner>
      )}
      {flash?.published && (
        <Banner tone="success" className="mb-6" onClose={() => setFlash(null)}>
          {flash.rollback ? 'Rolled back to version' : 'Version'} {flash.published} published.{' '}
          {flash.deliveredTo ? `Pushed to ${flash.deliveredTo} live display${flash.deliveredTo > 1 ? 's' : ''} instantly. ` : ''}
          {boardShown && 'The display is set to show the price board, not this image; change that under “Edit display”. '}
          Display access follows this restaurant’s subscription status.
        </Banner>
      )}
      {blocked && (
        <Banner tone={status === 'expired' ? 'danger' : 'warning'} className="mb-6">
          {
            {
              none: `${r.name} has no plan yet, so its customer display is off.`,
              paused: `${r.name} is deactivated. Its menus are kept, but its customer display is disabled.`,
              expired: `${r.name}’s subscription ended on ${dateUTC(r.subscriptionEndsAt)}. Its customer display is disabled until you renew it.`,
            }[status]
          }
        </Banner>
      )}
      {sub?.request && (
        <Banner tone="info" className="mb-6">
          <span className="flex flex-wrap items-center justify-between gap-3">
            <span>The manager requested the {sub.request.requestedPlan} plan ({durationLabel(sub.request.durationMonths)}).</span>
            <button onClick={() => setModal('approve')} className="font-medium text-brand-300 hover:text-brand-200">Review and approve →</button>
          </span>
        </Banner>
      )}

      {/* Subscription, manager logins, dynamic menu */}
      <div className="mb-6 grid items-start gap-6 lg:grid-cols-2">
        <Card className="px-6 py-7">
          <CardTitle aside={<SubscriptionPill status={status} />}>Subscription</CardTitle>
          <div className="grid gap-6 sm:grid-cols-2">
            <Detail label="Plan">{r.planName || (blocked ? 'No plan' : 'Open-ended (from before plans)')}</Detail>
            <Detail label="Start date">{sub?.subscription ? dateUTC(sub.subscription.startDate) : 'Not set'}</Detail>
            <Detail label="Expiry date">{r.subscriptionEndsAt ? dateUTC(r.subscriptionEndsAt) : 'Not set'}</Detail>
            <Detail label="Time left">{r.subscriptionEndsAt ? timeLeft(r.subscriptionEndsAt) : 'Not set'}</Detail>
          </div>
          <div className="mt-7 flex flex-wrap gap-3">
            <Button disabled={!sub} onClick={() => setModal('activate')}>{sub?.subscription ? 'Renew subscription' : 'Activate a plan'}</Button>
            {status === 'active' && <Button variant="danger" arrow={false} onClick={() => setModal('deactivate')}>Deactivate</Button>}
            {status === 'paused' && (
              <Button variant="secondary" arrow={false} loading={busy === 'sub'} onClick={() => setSubscription('active')}>Reactivate</Button>
            )}
          </div>
        </Card>
        <ManagersCard restaurantId={r.restaurantId} />
      </div>

      <Card className="mb-6 px-6 py-7">
        <CardTitle aside={<StatusDot ok={boardShown && !blocked} label={blocked ? 'Display disabled' : boardShown ? 'On the display' : 'Not on the display'} />}>Price board</CardTitle>
        <div className="grid items-start gap-6 lg:grid-cols-[1.75fr_1fr]">
          {menuData ? <BoardPreview name={r.name} board={toBoard(menuData.menu, r.display, r.background?.url)} /> : <Spinner />}
          <div>
            <div className="space-y-6">
              <Detail label="Menu">{plural(menuData?.menu.categories.length || 0, 'category', 'categories')} · {plural(r.boardItemCount, 'item')}</Detail>
              <Detail label="Background image">
                {r.background ? <a href={r.background.url} target="_blank" rel="noreferrer" className="text-brand-300 hover:text-brand-200">{r.background.originalName || 'View image'}</a> : 'None'}
              </Detail>
              <Detail label="Last menu change">{r.lastMenuUpdate ? dateTimeUTC(r.lastMenuUpdate) : 'None yet'}</Detail>
            </div>
            <div className="mt-7 space-y-3">
              <LinkButton to={`/restaurants/${r.restaurantId}/menu`} variant="soft" full>Edit menu & prices</LinkButton>
              <LinkButton to={`/restaurants/${r.restaurantId}/display`} variant="secondary" full>Edit display</LinkButton>
            </div>
          </div>
        </div>
      </Card>
      {draft && (
        <Banner tone="info" className="mb-6">
          <span className="flex flex-wrap items-center justify-between gap-3">
            <span>Draft version {draft.version} ({draft.originalName}) is uploaded but not yet visible on the display.</span>
            <Link to={`/restaurants/${r.restaurantId}/upload`} className="font-medium text-brand-300 hover:text-brand-200">
              Review and publish →
            </Link>
          </span>
        </Banner>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[1.75fr_1fr]">
        {menu ? (
          <Card className="px-6 py-7">
            <CardTitle aside={<StatusDot ok label={`Published · v${menu.version}`} />}>Menu image</CardTitle>
            <MenuImage menu={menu} />
            <div className="mt-4 flex flex-wrap justify-between gap-2 text-[14px]">
              <span className="text-cream">{menu.originalName}</span>
              <span className="text-muted">{fileMeta(menu)}</span>
            </div>
          </Card>
        ) : (
          <Card className="grid min-h-[488px] place-items-center px-8 py-12 text-center">
            <div className="max-w-[400px]">
              <ImageIcon className="mx-auto size-6 text-muted" strokeWidth={1.5} />
              <h2 className="mt-5 text-[26px] font-semibold text-cream">Optional: a menu image</h2>
              <p className="mt-5 text-[15px] leading-relaxed text-muted">
                Instead of the price board, a finished landscape picture can be shown on the restaurant’s screen.
              </p>
              <LinkButton to={`/restaurants/${r.restaurantId}/upload`} className="mx-auto mt-6 w-[260px]">
                Upload menu image
              </LinkButton>
            </div>
          </Card>
        )}

        <Card className="px-6 py-7">
          <CardTitle>{menu ? 'Display & publication' : 'Restaurant information'}</CardTitle>
          <div className="space-y-6">
            <Detail label="Restaurant ID" upper={!!menu}>{r.restaurantId}</Detail>
            {menu ? (
              <Detail label="Display address" upper>{r.displayPath}</Detail>
            ) : (
              <Detail label="Subscription">{SUB_LABEL[status]}</Detail>
            )}
            {menu ? (
              <Detail label="Last menu update" upper>{dateTimeUTC(r.lastMenuUpdate)}</Detail>
            ) : (
              <Detail label="Display address">{r.displayPath}</Detail>
            )}
            {menu ? (
              <Detail label="Cloud object key" upper>
                <span className="text-[14px]">{menu.storageKey}</span>
              </Detail>
            ) : (
              <Detail label="Screens connected">{data.connectedDisplays}</Detail>
            )}
            {menu && (
              <Detail label="Delivery" upper>
                Live push (SSE) · polling fallback
                <span className="mt-1 block text-[12px] text-muted">
                  {data.connectedDisplays} screen{data.connectedDisplays === 1 ? '' : 's'} connected now
                </span>
              </Detail>
            )}
          </div>
          <LinkButton href={r.displayPath} target="_blank" rel="noreferrer" variant={menu ? 'primary' : 'secondary'} full className="mt-7">
            Open restaurant display
          </LinkButton>
        </Card>
      </div>

      <Card className="mt-6 bg-ink-700 px-5 py-5">
        <p className="text-[15px] font-semibold text-cream">One update. One restaurant.</p>
        <p className="mt-1.5 text-[14px] text-muted">
          {r.restaurantId} keeps its dedicated address. Its updates never change any other restaurant’s display.
        </p>
      </Card>

      {/* Management */}
      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[1.75fr_1fr]">
        <Card className="px-6 py-7">
          <CardTitle>Image versions</CardTitle>
          {history.length ? (
            <div className="divide-y divide-line/60">
              {history.map((m) => (
                <div key={m.id} className="flex items-center gap-4 py-3">
                  <img src={cld(m.imageUrl, 240)} alt="" className="aspect-video w-24 rounded-md bg-media object-contain ring-1 ring-line" />
                  <div className="min-w-0 flex-1">
                    <p className="text-[14px] font-medium text-cream">
                      Version {m.version} <span className="font-normal text-muted">· {m.originalName}</span>
                    </p>
                    <p className="mt-1 text-[12px] text-muted">Published {dateTimeUTC(m.publishedAt)}</p>
                  </div>
                  {m.status === 'active' ? (
                    <StatusDot ok label="Live" />
                  ) : (
                    <button
                      onClick={() => rollback(m)}
                      disabled={busy === m.id}
                      className="text-[13px] text-brand-300 hover:text-brand-200 disabled:opacity-50"
                    >
                      {busy === m.id ? 'Publishing…' : 'Restore this version'}
                    </button>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-[14px] text-muted">No published versions yet.</p>
          )}
        </Card>

        <Card className="px-6 py-7">
          <CardTitle>Manage restaurant</CardTitle>
          <div className="space-y-3">
            <div className="pb-3">
              <Toggle label="Lock the restaurant name" hint="The manager can’t change it." checked={r.nameLocked} onChange={toggleLock} />
            </div>
            <button
              onClick={() => setModal('rename')}
              className="flex h-11 w-full items-center gap-3 rounded-lg px-4 text-[14px] text-muted ring-1 ring-inset ring-line hover:bg-ink-700 hover:text-cream"
            >
              <Pencil className="size-4" /> Rename restaurant
            </button>
            <button
              onClick={() => setModal('delete')}
              className="flex h-11 w-full items-center gap-3 rounded-lg px-4 text-[14px] text-bad/80 ring-1 ring-inset ring-line hover:bg-bad-bg hover:text-bad"
            >
              <Trash2 className="size-4" /> Delete restaurant
            </button>
          </div>
          <p className="mt-5 text-[12px] text-faint">Created {dateTimeUTC(r.createdAt)}</p>
        </Card>
      </div>

      <Card className="mt-6 px-6 py-7">
        <CardTitle>Subscription history</CardTitle>
        {sub ? <SubscriptionHistory history={sub.history} onPayment={(s) => setModal({ payment: s })} /> : <Spinner />}
      </Card>

      {(modal === 'activate' || (modal === 'approve' && sub?.request)) && (
        <ActivateModal
          row={sub}
          approve={modal === 'approve'}
          onClose={() => setModal(null)}
          onDone={() => {
            setModal(null);
            setFlash(null);
            refresh();
          }}
        />
      )}
      {modal?.payment && (
        <PaymentModal
          subscription={modal.payment}
          onClose={() => setModal(null)}
          onDone={() => {
            setModal(null);
            refresh();
          }}
        />
      )}
      <ConfirmDeactivate
        restaurant={r}
        open={modal === 'deactivate'}
        loading={busy === 'sub'}
        onCancel={() => setModal(null)}
        onConfirm={() => setSubscription('paused')}
      />
      {modal === 'rename' && <RenameModal restaurant={r} open onClose={() => setModal(null)} onSaved={reload} />}
      {modal === 'delete' && <DeleteModal restaurant={r} open onClose={() => setModal(null)} />}
    </>
  );
}

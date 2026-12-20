import { useRef, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { Banner, Button, Card, ConfirmModal, ErrorState, Field, LinkButton, Modal, PageHeader, Spinner, Toggle } from '../../components/ui';
import { api } from '../../lib/api';
import { CURRENCY, money, plural } from '../../lib/format';
import { useApi } from '../../lib/useApi';
import { useRestaurantId } from '../../lib/useRestaurantId';

/** Click the price, type the new one, press Enter (or click away). Escape cancels. */
function PriceCell({ item, onSave }) {
  const [value, setValue] = useState(null); // null: not editing
  const [busy, setBusy] = useState(false);
  const cancelled = useRef(false);

  const save = async () => {
    if (cancelled.current || busy) return;
    const price = Number(value);
    if (value.trim() === '' || price === item.price) return setValue(null);
    setBusy(true);
    const ok = await onSave({ price });
    setBusy(false);
    if (ok) setValue(null); // on an error the typed price stays, so it can be corrected
  };

  if (value === null)
    return (
      <button
        onClick={() => {
          cancelled.current = false;
          setValue(String(item.price));
        }}
        aria-label={`Change price of ${item.name}, now ${money(item.price)}`}
        className="group inline-flex items-center gap-2 rounded-lg px-3 py-1.5 font-display text-[16px] font-medium tabular-nums text-brand-300 ring-1 ring-inset ring-transparent transition-colors hover:bg-ink-700 hover:ring-line"
      >
        {money(item.price)}
        <Pencil className="size-3.5 text-faint group-hover:text-brand-300" />
      </button>
    );
  return (
    <input
      className="input h-10 w-[130px] px-3 text-right tabular-nums"
      type="number"
      min="0"
      step="any"
      aria-label={`New price of ${item.name}`}
      value={value}
      disabled={busy}
      autoFocus
      onFocus={(e) => e.target.select()}
      onChange={(e) => setValue(e.target.value)}
      onBlur={save}
      onKeyDown={(e) => {
        if (e.key === 'Enter') save();
        if (e.key === 'Escape') {
          cancelled.current = true;
          setValue(null);
        }
      }}
    />
  );
}

function ItemModal({ item, categories, onClose, onSubmit }) {
  const [form, setForm] = useState({
    name: item.name || '',
    description: item.description || '',
    price: item.price ?? '',
    categoryId: item.categoryId,
    available: item.available !== false,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await onSubmit({ ...form, price: form.price === '' ? null : Number(form.price) });
      onClose();
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  };
  return (
    <Modal open onClose={onClose}>
      <form onSubmit={submit}>
        <h2 className="text-[24px] font-semibold text-cream">{item.id ? 'Edit item' : 'Add item'}</h2>
        {error && <Banner tone="danger" className="mt-5">{error.message}</Banner>}
        <div className="mt-6 space-y-5">
          <Field label="Item name">
            <input className="input" value={form.name} onChange={set('name')} maxLength={80} required autoFocus />
          </Field>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label={`Price (${CURRENCY})`}>
              <input className="input" type="number" min="0" step="any" value={form.price} onChange={set('price')} required />
            </Field>
            <Field label="Category">
              <select className="input" value={form.categoryId} onChange={set('categoryId')}>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </Field>
          </div>
          <Field label="Description (optional)">
            <textarea className="input h-24 resize-none py-3" value={form.description} onChange={set('description')} maxLength={240} />
          </Field>
          <Toggle label="Available" hint="Switch off when it is sold out." checked={form.available} onChange={(available) => setForm((f) => ({ ...f, available }))} />
        </div>
        <div className="mt-7 grid grid-cols-2 gap-4">
          <Button type="submit" loading={busy}>{item.id ? 'Save item' : 'Add item'}</Button>
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
        </div>
      </form>
    </Modal>
  );
}

function CategoryModal({ category, onClose, onSubmit }) {
  const [name, setName] = useState(category.name || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await onSubmit({ name });
      onClose();
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  };
  return (
    <Modal open onClose={onClose}>
      <form onSubmit={submit}>
        <h2 className="text-[24px] font-semibold text-cream">{category.id ? 'Rename category' : 'Add category'}</h2>
        {error && <Banner tone="danger" className="mt-5">{error.message}</Banner>}
        <div className="mt-6">
          <Field label="Category name">
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Fast Food" maxLength={60} required autoFocus />
          </Field>
        </div>
        <div className="mt-7 grid grid-cols-2 gap-4">
          <Button type="submit" loading={busy} disabled={!name.trim()}>{category.id ? 'Save name' : 'Add category'}</Button>
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
        </div>
      </form>
    </Modal>
  );
}

function IconButton({ label, icon: Icon, danger, ...props }) {
  return (
    <button
      aria-label={label}
      title={label}
      className={`grid size-9 place-items-center rounded-lg text-faint transition-colors ${danger ? 'hover:bg-bad-bg hover:text-bad' : 'hover:bg-ink-700 hover:text-cream'}`}
      {...props}
    >
      <Icon className="size-4" />
    </button>
  );
}

/** Categories, items and prices. Every change is on the customer display a moment later. */
export default function MenuEditor() {
  const { restaurantId, admin, query } = useRestaurantId();
  const { data, error, reload, setData } = useApi(`/menu/${restaurantId}`);
  const { data: detail, reload: reloadDetail } = useApi(`/restaurants/${restaurantId}`);
  const [modal, setModal] = useState(null); // { type, value }
  const [problem, setProblem] = useState(null);

  if (error && !data) return <ErrorState error={error} onRetry={reload} />;
  if (!data || !detail) return <Spinner />;
  const { categories, items } = data.menu;
  const r = detail.restaurant;

  /** Every change answers with the whole updated menu. */
  const run = async (method, path, body) => {
    const res = await api[method](`/menu${path}${query}`, body);
    setData(res);
    setProblem(null);
    reloadDetail();
  };
  /** For inline controls, which have no dialog to show an error in. */
  const quick = (...args) =>
    run(...args).then(
      () => true,
      (err) => {
        setProblem(err);
        return false;
      },
    );
  const close = () => setModal(null);

  return (
    <>
      <PageHeader
        kicker={admin ? r.name : 'Your menu'}
        title="Menu & prices"
        subtitle={`${plural(categories.length, 'category', 'categories')} · ${plural(items.length, 'item')}`}
        action={
          <div className="flex flex-wrap gap-3">
            {admin && <LinkButton to={`/restaurants/${restaurantId}`} variant="secondary" arrow={false}>Back to restaurant</LinkButton>}
            <Button onClick={() => setModal({ type: 'category', value: {} })}>Add category</Button>
          </div>
        }
      />
      {problem && <Banner tone="danger" className="mb-6" onClose={() => setProblem(null)}>{problem.message}</Banner>}
      {items.length > 0 && r.shownMenu === 'image' && (
        <Banner tone="warning" className="mb-6" title="The display is showing the uploaded menu image">
          <span className="flex flex-wrap items-center justify-between gap-4">
            Switch it to the price board to show these items to your guests.
            <LinkButton to={admin ? `/restaurants/${restaurantId}/display` : '/manager/display'} className="h-9 text-[14px]">Display settings</LinkButton>
          </span>
        </Banner>
      )}

      {!categories.length && (
        <Card className="px-6 py-14 text-center">
          <h2 className="text-[26px] font-semibold text-cream">Start with a category</h2>
          <p className="mx-auto mt-4 max-w-[440px] text-[15px] leading-relaxed text-muted">
            Group your dishes the way guests look for them, for example Fast Food and Beverages. Then add items with prices.
          </p>
        </Card>
      )}

      <div className="space-y-6">
        {categories.map((c) => {
          const own = items.filter((i) => i.categoryId === c.id);
          return (
            <Card key={c.id} className="overflow-hidden">
              <div className="flex flex-wrap items-center gap-2 border-b border-line px-6 py-4">
                <h2 className="mr-2 min-w-0 text-[20px] font-bold text-flame [overflow-wrap:anywhere]">{c.name}</h2>
                <span className="text-[13px] text-faint">{plural(own.length, 'item')}</span>
                <span className="ml-auto flex items-center gap-1">
                  <IconButton label={`Rename ${c.name}`} icon={Pencil} onClick={() => setModal({ type: 'category', value: c })} />
                  <IconButton label={`Delete ${c.name}`} icon={Trash2} danger onClick={() => setModal({ type: 'deleteCategory', value: c, count: own.length })} />
                  <button
                    onClick={() => setModal({ type: 'item', value: { categoryId: c.id } })}
                    className="ml-2 inline-flex h-9 items-center gap-2 rounded-lg bg-brand-500/10 px-3 text-[14px] font-medium text-brand-300 ring-1 ring-inset ring-brand-500/40 hover:bg-brand-500 hover:text-on-brand"
                  >
                    <Plus className="size-4" /> Add item
                  </button>
                </span>
              </div>
              {own.length ? (
                <ul className="divide-y divide-line/60">
                  {own.map((i) => (
                    <li key={i.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-6 py-4">
                      <div className={`min-w-[180px] flex-1 ${i.available ? '' : 'opacity-60'}`}>
                        <p className="item-name [overflow-wrap:anywhere]">{i.name}</p>
                        {i.description && <p className="mt-1 text-[13px] leading-relaxed text-muted [overflow-wrap:anywhere]">{i.description}</p>}
                      </div>
                      <PriceCell item={i} onSave={(body) => quick('put', `/items/${i.id}`, body)} />
                      <button
                        onClick={() => quick('put', `/items/${i.id}`, { available: !i.available })}
                        title={i.available ? 'Click to mark as sold out' : 'Click to mark as available'}
                        className={`h-8 w-[96px] rounded-full text-[12px] font-medium ring-1 ring-inset ${i.available ? 'bg-ok-bg text-ok ring-ok-ring' : 'bg-ink-700 text-muted ring-line'}`}
                      >
                        {i.available ? 'Available' : 'Sold out'}
                      </button>
                      <span className="flex">
                        <IconButton label={`Edit ${i.name}`} icon={Pencil} onClick={() => setModal({ type: 'item', value: i })} />
                        <IconButton label={`Delete ${i.name}`} icon={Trash2} danger onClick={() => setModal({ type: 'deleteItem', value: i })} />
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="px-6 py-6 text-[14px] text-muted">No items yet. Guests see this category once it has one.</p>
              )}
            </Card>
          );
        })}
      </div>

      {modal?.type === 'category' && (
        <CategoryModal
          category={modal.value}
          onClose={close}
          onSubmit={(body) => (modal.value.id ? run('put', `/categories/${modal.value.id}`, body) : run('post', '/categories', body))}
        />
      )}
      {modal?.type === 'item' && (
        <ItemModal
          item={modal.value}
          categories={categories}
          onClose={close}
          onSubmit={(body) => (modal.value.id ? run('put', `/items/${modal.value.id}`, body) : run('post', '/items', body))}
        />
      )}
      {modal?.type === 'deleteItem' && (
        <ConfirmModal title={`Delete ${modal.value.name}?`} confirmLabel="Delete item" onClose={close} onConfirm={() => run('del', `/items/${modal.value.id}`)}>
          It disappears from the customer display right away. If it is only sold out for now, mark it as sold out instead.
        </ConfirmModal>
      )}
      {modal?.type === 'deleteCategory' && (
        <ConfirmModal title={`Delete ${modal.value.name}?`} confirmLabel="Delete category" onClose={close} onConfirm={() => run('del', `/categories/${modal.value.id}`)}>
          {modal.count ? `This also deletes the ${plural(modal.count, 'item')} in it.` : 'This category is empty.'}
        </ConfirmModal>
      )}
    </>
  );
}

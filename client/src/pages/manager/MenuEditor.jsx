import { useEffect, useRef, useState } from 'react';
import { ImagePlus, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { Banner, Button, Card, ConfirmModal, ErrorState, Field, LinkButton, Modal, PageHeader, Spinner, Toggle } from '../../components/ui';
import { api, uploadItemPhoto } from '../../lib/api';
import { CURRENCY, money, plural } from '../../lib/format';
import { IMAGE_MAX_BYTES, IMAGE_TYPES, shrinkImage } from '../../lib/image';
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
        className="group inline-flex items-center gap-2 -ml-2 rounded-lg px-2 py-1 text-[16px] font-semibold tabular-nums text-brand-300 ring ring-inset ring-transparent transition-colors hover:bg-ink-700 hover:ring-line"
      >
        {money(item.price)}
        <Pencil className="size-3.5 text-faint group-hover:text-brand-300" />
      </button>
    );
  return (
    <input
      className="input h-9 w-[130px] tabular-nums"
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

/** Photo of a dish: `url` is what is shown now, `onPick` gets a checked file, `onRemove` clears it. */
function PhotoPicker({ url, onPick, onRemove }) {
  const input = useRef(null);
  const [problem, setProblem] = useState(null);
  const choose = (file) => {
    if (!file) return;
    if (!IMAGE_TYPES.includes(file.type)) return setProblem('Choose a PNG, JPG or WebP image.');
    if (file.size > IMAGE_MAX_BYTES) return setProblem('The image must be 10 MB or smaller.');
    setProblem(null);
    onPick(file);
  };
  return (
    <div>
      <p className="mb-2.5 text-[14px] text-cream">Photo (optional)</p>
      <div
        className="flex items-center gap-4"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          choose(e.dataTransfer.files?.[0]);
        }}
      >
        <button
          type="button"
          onClick={() => input.current.click()}
          aria-label={url ? 'Replace photo' : 'Add photo'}
          className="grid size-24 shrink-0 place-items-center overflow-hidden rounded-lg bg-ink-900 text-faint ring ring-inset ring-line-strong transition-colors hover:text-brand-300 hover:ring-brand-500"
        >
          {url ? <img src={url} alt="" className="size-full object-cover" /> : <ImagePlus className="size-6" strokeWidth={1.5} />}
        </button>
        <div className="text-[13px]">
          <p className="flex gap-4">
            <button type="button" className="font-medium text-brand-300 hover:text-brand-200" onClick={() => input.current.click()}>
              {url ? 'Replace' : 'Choose photo'}
            </button>
            {url && <button type="button" className="text-muted hover:text-bad" onClick={onRemove}>Remove photo</button>}
          </p>
          <p className="mt-1.5 text-[12px] text-faint">PNG, JPG or WebP, up to 10 MB. Guests see it as a square.</p>
          {problem && <p role="alert" className="mt-1.5 text-[12px] text-bad">{problem}</p>}
        </div>
      </div>
      <input
        ref={input}
        type="file"
        accept={IMAGE_TYPES.join(',')}
        className="sr-only"
        tabIndex={-1}
        aria-label="Item photo file"
        onChange={(e) => {
          choose(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
    </div>
  );
}

/** onSave(id, fields) answers with the item's ID; onPhoto(id, file or null) sets or removes the photo. */
function ItemModal({ item, categories, onClose, onSave, onPhoto }) {
  const [form, setForm] = useState({
    name: item.name || '',
    description: item.description || '',
    price: item.price ?? '',
    categoryId: item.categoryId,
    available: item.available !== false,
  });
  const [id, setId] = useState(item.id);
  const [photo, setPhoto] = useState(undefined); // undefined: unchanged, null: remove, { file, url }: new
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  useEffect(() => () => photo?.url && URL.revokeObjectURL(photo.url), [photo]);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    let saved = false;
    try {
      const savedId = await onSave(id, { ...form, price: form.price === '' ? null : Number(form.price) });
      saved = true;
      setId(savedId); // if the photo fails, trying again must not add the item twice
      if (photo !== undefined) await onPhoto(savedId, photo?.file || null);
      onClose();
    } catch (err) {
      setError(saved ? `The item is saved, but its photo is not. ${err.message}` : err.message);
      setBusy(false);
    }
  };
  return (
    <Modal open onClose={onClose}>
      <form onSubmit={submit}>
        <h2 className="text-[20px] text-cream">{item.id ? 'Edit item' : 'Add item'}</h2>
        {error && <Banner tone="danger" className="mt-5">{error}</Banner>}
        <div className="mt-6 space-y-5">
          <PhotoPicker
            url={photo === undefined ? item.imageUrl : photo?.url}
            onPick={(file) => setPhoto({ file, url: URL.createObjectURL(file) })}
            onRemove={() => setPhoto(item.imageUrl ? null : undefined)}
          />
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
        <h2 className="text-[20px] text-cream">{category.id ? 'Rename category' : 'Add category'}</h2>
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
      className={`grid size-8 shrink-0 place-items-center rounded-lg transition-colors ${danger ? 'text-bad hover:bg-bad-bg' : 'text-muted hover:bg-ink-600 hover:text-cream'}`}
      {...props}
    >
      <Icon className="size-4" strokeWidth={1.6} />
    </button>
  );
}

/** Small outlined button with an icon, as on the item cards. */
function MiniButton({ icon: Icon, danger, children, ...props }) {
  return (
    <button
      className={`inline-flex h-8 items-center gap-2 rounded-lg px-2.5 text-[12px] font-medium ring ring-inset transition-colors ${
        danger ? 'text-bad ring-bad-ring hover:bg-bad-bg' : 'bg-ink-800 text-cream ring-line-strong hover:bg-ink-600'
      }`}
      {...props}
    >
      <Icon className="size-3.5" strokeWidth={1.6} />
      {children}
    </button>
  );
}

function SearchBox({ label, value, onChange }) {
  return (
    <div className="relative">
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint" strokeWidth={1.6} />
      <input type="search" className="input h-10 pl-9" placeholder={`${label}…`} aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

function ItemCard({ item, category, onEdit, onDelete, onPrice, onAvailable }) {
  const dim = item.available ? '' : 'opacity-55';
  return (
    <li className="flex gap-4 rounded-xl bg-ink-900/60 p-4 ring ring-inset ring-line">
      <button
        onClick={onEdit}
        aria-label={`${item.imageUrl ? 'Change' : 'Add'} photo of ${item.name}`}
        className={`grid size-20 shrink-0 place-items-center overflow-hidden rounded-lg bg-ink-700 text-faint transition-colors hover:text-brand-300 ${dim}`}
      >
        {item.imageUrl ? <img src={item.imageUrl} alt="" loading="lazy" className="size-full object-cover" /> : <ImagePlus className="size-5" strokeWidth={1.4} />}
      </button>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
          <div className={`min-w-[140px] flex-1 ${dim}`}>
            <p className="item-name [overflow-wrap:anywhere]">{item.name}</p>
            {category && <p className="mt-0.5 text-[12px] text-faint">{category}</p>}
            {item.description && <p className="mt-1 text-[13px] leading-relaxed text-muted [overflow-wrap:anywhere]">{item.description}</p>}
          </div>
          <span className="flex gap-2">
            <MiniButton icon={Pencil} aria-label={`Edit ${item.name}`} onClick={onEdit}>Edit</MiniButton>
            <MiniButton icon={Trash2} danger aria-label={`Delete ${item.name}`} onClick={onDelete}>Delete</MiniButton>
          </span>
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
          <PriceCell item={item} onSave={onPrice} />
          <button
            onClick={onAvailable}
            title={item.available ? 'Click to mark as sold out' : 'Click to mark as available'}
            className={`inline-flex h-7 items-center gap-2 rounded-md px-2.5 text-[12px] font-medium ring ring-inset ${item.available ? 'bg-ok-bg text-ok ring-ok-ring' : 'bg-ink-700 text-muted ring-line-strong'}`}
          >
            <span className={`size-1.5 rounded-full ${item.available ? 'bg-ok' : 'bg-faint'}`} />
            {item.available ? 'Available' : 'Sold out'}
          </button>
        </div>
      </div>
    </li>
  );
}

const has = (text, q) => text.toLowerCase().includes(q.trim().toLowerCase());

/** Categories on the left, the chosen category's items on the right. Every change is on the customer display a moment later. */
export default function MenuEditor() {
  const { restaurantId, admin, query } = useRestaurantId();
  const { data, error, reload, setData } = useApi(`/menu/${restaurantId}`);
  const { data: detail, reload: reloadDetail } = useApi(`/restaurants/${restaurantId}`);
  const [modal, setModal] = useState(null); // { type, value }
  const [problem, setProblem] = useState(null);
  const [chosen, setChosen] = useState(null); // category ID
  const [findCategory, setFindCategory] = useState('');
  const [findItem, setFindItem] = useState('');
  const [filter, setFilter] = useState('all');

  if (error && !data) return <ErrorState error={error} onRetry={reload} />;
  if (!data || !detail) return <Spinner />;
  const { categories, items } = data.menu;
  const r = detail.restaurant;

  const current = categories.find((c) => c.id === chosen) || categories[0];
  const searching = findItem.trim() !== '';
  // A search looks through the whole menu, not only the chosen category.
  const scope = searching ? items.filter((i) => has(`${i.name} ${i.description}`, findItem)) : items.filter((i) => i.categoryId === current?.id);
  const shown = scope.filter((i) => filter === 'all' || i.available === (filter === 'available'));
  const nameOf = (id) => categories.find((c) => c.id === id)?.name;

  /** Every change answers with the whole updated menu. */
  const applied = (res) => {
    setData({ menu: res.menu });
    setProblem(null);
    reloadDetail();
    return res;
  };
  const run = async (method, path, body) => applied(await api[method](`/menu${path}${query}`, body));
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
  const choose = (id) => {
    setChosen(id);
    setFindItem('');
  };

  return (
    <>
      <PageHeader
        kicker={admin ? r.name : 'Your menu'}
        title="Menu & prices"
        subtitle={`${plural(categories.length, 'category', 'categories')} · ${plural(items.length, 'item')}`}
        action={
          <div className="flex flex-wrap gap-3">
            {admin && <LinkButton to={`/restaurants/${restaurantId}`} variant="secondary" arrow={false}>Back to restaurant</LinkButton>}
            <Button arrow={false} onClick={() => setModal({ type: 'category', value: {} })}>Add category</Button>
          </div>
        }
      />
      {problem && <Banner tone="danger" className="mb-6" onClose={() => setProblem(null)}>{problem.message}</Banner>}
      {items.length > 0 && r.shownMenu === 'image' && (
        <Banner tone="warning" className="mb-6" title="The display is showing the uploaded menu image">
          <span className="flex flex-wrap items-center justify-between gap-4">
            Switch it to the price board to show these items to your guests.
            <LinkButton to={admin ? `/restaurants/${restaurantId}/display` : '/manager/display'} className="h-9">Display settings</LinkButton>
          </span>
        </Banner>
      )}

      {!current ? (
        <Card className="px-6 py-14 text-center">
          <h2 className="text-[22px] text-cream">Start with a category</h2>
          <p className="mx-auto mt-3 max-w-[440px] text-[14px] leading-relaxed text-muted">
            Group your dishes the way guests look for them, for example Fast Food and Beverages. Then add items with photos and prices.
          </p>
        </Card>
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(280px,2fr)_3fr]">
          <Card className="p-4 lg:sticky lg:top-[92px]">
            <h2 className="px-2 pb-3 pt-1 text-[17px] text-cream">Categories</h2>
            <SearchBox label="Search categories" value={findCategory} onChange={setFindCategory} />
            <ul className="mt-3 max-h-[260px] space-y-1 overflow-y-auto lg:max-h-[calc(100vh-260px)]">
              {categories
                .filter((c) => has(c.name, findCategory))
                .map((c) => {
                  const count = items.filter((i) => i.categoryId === c.id).length;
                  const active = !searching && c.id === current.id;
                  return (
                    <li key={c.id} className={`flex items-center gap-1 rounded-lg pr-2 transition-colors ${active ? 'bg-ink-700' : 'hover:bg-ink-700/50'}`}>
                      <button aria-current={active || undefined} onClick={() => choose(c.id)} className="min-w-0 flex-1 px-3 py-3 text-left">
                        <span className={`block text-[14px] font-medium [overflow-wrap:anywhere] ${active ? 'text-brand-300' : 'text-cream'}`}>{c.name}</span>
                        <span className="mt-0.5 block text-[12px] text-muted">{plural(count, 'item')}</span>
                      </button>
                      <IconButton label={`Rename ${c.name}`} icon={Pencil} onClick={() => setModal({ type: 'category', value: c })} />
                      <IconButton label={`Delete ${c.name}`} icon={Trash2} danger onClick={() => setModal({ type: 'deleteCategory', value: c, count })} />
                    </li>
                  );
                })}
            </ul>
          </Card>

          <Card className="p-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0">
                <h2 className="text-[17px] text-cream [overflow-wrap:anywhere]">{searching ? 'Search results' : current.name}</h2>
                <p className="mt-1 text-[13px] text-muted">{plural(shown.length, 'item')}</p>
              </div>
              <button
                onClick={() => setModal({ type: 'item', value: { categoryId: current.id } })}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-brand-500 px-4 text-[14px] font-medium text-on-brand transition-colors hover:bg-brand-400"
              >
                <Plus className="size-4" strokeWidth={1.8} /> Add item
              </button>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_150px]">
              <SearchBox label="Search the menu" value={findItem} onChange={setFindItem} />
              <select className="input h-10" aria-label="Show items" value={filter} onChange={(e) => setFilter(e.target.value)}>
                <option value="all">All items</option>
                <option value="available">Available</option>
                <option value="soldout">Sold out</option>
              </select>
            </div>
            {shown.length ? (
              <ul className="mt-4 space-y-3">
                {shown.map((i) => (
                  <ItemCard
                    key={i.id}
                    item={i}
                    category={searching ? nameOf(i.categoryId) : null}
                    onEdit={() => setModal({ type: 'item', value: i })}
                    onDelete={() => setModal({ type: 'deleteItem', value: i })}
                    onPrice={(body) => quick('put', `/items/${i.id}`, body)}
                    onAvailable={() => quick('put', `/items/${i.id}`, { available: !i.available })}
                  />
                ))}
              </ul>
            ) : (
              <p className="py-12 text-center text-[14px] text-muted">
                {searching || scope.length ? 'No items match.' : 'No items yet. Guests see this category once it has one.'}
              </p>
            )}
          </Card>
        </div>
      )}

      {modal?.type === 'category' && (
        <CategoryModal
          category={modal.value}
          onClose={close}
          onSubmit={async (body) => {
            if (modal.value.id) return run('put', `/categories/${modal.value.id}`, body);
            const { menu } = await run('post', '/categories', body);
            setFindCategory('');
            choose(menu.categories.at(-1).id); // new categories are added at the end
          }}
        />
      )}
      {modal?.type === 'item' && (
        <ItemModal
          item={modal.value}
          categories={categories}
          onClose={close}
          onSave={async (id, body) => (id ? run('put', `/items/${id}`, body).then(() => id) : (await run('post', '/items', body)).itemId)}
          onPhoto={async (id, file) =>
            file ? applied(await uploadItemPhoto(restaurantId, id, await shrinkImage(file))) : run('del', `/items/${id}/image`)
          }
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

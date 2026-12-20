import { useEffect, useRef, useState } from 'react';
import { Banner, Button, Card, CardTitle, ErrorState, Field, LinkButton, PageHeader, Spinner, Toggle } from '../../components/ui';
import { BoardPreview, toBoard } from '../../components/MenuBoard';
import { api, uploadBackground } from '../../lib/api';
import { bytes, cld } from '../../lib/format';
import { useApi } from '../../lib/useApi';
import { useRestaurantId } from '../../lib/useRestaurantId';

const MAX = 10 * 1024 * 1024;
const TYPES = ['image/png', 'image/jpeg', 'image/webp'];

const MODES = [
  ['board', 'Price board', 'Items and prices from your menu, always up to date.'],
  ['image', 'Menu image', 'The uploaded menu picture.'],
];

function Editor({ initial, menu, admin }) {
  const [saved, setSaved] = useState(initial);
  const [name, setName] = useState(initial.name);
  const [display, setDisplay] = useState(initial.display);
  const [picked, setPicked] = useState(null); // { file, url }: chosen, not uploaded yet
  const [removed, setRemoved] = useState(false);
  const [progress, setProgress] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null); // { tone, text }
  const input = useRef(null);
  useEffect(() => () => picked && URL.revokeObjectURL(picked.url), [picked]);

  const locked = saved.nameLocked && !admin;
  const background = picked?.url || (removed ? null : saved.background?.url);
  const changedDisplay = Object.fromEntries(Object.entries(display).filter(([k, v]) => v !== saved.display[k]));
  const dirty = name.trim() !== saved.name || Object.keys(changedDisplay).length > 0 || !!picked || removed;
  const set = (k) => (v) => setDisplay((d) => ({ ...d, [k]: v }));

  const choose = (file) => {
    if (!file) return;
    if (!TYPES.includes(file.type) || file.size > MAX) {
      setMessage({ tone: 'danger', text: `${file.name} (${bytes(file.size)}) can’t be used. Choose a PNG, JPG or WebP image up to 10 MB.` });
      return;
    }
    setMessage(null);
    setRemoved(false);
    setPicked({ file, url: URL.createObjectURL(file) });
  };

  const save = async () => {
    setBusy(true);
    setMessage(null);
    // Each step keeps what it saved, so after an error only the rest is sent again.
    let current = saved;
    const keep = (res) => setSaved((current = res.restaurant));
    try {
      const profile = { ...(name.trim() !== saved.name && { name }), ...(Object.keys(changedDisplay).length && { display: changedDisplay }) };
      if (Object.keys(profile).length) keep(await api.put(`/restaurants/${saved.restaurantId}`, profile));
      if (picked) {
        setProgress(0);
        keep(await uploadBackground(saved.restaurantId, picked.file, setProgress));
        setPicked(null);
      } else if (removed) {
        keep(await api.del(`/restaurants/${saved.restaurantId}/background`));
        setRemoved(false);
      }
      setName(current.name);
      setDisplay(current.display);
      setMessage({ tone: 'success', text: 'Saved. Connected screens have been updated.' });
    } catch (err) {
      setMessage({ tone: 'danger', text: err.message });
    } finally {
      setBusy(false);
      setProgress(null);
    }
  };

  const discard = () => {
    setName(saved.name);
    setDisplay(saved.display);
    setPicked(null);
    setRemoved(false);
    setMessage(null);
  };

  const showsImage = saved.activeMenu && (display.mode === 'image' || !menu.items.length);

  return (
    <>
      <PageHeader
        kicker={admin ? saved.name : 'How guests see you'}
        title="Profile & display"
        subtitle={`${saved.restaurantId} · ${saved.displayPath}`}
        action={
          <div className="flex flex-wrap gap-3">
            {admin && <LinkButton to={`/restaurants/${saved.restaurantId}`} variant="secondary" arrow={false}>Back to restaurant</LinkButton>}
            <LinkButton href={saved.displayPath} target="_blank" rel="noreferrer" variant="secondary">Open display</LinkButton>
          </div>
        }
      />
      {message && <Banner tone={message.tone} className="mb-6" onClose={() => setMessage(null)}>{message.text}</Banner>}

      <div className="grid items-start gap-6 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-6 lg:sticky lg:top-[100px]">
          <Card className="px-6 py-7">
            <CardTitle aside={<span className="text-[13px] text-muted">{dirty ? 'Not saved yet' : 'As guests see it'}</span>}>Preview</CardTitle>
            {showsImage ? (
              <img src={cld(saved.activeMenu.imageUrl, 1400)} alt="Published menu" className="aspect-video w-full rounded-lg bg-media object-contain ring-1 ring-line" />
            ) : (
              <BoardPreview name={name || saved.name} board={toBoard(menu, display, background)} />
            )}
          </Card>
          <div className="flex flex-wrap gap-4">
            <Button onClick={save} loading={busy} disabled={!dirty || !name.trim()} className="min-w-[220px]">
              {progress !== null ? `Uploading ${Math.round(progress * 100)}%` : 'Save changes'}
            </Button>
            <Button variant="secondary" arrow={false} onClick={discard} disabled={!dirty || busy}>Discard</Button>
          </div>
        </div>

        <div className="space-y-6">
          <Card className="px-6 py-7">
            <CardTitle>Profile</CardTitle>
            <div className="space-y-5">
              <Field label="Restaurant ID">
                <input className="input" value={saved.restaurantId} readOnly />
              </Field>
              <Field label="Restaurant name" hint={locked ? 'The administrator has locked the name.' : undefined}>
                <input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} readOnly={locked} />
              </Field>
            </div>
          </Card>

          <Card className="px-6 py-7">
            <CardTitle>Background image</CardTitle>
            {background ? (
              <img src={background} alt="Background" className="aspect-video w-full rounded-lg object-cover ring-1 ring-line" />
            ) : (
              <p className="rounded-lg border border-dashed border-line-strong px-4 py-8 text-center text-[14px] text-muted">
                No background image. A landscape photo of 1920 × 1080 works best.
              </p>
            )}
            {picked && <p className="mt-3 text-[13px] text-muted">{picked.file.name} · {bytes(picked.file.size)} · not saved yet</p>}
            <input
              ref={input}
              type="file"
              accept={TYPES.join(',')}
              className="sr-only"
              aria-label="Background image file"
              onChange={(e) => {
                choose(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            <div className="mt-4 flex flex-wrap gap-3">
              <Button variant="soft" arrow={false} disabled={busy} onClick={() => input.current.click()}>{background ? 'Replace image' : 'Choose image'}</Button>
              {background && (
                <Button
                  variant="danger"
                  arrow={false}
                  disabled={busy}
                  onClick={() => {
                    setPicked(null);
                    setRemoved(!!saved.background);
                  }}
                >
                  Remove
                </Button>
              )}
            </div>
            <div className="mt-6">
              <Field label={`Darken the image: ${display.overlay}%`} hint="Darker backgrounds make prices easier to read.">
                <input
                  type="range"
                  min="0"
                  max="90"
                  step="5"
                  className="w-full accent-brand-500"
                  value={display.overlay}
                  onChange={(e) => set('overlay')(Number(e.target.value))}
                />
              </Field>
            </div>
          </Card>

          <Card className="px-6 py-7">
            <CardTitle>Menu on screen</CardTitle>
            {saved.activeMenu && (
              <div role="radiogroup" aria-label="Menu on screen" className="mb-6 space-y-3">
                {MODES.map(([value, label, hint]) => (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={display.mode === value}
                    onClick={() => set('mode')(value)}
                    className={`block w-full rounded-xl px-4 py-3 text-left ring-1 ring-inset ${display.mode === value ? 'bg-brand-900 ring-brand-500' : 'bg-ink-700 ring-line hover:ring-line-strong'}`}
                  >
                    <span className="block text-[14px] font-medium text-cream">{label}</span>
                    <span className="mt-1 block text-[12px] text-muted">{hint}</span>
                  </button>
                ))}
              </div>
            )}
            <div className="space-y-5">
              <Toggle label="Show descriptions" checked={display.showDescriptions} onChange={set('showDescriptions')} />
              <Toggle
                label="Show sold-out items"
                hint="They appear with a “Sold out” label. Off: they are hidden."
                checked={display.soldOut === 'label'}
                onChange={(on) => set('soldOut')(on ? 'label' : 'hide')}
              />
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}

/** Name, background image and look of the customer display, with a live preview before saving. */
export default function DisplaySettings() {
  const { restaurantId, admin } = useRestaurantId();
  const detail = useApi(`/restaurants/${restaurantId}`);
  const menu = useApi(`/menu/${restaurantId}`);
  const error = (!detail.data && detail.error) || (!menu.data && menu.error);
  if (error) return <ErrorState error={error} onRetry={() => [detail, menu].forEach((x) => x.reload())} />;
  if (!detail.data || !menu.data) return <Spinner />;
  return <Editor key={restaurantId} initial={detail.data.restaurant} menu={menu.data.menu} admin={admin} />;
}

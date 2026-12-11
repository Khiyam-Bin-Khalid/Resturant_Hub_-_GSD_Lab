import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowRight, Upload } from 'lucide-react';
import { Banner, Button, Card, CardTitle, Detail, ErrorState, PageHeader, Spinner } from '../components/ui';
import { api, uploadMenu } from '../lib/api';
import { useApi } from '../lib/useApi';
import { bytes, cld, dateTimeUTC } from '../lib/format';

const MAX = 10 * 1024 * 1024;
const TYPES = ['image/png', 'image/jpeg', 'image/webp'];

const TIPS = [
  ['Landscape works best', 'Use a 16:9 image for a television screen.'],
  ['Readable from a distance', 'Keep category headings, prices and text clear.'],
  ['Cloud storage only', 'Images go straight to cloud object storage, never the app directory.'],
  ['Nothing goes live yet', 'Preview and publish before changing a display.'],
];

function Steps({ step }) {
  const items = ['Select image', 'Preview', 'Publish'];
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[14px]">
      {items.map((s, i) => (
        <span key={s} className="flex items-center gap-4">
          <span className={i <= step ? 'text-brand-300' : 'text-faint'}>
            {i + 1}&nbsp;&nbsp;{s}
          </span>
          {i < items.length - 1 && <ArrowRight className={`size-3.5 ${i < step ? 'text-brand-300' : 'text-faint'}`} />}
        </span>
      ))}
    </div>
  );
}

function Preview({ src, alt }) {
  return (
    <div className="overflow-hidden rounded-lg bg-ink-700 ring-1 ring-line">
      <img src={src} alt={alt} className="aspect-video w-full object-contain" />
    </div>
  );
}

export default function UploadMenu() {
  const { rid } = useParams();
  const navigate = useNavigate();
  const { data, error, loading, reload } = useApi(`/restaurants/${rid}`);
  const inputRef = useRef(null);

  const [draft, setDraft] = useState(null);
  const [localUrl, setLocalUrl] = useState(null);
  const [progress, setProgress] = useState(null); // 0..1 while uploading
  const [uploadError, setUploadError] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(null);
  const [selecting, setSelecting] = useState(false);

  useEffect(() => {
    if (data?.draft && !draft && !selecting) setDraft(data.draft);
  }, [data, draft, selecting]);
  useEffect(() => () => localUrl && URL.revokeObjectURL(localUrl), [localUrl]);

  if (loading && !data) return <Spinner />;
  if (error && !data) return <ErrorState error={error} onRetry={reload} />;

  const r = data.restaurant;
  const live = r.activeMenu;
  const uploading = progress !== null;
  const step = draft ? 1 : 0;

  const handleFile = async (file) => {
    if (!file) return;
    setUploadError(null);
    if (!TYPES.includes(file.type)) {
      setUploadError(`${file.name} is not supported. Choose a PNG or JPG image up to 10 MB. Your published menu has not changed.`);
      return;
    }
    if (file.size > MAX) {
      setUploadError(`${file.name} is ${bytes(file.size)}. Choose a PNG or JPG image up to 10 MB. Your published menu has not changed.`);
      return;
    }
    setLocalUrl(URL.createObjectURL(file));
    setProgress(0);
    try {
      const res = await uploadMenu(r.restaurantId, file, setProgress);
      setDraft(res.draft);
      setSelecting(false);
    } catch (err) {
      setUploadError(`${err.message} Your published menu has not changed.`);
      setLocalUrl(null);
    } finally {
      setProgress(null);
    }
  };

  const publish = async () => {
    setBusy('publish');
    try {
      const res = await api.post(`/restaurants/${r.restaurantId}/menus/${draft.id}/publish`);
      navigate(`/restaurants/${r.restaurantId}`, { state: { published: draft.version, deliveredTo: res.deliveredTo } });
    } catch (err) {
      setUploadError(err.message);
      setBusy(null);
    }
  };

  const discard = async () => {
    setBusy('discard');
    if (draft) await api.del(`/restaurants/${r.restaurantId}/menus/${draft.id}`).catch(() => {});
    navigate(`/restaurants/${r.restaurantId}`);
  };

  const chooseAnother = () => {
    setSelecting(true);
    setDraft(null);
    setLocalUrl(null);
    setTimeout(() => inputRef.current?.click(), 0);
  };

  const crumbs = `${r.name} / ${r.restaurantId}`;
  const fileInput = (
    <input
      ref={inputRef}
      type="file"
      accept="image/png,image/jpeg,image/webp"
      className="sr-only"
      onChange={(e) => {
        handleFile(e.target.files?.[0]);
        e.target.value = '';
      }}
    />
  );

  /* ---------- Step 2/3: replacement comparison (screen 09) ---------- */
  if (draft && live) {
    return (
      <>
        <PageHeader crumbs={crumbs} title="A fresh menu, without the downtime." subtitle="Preview the replacement before updating the live display." />
        {uploadError && <Banner tone="danger" className="mb-6">{uploadError}</Banner>}
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="px-6 py-7">
            <p className="eyebrow mb-5 text-muted">Currently live · Version {live.version}</p>
            <Preview src={cld(live.imageUrl, 1200)} alt="Current live menu" />
            <p className="mt-6 text-[16px] font-medium text-cream">{live.originalName}</p>
            <p className="mt-4 text-[14px] text-muted">Published {dateTimeUTC(live.publishedAt)}</p>
            <p className="mt-4 text-[14px] leading-relaxed text-muted">The existing menu stays visible until you publish the replacement.</p>
          </Card>
          <Card className="border-brand-900 px-6 py-7">
            <p className="eyebrow mb-5 text-brand-300">Replacement · Version {draft.version}</p>
            <Preview src={cld(draft.imageUrl, 1200)} alt="Replacement menu" />
            <p className="mt-6 text-[16px] font-medium text-cream">{draft.originalName}</p>
            <p className="mt-4 text-[14px] text-muted">
              {bytes(draft.bytes)} · {draft.format?.toUpperCase()} · {draft.width} × {draft.height}
            </p>
            <p className="mt-4 break-all text-[13px] text-muted">Stored at {draft.storageKey}</p>
          </Card>
        </div>
        <Banner tone="warning" className="mt-6">
          Only {r.displayPath} updates. Other restaurants and their menus are not affected.
        </Banner>
        <div className="mt-6 flex flex-wrap gap-4">
          <Button onClick={publish} loading={busy === 'publish'} className="min-w-[280px]">Publish replacement</Button>
          <Button variant="secondary" onClick={chooseAnother} className="min-w-[240px]">Choose another image</Button>
          <Button variant="secondary" onClick={discard} loading={busy === 'discard'} className="min-w-[240px]">Keep current menu</Button>
        </div>
        {fileInput}
      </>
    );
  }

  /* ---------- Step 2/3: first-menu preview (screen 07) ---------- */
  if (draft) {
    return (
      <>
        <PageHeader crumbs={crumbs} title="Looks good on the big screen." subtitle={<Steps step={step} />} />
        {uploadError && <Banner tone="danger" className="mb-6">{uploadError}</Banner>}
        <div className="grid items-start gap-6 lg:grid-cols-[1.75fr_1fr]">
          <Card className="px-6 py-6">
            <Preview src={cld(draft.imageUrl, 1400)} alt="Menu preview" />
            <p className="mt-5 text-[16px] font-medium text-cream">{draft.originalName}</p>
            <p className="mt-3 text-[13px] text-muted">
              {draft.width} × {draft.height} px · {draft.format?.toUpperCase()} · {bytes(draft.bytes)} · Ready to publish
            </p>
            <div className="mt-4 h-1.5 rounded-full bg-brand-500" />
            <Button variant="secondary" onClick={chooseAnother} className="mt-5 min-w-[240px]">Choose another image</Button>
          </Card>
          <Card className="px-6 py-7">
            <CardTitle>Ready for your guests?</CardTitle>
            <p className="-mt-1 text-[15px] leading-relaxed text-muted">
              Only {r.restaurantId} will receive this menu. Its display URL stays the same.
            </p>
            <div className="mt-6 space-y-6">
              <Detail label="Destination" upper>{r.displayPath}</Detail>
              <Detail label="Storage object" upper><span className="break-all text-[14px]">{draft.storageKey}</span></Detail>
              <Detail label="Menu status" upper>Draft · not yet visible</Detail>
            </div>
            <Button full onClick={publish} loading={busy === 'publish'} className="mt-8">Publish menu</Button>
            <p className="mt-5 text-[13px] text-muted">Connected displays update instantly; others check every 10 seconds.</p>
            <button onClick={discard} className="mt-4 text-[13px] text-faint hover:text-muted">Discard draft</button>
          </Card>
        </div>
        {fileInput}
      </>
    );
  }

  /* ---------- Step 1: select image (screens 06 / 26) ---------- */
  return (
    <>
      <PageHeader
        crumbs={crumbs}
        kicker={live ? "Replacement" : "First menu"}
        title={live ? 'Replace the live menu' : 'Upload your first menu'}
        subtitle={<Steps step={0} />}
      />
      {uploadError && (
        <Banner tone="danger" title="This image couldn’t be uploaded." className="mb-6">
          {uploadError}
        </Banner>
      )}
      <div className="grid items-start gap-6 lg:grid-cols-[1.75fr_1fr]">
        <Card className="px-6 py-7">
          <CardTitle>Menu image</CardTitle>
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              if (!uploading) handleFile(e.dataTransfer.files?.[0]);
            }}
            className={`grid min-h-[318px] place-items-center rounded-lg border border-dashed px-6 py-10 text-center transition-colors ${
              dragging ? 'border-brand-400 bg-brand-900/40' : 'border-line-strong'
            }`}
          >
            {uploading ? (
              <div className="w-full max-w-[520px]">
                {localUrl && <Preview src={localUrl} alt="Uploading menu" />}
                <p className="mt-5 text-[15px] text-cream">Uploading to cloud storage… {Math.round(progress * 100)}%</p>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-ink-600">
                  <div className="h-full rounded-full bg-brand-500 transition-[width]" style={{ width: `${Math.max(4, progress * 100)}%` }} />
                </div>
              </div>
            ) : (
              <div>
                <Upload className="mx-auto size-5 text-muted" />
                <p className="mt-5 text-[22px] font-semibold text-cream">Drop your menu image here</p>
                <p className="mt-4 text-[12px] text-muted">PNG or JPG · Up to 10 MB · Recommended 1920 × 1080</p>
                <Button onClick={() => inputRef.current?.click()} className="mx-auto mt-6 w-[260px]">
                  Choose image
                </Button>
              </div>
            )}
          </div>
          {fileInput}
          <p className="mt-7 text-[14px] text-muted">A single, complete menu image is published per restaurant.</p>
          {live && (
            <p className="mt-3 text-[12px] text-faint">Version {live.version} stays live until you publish the replacement.</p>
          )}
          <Button
            variant="secondary"
            onClick={() => navigate(`/restaurants/${r.restaurantId}`)}
            className="mt-6 min-w-[220px]"
            disabled={uploading}
          >
            Cancel upload
          </Button>
        </Card>
        <Card className="px-6 py-7">
          <CardTitle>Designed for your display</CardTitle>
          <div className="space-y-10">
            {TIPS.map(([t, d]) => (
              <div key={t}>
                <p className="text-[15px] font-medium text-cream">{t}</p>
                <p className="mt-2 text-[13px] leading-relaxed text-muted">{d}</p>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </>
  );
}

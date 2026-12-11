import { Check } from 'lucide-react';
import { Card, CardTitle, ErrorState, PageHeader, Spinner, StatusDot } from '../components/ui';
import { useApi } from '../lib/useApi';
import { bytes, duration } from '../lib/format';

function ServiceCard({ kind, name, lines, status }) {
  return (
    <Card className="flex flex-col px-6 py-6">
      <p className="eyebrow text-muted">{kind}</p>
      <p className="mt-4 text-[22px] font-semibold text-cream">{name}</p>
      <div className="mt-3 space-y-0.5 text-[13px] text-muted">
        {lines.filter(Boolean).map((l) => (
          <p key={l} className="truncate">{l}</p>
        ))}
      </div>
      <div className="mt-auto pt-4">{status}</div>
    </Card>
  );
}

const SECURITY = [
  'HTTPS 443 · Public application entry (Nginx + TLS)',
  'HTTP 80 · Redirect to HTTPS',
  'SSH 22 · Restricted to administrator IP',
  'App port 8000 · Internal only, reachable through Nginx',
  'Database · MongoDB Atlas IP access list + authenticated user',
  'Credentials · Environment configuration, never in the UI or source code',
  'Admin sessions · http-only cookies, bcrypt hashes, rate-limited sign-in',
];

export default function CloudResources() {
  const { data, error, loading, reload } = useApi('/cloud', { interval: 30000 });
  if (loading && !data) return <Spinner />;
  if (error && !data) return <ErrorState error={error} onRetry={reload} />;

  const { vm, database, storage, health } = data;
  const exampleKey = `${storage.folder}/REST001/v1/menu`;

  return (
    <>
      <PageHeader kicker="System" title="Cloud resources" subtitle="A clear view of the services behind every published menu." />

      <Card className="mb-6 border-brand-900 bg-warn-bg px-4 py-4 text-[14px] text-warn">
        {data.provider} deployment · Values below are read live from the running server, database and storage account.
      </Card>

      <div className="grid gap-4 md:grid-cols-3">
        <ServiceCard
          kind="Virtual machine"
          name={vm.name}
          lines={[vm.details, `${vm.platform} · ${vm.cpus} vCPU`, vm.inContainer ? 'Nginx reverse proxy + Docker' : `Host ${vm.hostname}`]}
          status={<StatusDot ok label={`Running · up ${duration(vm.uptimeSeconds)}`} />}
        />
        <ServiceCard
          kind="Cloud database"
          name={database.service}
          lines={[`Database “${database.name}” · ${database.host}`, 'Restaurants, subscriptions, menu metadata']}
          status={<StatusDot ok={database.state === 'connected'} label={database.state === 'connected' ? 'Available' : 'Disconnected'} />}
        />
        <ServiceCard
          kind="Object storage"
          name={storage.service}
          lines={[`Cloud “${storage.cloudName}” · ${storage.objects} menu image${storage.objects === 1 ? '' : 's'}`, `${bytes(storage.bytes)} stored · HTTPS CDN delivery`]}
          status={
            health?.storage ? (
              <StatusDot ok={health.storage.ok} label={health.storage.ok ? 'Accessible' : 'Unreachable'} />
            ) : (
              <span className="text-[13px] text-faint">Checking…</span>
            )
          }
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card className="px-6 py-7">
          <CardTitle>Docker deployment</CardTitle>
          <div className="space-y-4">
            <div className="rounded-lg bg-ink-700 px-3 py-3 ring-1 ring-inset ring-line">
              <p className="text-[14px] font-semibold text-cream">restaurant-hub-app</p>
              <p className="mt-1.5 text-[13px] text-muted">
                {vm.inContainer ? 'Running in container' : 'Running on host'} · Express API + React build · internal port 8000
              </p>
            </div>
            <div className="rounded-lg bg-ink-700 px-3 py-3 ring-1 ring-inset ring-line">
              <p className="text-[14px] font-semibold text-cream">nginx</p>
              <p className="mt-1.5 text-[13px] text-muted">Reverse proxy · HTTPS 443 / HTTP 80 redirect · SSE pass-through</p>
            </div>
          </div>
          <p className="mt-5 text-[13px] text-muted">Both containers are defined in docker-compose.yml and deployed to the cloud VM.</p>
        </Card>
        <Card className="px-6 py-7">
          <CardTitle>Networking & security</CardTitle>
          <ul className="space-y-3.5">
            {SECURITY.map((s) => (
              <li key={s} className="flex items-start gap-2.5 text-[13px] text-cream">
                <Check className="mt-0.5 size-3.5 shrink-0 text-brand-400" /> {s}
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <Card className="mt-6 px-6 py-7">
        <CardTitle>Storage & database separation</CardTitle>
        <div className="space-y-1.5 text-[14px] text-cream">
          <p>
            <span className="text-muted">Image object: </span>
            {exampleKey} → {storage.service}
          </p>
          <p>
            <span className="text-muted">Menu record: </span>
            REST001 · object key · version · menu status · subscription · last upload timestamp → {database.service}
          </p>
        </div>
      </Card>
    </>
  );
}

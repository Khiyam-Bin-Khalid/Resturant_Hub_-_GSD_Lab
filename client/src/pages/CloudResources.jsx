import { Check } from 'lucide-react';
import { BoardHeading, Card, CardTitle, ErrorState, PageHeader, Spinner, StatusDot } from '../components/ui';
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
  'Service ports 8000–8005 · Internal only; the gateway is the single entry point',
  'Service-to-service calls · /internal/* endpoints protected by a shared service token',
  'Database · MongoDB Atlas IP access list + authenticated user',
  'Credentials · Environment configuration, never in the UI or source code',
  'Admin sessions · http-only cookies, bcrypt hashes, rate-limited sign-in',
];

export default function CloudResources() {
  const { data, error, loading, reload } = useApi('/cloud', { interval: 30000 });
  if (loading && !data) return <Spinner />;
  if (error && !data) return <ErrorState error={error} onRetry={reload} />;

  const { vm, database, storage, health } = data;
  const services = data.microservices || [];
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
          lines={[`${database.perService?.length || 1} databases (one per service) · ${database.host}`, (database.perService || []).map((d) => d.database).join(' · ')]}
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
          <CardTitle kicker="Docker">Microservices</CardTitle>
          <div className="divide-y divide-line">
            {services.map((m) => (
              <div key={m.key} className="py-3 first:pt-0">
                <div className="leader">
                  <span className="item-name">restaurant-hub-{m.key === 'gateway' ? 'gateway' : m.key}</span>
                  <span className={`font-display text-[14px] ${m.health ? (m.health.ok ? 'text-ok' : 'text-bad') : 'text-faint'}`}>
                    {m.health ? (m.health.ok ? 'Healthy' : 'Down') : 'Checking'}
                  </span>
                </div>
                <p className="mt-1 text-[12px] text-faint">
                  {m.name} :{m.port} · {m.role}
                </p>
              </div>
            ))}
            <div className="py-3">
              <div className="leader">
                <span className="item-name">restaurant-hub-nginx</span>
                <span className="font-display text-[14px] text-ok">Public</span>
              </div>
              <p className="mt-1 text-[12px] text-faint">Serves the React app · /api → api-gateway · HTTPS 443 / HTTP 80 · SSE pass-through</p>
            </div>
          </div>
          <p className="mt-4 text-[13px] text-muted">
            Each service is its own Express project with its own Dockerfile and container. Only Nginx publishes ports; services talk over
            the private Docker network.
          </p>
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

      <Card className="mt-6 overflow-hidden">
        <div className="border-b border-line px-6 py-5">
          <BoardHeading light="Database">Per service</BoardHeading>
        </div>
        <div className="grid divide-y divide-line md:grid-cols-3 md:divide-x md:divide-y-0">
          {(database.perService || []).map((d) => (
            <div key={d.database} className="px-6 py-5">
              <p className="item-name">{d.service}</p>
              <p className="mt-1 font-mono text-[13px] text-brand-300">{d.database}</p>
              <p className="mt-2 text-[12px] text-faint">{d.collections.join(' · ')}</p>
            </div>
          ))}
        </div>
        <div className="border-t border-line px-6 py-5 text-[14px] text-cream">
          <span className="text-muted">Menu images: </span>
          {exampleKey} → {storage.service} <span className="text-muted">(owned by restaurant-service)</span>
        </div>
      </Card>
    </>
  );
}

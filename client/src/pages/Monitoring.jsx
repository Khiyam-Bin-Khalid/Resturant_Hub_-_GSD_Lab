import { useState } from 'react';
import { BoardHeading, Button, Card, CardTitle, ErrorState, PageHeader, Spinner, Stat, StatusDot } from '../components/ui';
import { api } from '../lib/api';
import { useApi } from '../lib/useApi';
import { bytes, duration, timeUTC } from '../lib/format';

/** Single-series line chart, 0–100 %, with a crosshair + tooltip on hover. */
function LineChart({ samples, field, label }) {
  const [hover, setHover] = useState(null);
  const W = 520;
  const H = 150;
  const n = samples.length;
  if (n < 2) {
    return (
      <div className="grid h-[150px] place-items-center text-[13px] text-faint">
        Collecting samples (every 30 seconds)…
      </div>
    );
  }
  const x = (i) => (i / (n - 1)) * W;
  const y = (v) => H - (Math.min(100, Math.max(0, v)) / 100) * H;
  const points = samples.map((s, i) => `${x(i).toFixed(1)},${y(s[field]).toFixed(1)}`).join(' ');
  const last = samples[n - 1];
  const h = hover != null ? samples[hover] : null;

  const onMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const i = Math.round(((e.clientX - rect.left) / rect.width) * (n - 1));
    setHover(Math.max(0, Math.min(n - 1, i)));
  };

  return (
    <div>
      <div className="relative">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          className="h-[150px] w-full overflow-visible"
          onMouseMove={onMove}
          onMouseLeave={() => setHover(null)}
          role="img"
          aria-label={`${label}: latest ${last[field]}%`}
        >
          {[0, 50, 100].map((g) => (
            <line key={g} x1="0" x2={W} y1={y(g)} y2={y(g)} stroke="var(--color-line)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
          ))}
          <polyline
            points={points}
            fill="none"
            stroke="var(--color-brand-400)"
            strokeWidth="2"
            strokeLinejoin="round"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
          {h && (
            <line x1={x(hover)} x2={x(hover)} y1="0" y2={H} stroke="var(--color-muted)" strokeWidth="1" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
          )}
        </svg>
        {h && (
          <>
            <span
              className="pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand-400 ring-2 ring-ink-800"
              style={{ left: `${(hover / (n - 1)) * 100}%`, top: `${(y(h[field]) / H) * 100}%` }}
            />
            <div
              className="pointer-events-none absolute -top-2 z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-md bg-ink-950 px-2.5 py-1.5 text-[12px] text-cream ring-1 ring-line"
              style={{ left: `${Math.min(88, Math.max(12, (hover / (n - 1)) * 100))}%` }}
            >
              <span className="text-muted">{timeUTC(h.at)} UTC</span> · <span className="font-semibold tabular-nums">{h[field]}%</span>
            </div>
          </>
        )}
      </div>
      <div className="mt-4 flex justify-between text-[11px] text-faint">
        <span>{timeUTC(samples[0].at)} UTC</span>
        <span>
          Now <span className="text-cream tabular-nums">{last[field]}%</span> · {timeUTC(last.at)} UTC
        </span>
      </div>
    </div>
  );
}

export default function Monitoring() {
  const { data, error, loading, reload, setData } = useApi('/monitoring', { interval: 15000 });
  const [checking, setChecking] = useState(false);
  if (loading && !data) return <Spinner />;
  if (error && !data) return <ErrorState error={error} onRetry={reload} />;

  const { host, memory, current, samples, health, availability } = data;
  const rowsHealth = [
    ['API gateway', health?.api ?? { ok: true }],
    ['Database connection', health?.database],
    ['Object storage read', health?.storage],
  ];
  const services = data.microservices || [];

  const runCheck = async () => {
    setChecking(true);
    try {
      const { health: h } = await api.post('/monitoring/check');
      setData((d) => ({ ...d, health: h }));
    } finally {
      setChecking(false);
    }
  };

  return (
    <>
      <PageHeader
        kicker="System"
        title="Monitoring"
        subtitle="Live infrastructure health, microservice status and display delivery."
      />

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Stat label="VM status" value="Running" hint={`${host.hostname} · up ${duration(host.uptimeSeconds)}`} />
        <Stat label="CPU utilization" value={current ? `${current.cpu}%` : '—'} hint={`${host.cpus} vCPU · load ${host.loadAvg[0]}`} />
        <Stat label="Memory used" value={`${memory.percent}%`} hint={`${bytes(memory.used)} of ${bytes(memory.total)} · ${memory.scope}`} />
        <Stat
          label="Availability"
          value={availability != null ? `${availability}%` : '—'}
          hint={`${data.healthChecks} health checks · last 24 h`}
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card className="px-6 py-7">
          <CardTitle aside={<span className="text-[12px] text-muted">Last 60 min</span>}>CPU utilization</CardTitle>
          <LineChart samples={samples} field="cpu" label="CPU utilization" />
        </Card>
        <Card className="px-6 py-7">
          <CardTitle aside={<span className="text-[12px] text-muted">Last 60 min</span>}>Memory utilization</CardTitle>
          <LineChart samples={samples} field="memory" label="Memory utilization" />
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card className="px-6 py-7">
          <CardTitle
            aside={
              <button onClick={runCheck} disabled={checking} className="text-[13px] text-brand-300 hover:text-brand-200 disabled:opacity-50">
                {checking ? 'Checking…' : 'Run check now'}
              </button>
            }
          >
            Application availability
          </CardTitle>
          <div className="space-y-6">
            {rowsHealth.map(([l, s, okLabel]) => (
              <div key={l} className="flex items-center justify-between text-[14px]">
                <span className="text-muted">{l}</span>
                {s ? (
                  <StatusDot
                    ok={s.ok}
                    label={s.ok ? (okLabel || `Available · ${s.latencyMs} ms`) : 'Unavailable'}
                  />
                ) : (
                  <span className="text-[13px] text-faint">Checking…</span>
                )}
              </div>
            ))}
          </div>
          {health && <p className="mt-6 text-[11px] text-faint">Last checked {timeUTC(health.at)} UTC · runs every minute</p>}
        </Card>
        <Card className="px-6 py-7">
          <CardTitle kicker="Automatic">Menu updates</CardTitle>
          <p className="text-[15px] text-cream">Live push + polling every {data.pollSeconds} seconds</p>
          <div className="mt-4 space-y-1.5 text-[14px] leading-relaxed text-muted">
            <p>Each display subscribes only to its own restaurant ID.</p>
            <p>Publishing pushes the new menu instantly over Server-Sent Events.</p>
            <p>
              Live display connections right now: <span className="text-cream tabular-nums">{data.liveStreams}</span>
            </p>
          </div>
          <Button variant="secondary" className="mt-6" onClick={reload}>
            Refresh metrics
          </Button>
        </Card>
      </div>
      <Card className="mt-6 overflow-hidden">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line px-6 py-5">
          <BoardHeading light="Backend">Microservices</BoardHeading>
          <span className="text-[13px] text-faint">
            {services.filter((m) => health?.services?.[m.key]?.ok).length} of {services.length} healthy · Node.js + Express
          </span>
        </div>
        <div className="grid divide-y divide-line md:grid-cols-2 md:divide-y-0">
          {services.map((m, i) => {
            const h = health?.services?.[m.key];
            return (
              <div key={m.key} className={`px-6 py-4 ${i >= 2 ? 'md:border-t md:border-line' : ''} ${i % 2 ? 'md:border-l md:border-line' : ''}`}>
                <div className="leader">
                  <span className="item-name">{m.name}</span>
                  <span className={`font-display text-[14px] ${h ? (h.ok ? 'text-ok' : 'text-bad') : 'text-faint'}`}>
                    {h ? (h.ok ? `Healthy · ${h.latencyMs} ms` : 'Down') : 'Checking'}
                  </span>
                </div>
                <p className="mt-1 text-[12px] text-faint">
                  :{m.port} · {m.role}
                </p>
              </div>
            );
          })}
        </div>
      </Card>

      <p className="mt-6 text-[12px] text-faint">
        For the full VM view (CPU, memory, disk, network, alerts) use your cloud provider’s monitoring service alongside this page.
      </p>
    </>
  );
}

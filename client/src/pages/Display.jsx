import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { CalendarX2, Monitor, TriangleAlert, WifiOff } from 'lucide-react';
import MenuBoard from '../components/MenuBoard';
import { cld } from '../lib/format';

/**
 * Customer-facing display: /display/RESTxxx
 *  - Live updates over Server-Sent Events (instant)
 *  - Polling every `pollSeconds` as a fallback and heartbeat
 *  - Last good menu cached in localStorage so the screen survives connection loss,
 *    but never past the subscription's expiry date
 * Shows the dynamic price board or the published menu image. Read-only.
 */
const cacheKey = (rid) => `restauranthub:display:${rid}`;

function readCache(rid) {
  try {
    return JSON.parse(localStorage.getItem(cacheKey(rid)) || 'null');
  } catch {
    return null;
  }
}

function preload(url) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = img.onerror = () => resolve();
    img.src = url;
  });
}

function StateScreen({ brand, icon: Icon, title, body, footer }) {
  return (
    <div className="flex h-full flex-col bg-ink-950 px-[8.3vw] py-[10vh] text-cream">
      <div className="flex items-start justify-between">
        <p className="font-display text-[clamp(18px,1.4vw,32px)] font-bold uppercase tracking-[0.02em] text-brand-500">{brand}</p>
        <p className="text-[clamp(12px,0.8vw,18px)] uppercase tracking-wide text-muted">Digital menu</p>
      </div>
      <div className="my-auto">
        <span className="grid size-[clamp(56px,4.4vw,96px)] place-items-center rounded-full bg-ink-700">
          <Icon className="size-[40%] text-muted" strokeWidth={1.5} />
        </span>
        <h1 className="mt-[4vh] max-w-[16ch] text-[clamp(36px,3.5vw,80px)] font-semibold leading-[1.45] tracking-[-0.01em]">
          {title}
        </h1>
        <p className="mt-[3vh] max-w-[40ch] text-[clamp(16px,1.35vw,30px)] leading-relaxed text-muted">{body}</p>
      </div>
      <p className="text-[clamp(12px,0.85vw,18px)] text-muted">{footer}</p>
    </div>
  );
}

export default function Display() {
  const { rid: rawRid } = useParams();
  const rid = String(rawRid || '').toUpperCase();
  const [params] = useSearchParams();
  const simulateOffline = params.get('simulate') === 'offline';

  const [state, setState] = useState(() => {
    const c = readCache(rid);
    return c ? { ...c, fromCache: true } : null;
  });
  const [offline, setOffline] = useState(simulateOffline);
  const [toast, setToast] = useState(null);
  const [showHint, setShowHint] = useState(true);
  const [idle, setIdle] = useState(false);
  const versionRef = useRef(state?.menu?.version || 0);
  const pollRef = useRef(10);
  const lastRef = useRef(null); // last state received from the server
  const toastTimer = useRef(null);
  const [now, setNow] = useState(() => Date.now());

  /** Apply a state received from SSE or polling. Images are preloaded so the swap is seamless. */
  const apply = useCallback(
    async (next) => {
      if (!next || !next.state) return;
      pollRef.current = next.pollSeconds || 10;
      // Polling and push can overtake each other: never go back to an older state.
      const last = lastRef.current;
      const behind = (last?.asOf || 0) - (next.asOf || 0);
      if (behind > 0 && behind < 60_000) return;
      lastRef.current = next;
      const updated = (message) => {
        setToast(message);
        clearTimeout(toastTimer.current);
        toastTimer.current = setTimeout(() => setToast(null), 6000);
      };
      if (next.state === 'ready' && next.board) {
        const url = next.board.backgroundUrl;
        if (url && url !== last?.board?.backgroundUrl) {
          await preload(url);
          if (lastRef.current !== next) return;
        }
        if (last?.board && last.board.revision !== next.board.revision) updated('Menu updated');
        versionRef.current = 0;
        localStorage.setItem(cacheKey(rid), JSON.stringify(next));
      } else if (next.state === 'ready' && next.menu) {
        const prev = versionRef.current;
        if (next.menu.version !== prev) {
          await preload(cld(next.menu.imageUrl, 2560));
          if (lastRef.current !== next) return;
          if (prev) updated(`New menu · Version ${next.menu.version}`);
        }
        versionRef.current = next.menu.version;
        localStorage.setItem(cacheKey(rid), JSON.stringify(next));
      } else if (next.state === 'not_found') {
        localStorage.removeItem(cacheKey(rid));
        versionRef.current = 0;
      } else {
        versionRef.current = 0;
        localStorage.setItem(cacheKey(rid), JSON.stringify(next));
      }
      setState(next);
    },
    [rid],
  );

  /* Polling fallback + heartbeat */
  useEffect(() => {
    if (simulateOffline) return undefined;
    let timer;
    let cancelled = false;
    const poll = async () => {
      try {
        const res = await fetch(`/api/display/${rid}?known=${versionRef.current}`, { cache: 'no-store' });
        const data = await res.json();
        if (!cancelled) {
          setOffline(false);
          await apply(data);
        }
      } catch {
        if (!cancelled) setOffline(true);
      }
      if (!cancelled) timer = setTimeout(poll, pollRef.current * 1000);
    };
    poll();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [rid, apply, simulateOffline]);

  /* Server-Sent Events: instant push when the admin publishes */
  useEffect(() => {
    if (simulateOffline || typeof EventSource === 'undefined') return undefined;
    const es = new EventSource(`/api/display/${rid}/stream`);
    es.addEventListener('update', (e) => {
      try {
        setOffline(false);
        apply(JSON.parse(e.data));
      } catch {
        /* ignore malformed event */
      }
    });
    return () => es.close();
  }, [rid, apply, simulateOffline]);

  /* While offline nobody tells this screen that the subscription ended: check the date here */
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  /* Keep the screen awake on TVs/tablets that support it */
  useEffect(() => {
    let lock;
    const request = () => navigator.wakeLock?.request('screen').then((l) => (lock = l)).catch(() => {});
    request();
    const onVis = () => document.visibilityState === 'visible' && request();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      lock?.release?.();
    };
  }, []);

  /* Full screen on click / F; hide hint and cursor when idle */
  useEffect(() => {
    const t = setTimeout(() => setShowHint(false), 6000);
    let idleTimer;
    const wake = () => {
      setIdle(false);
      clearTimeout(idleTimer);
      idleTimer = setTimeout(() => setIdle(true), 3000);
    };
    const onKey = (e) => {
      if (e.key === 'f' || e.key === 'F') toggleFullscreen();
    };
    window.addEventListener('mousemove', wake);
    window.addEventListener('keydown', onKey);
    wake();
    return () => {
      clearTimeout(t);
      clearTimeout(idleTimer);
      window.removeEventListener('mousemove', wake);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  useEffect(() => {
    document.title = state?.name ? `${state.name} · Menu` : 'Restaurant HUB display';
  }, [state?.name]);

  const brand = state?.name || 'Restaurant HUB';
  // Only for a saved copy: with a connection the server decides, whatever this device's clock says.
  const lapsed = (offline || state?.fromCache) && state?.validUntil && new Date(state.validUntil).getTime() <= now;
  const showing = !lapsed && state?.state === 'ready' && (state.menu || state.board);
  let content;

  if (!state) {
    content = offline ? (
      <StateScreen
        brand="Restaurant HUB"
        icon={WifiOff}
        title="Connecting to the menu service."
        body="This screen will show the menu as soon as the connection is back."
        footer={`${rid} · Reconnecting automatically`}
      />
    ) : (
      <div className="grid h-full place-items-center bg-ink-950">
        <span className="size-2 animate-ping rounded-full bg-brand-400" />
      </div>
    );
  } else if (state.state === 'not_found') {
    content = (
      <StateScreen
        brand="Restaurant HUB"
        icon={TriangleAlert}
        title="We couldn’t find this restaurant."
        body="Check the display address or contact your administrator to confirm the restaurant ID."
        footer={`${rid} · Restaurant not found`}
      />
    );
  } else if (state.state === 'expired' || lapsed) {
    content = (
      <StateScreen
        brand={brand}
        icon={CalendarX2}
        title="Subscription Expired"
        body="This restaurant's digital menu subscription has ended. Please contact the administrator."
        footer={`${rid} · Display disabled`}
      />
    );
  } else if (state.state === 'inactive') {
    content = (
      <StateScreen
        brand={brand}
        icon={Monitor}
        title="This display isn’t active yet."
        body="The menu will appear here as soon as the restaurant’s subscription is activated."
        footer={`${rid} · Waiting for activation`}
      />
    );
  } else if (state.state === 'paused') {
    content = (
      <StateScreen
        brand={brand}
        icon={Monitor}
        title="Our menu will be back soon."
        body="Please ask our team for today’s dishes and prices. Thank you for your patience."
        footer={`${rid} · Display temporarily unavailable`}
      />
    );
  } else if (showing && state.board) {
    content = <MenuBoard name={brand} board={state.board} />;
  } else if (!showing) {
    content = (
      <StateScreen
        brand={brand}
        icon={Monitor}
        title="Something delicious is coming soon."
        body="Our team is preparing the menu. Please ask a member of staff for today’s dishes and prices."
        footer={`${rid} · Waiting for the first published menu`}
      />
    );
  } else {
    content = (
      <div className="relative h-full bg-media">
        <img
          key={state.menu.version}
          src={cld(state.menu.imageUrl, 2560)}
          alt={`${brand} menu`}
          className="animate-fade-in absolute inset-0 h-full w-full object-contain"
        />
      </div>
    );
  }

  return (
    <div
      className={`fixed inset-0 select-none overflow-hidden bg-media ${idle ? 'cursor-none' : ''}`}
      onDoubleClick={toggleFullscreen}
    >
      {content}

      {offline && showing && (
        <Pill tone="warn">Offline · Showing the last saved menu · Reconnecting automatically</Pill>
      )}
      {!offline && toast && <Pill tone="ok">{toast} · Updated automatically</Pill>}
      {!offline && !toast && showHint && showing && (
        <Pill tone="neutral">{rid} · Double-click or press F for full screen</Pill>
      )}
    </div>
  );
}

function Pill({ tone, children }) {
  const tones = {
    warn: 'bg-warn-bg/95 text-warn ring-warn-ring',
    ok: 'bg-ink-800/95 text-cream ring-brand-600',
    neutral: 'bg-ink-800/90 text-muted ring-line',
  };
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-[3vh] flex justify-center px-4">
      <p className={`animate-rise rounded-full px-6 py-3 text-[clamp(12px,0.85vw,18px)] ring-1 backdrop-blur ${tones[tone]}`}>
        {children}
      </p>
    </div>
  );
}

function toggleFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen?.();
  else document.documentElement.requestFullscreen?.().catch(() => {});
}

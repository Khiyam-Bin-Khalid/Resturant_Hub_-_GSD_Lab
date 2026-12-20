import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell } from 'lucide-react';
import { api } from '../lib/api';
import { isAdmin, useAuth } from '../lib/auth';
import { relative } from '../lib/format';
import { useApi } from '../lib/useApi';

/** Inbox in the top bar: the super admin's, or the manager's own restaurant's. */
export default function NotificationBell() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data, error, reload } = useApi('/notifications', { interval: 15000 });
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const close = useCallback(() => setOpen(false), []);
  useEffect(() => {
    const onDown = (e) => !ref.current?.contains(e.target) && close();
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [close]);

  const unread = data?.unread || 0;
  const items = data?.notifications || [];
  const read = (path) => api.put(path).then(reload, () => {}); // stays unread and can be clicked again
  const openItem = (n) => {
    if (!n.isRead) read(`/notifications/${n.id}/read`);
    close();
    navigate(isAdmin(user) ? (n.notificationType === 'subscription_requested' ? '/subscriptions' : `/restaurants/${n.restaurantId}`) : '/manager/subscription');
  };

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
        aria-expanded={open}
        className="relative grid size-10 place-items-center rounded-full text-muted ring-1 ring-line transition-colors hover:text-cream hover:ring-line-strong"
      >
        <Bell className="size-[18px]" strokeWidth={1.8} />
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-brand-500 px-1 text-[11px] font-bold text-on-brand">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>
      {open && (
        <div className="animate-rise fixed inset-x-4 top-[76px] z-50 rounded-2xl border border-line bg-ink-800 shadow-2xl shadow-shade sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-[400px]">
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <p className="text-[15px] font-semibold text-cream">Notifications</p>
            {unread > 0 && (
              <button onClick={() => read('/notifications/read-all')} className="text-[13px] text-brand-300 hover:text-brand-200">Mark all as read</button>
            )}
          </div>
          <div className="max-h-[min(60vh,480px)] overflow-y-auto p-2">
            {!items.length && <p className="px-3 py-8 text-center text-[14px] text-muted">{error ? error.message : 'Nothing yet.'}</p>}
            {items.map((n) => (
              <button key={n.id} onClick={() => openItem(n)} className="block w-full rounded-xl px-3 py-3 text-left transition-colors hover:bg-ink-700">
                <span className="flex items-center gap-2">
                  <span className={`size-2 shrink-0 rounded-full ${n.isRead ? 'bg-transparent' : 'bg-brand-500'}`} />
                  <span className={`flex-1 text-[14px] ${n.isRead ? 'text-muted' : 'font-semibold text-cream'}`}>{n.title}</span>
                  <span className="text-[12px] text-faint">{relative(n.createdAt)}</span>
                </span>
                <span className="mt-1 block pl-4 text-[13px] leading-relaxed text-muted">{n.message}</span>
                {n.details.length > 0 && (
                  <span className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 pl-4 text-[12px]">
                    {n.details.map((d) => (
                      <span key={d.label} className="contents">
                        <span className="text-faint">{d.label}</span>
                        <span className="text-cream">{d.value}</span>
                      </span>
                    ))}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

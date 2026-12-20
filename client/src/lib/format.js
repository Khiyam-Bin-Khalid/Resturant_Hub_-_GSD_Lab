const pad = (n) => String(n).padStart(2, '0');
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "07 Dec 2026 · 14:32 UTC" */
export function dateTimeUTC(value, { year = true } = {}) {
  if (!value) return '';
  const d = new Date(value);
  const date = `${pad(d.getUTCDate())} ${MONTHS[d.getUTCMonth()]}${year ? ` ${d.getUTCFullYear()}` : ''}`;
  return `${date} · ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())} UTC`;
}

/** "14:32" */
export function timeUTC(value) {
  if (!value) return '';
  const d = new Date(value);
  return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}

/** "07 Dec 2026" */
export function dateUTC(value) {
  if (!value) return '';
  const d = new Date(value);
  return `${pad(d.getUTCDate())} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

export function bytes(n) {
  if (n == null) return '';
  if (n < 1024) return `${n} B`;
  if (n < 1024 ** 2) return `${(n / 1024).toFixed(0)} KB`;
  if (n < 1024 ** 3) return `${(n / 1024 ** 2).toFixed(1)} MB`;
  return `${(n / 1024 ** 3).toFixed(2)} GB`;
}

export function duration(seconds) {
  if (seconds == null) return '';
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (d) return `${d}d ${h}h`;
  if (h) return `${h}h ${m}m`;
  return `${m}m`;
}

export function relative(value) {
  if (!value) return 'never';
  const s = Math.round((Date.now() - new Date(value).getTime()) / 1000);
  if (s < 10) return 'just now';
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

export const CURRENCY = 'Rs.';
/** 1200 → "Rs. 1,200"; 99.5 → "Rs. 99.50" */
export function money(n) {
  if (n == null) return '';
  const digits = Number.isInteger(n) ? 0 : 2;
  return `${CURRENCY} ${n.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
}

export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** What the restaurant's screen shows, in words. */
export const menuLabel = (r) =>
  r.shownMenu === 'board' ? `Price board · ${plural(r.boardItemCount, 'item')}` : r.activeMenu ? `Image · v${r.activeMenu.version}` : 'No menu';

export const SUB_LABEL = { active: 'Active', paused: 'Deactivated', expired: 'Expired', none: 'No plan', replaced: 'Replaced' };
export const durationLabel = (months) => (months === 12 ? '1 year (12 months)' : `${months} months`);

/** "12 days left", "ends today" */
export function timeLeft(end) {
  if (!end) return '';
  const days = Math.floor((new Date(end) - Date.now()) / 86_400_000);
  if (days < 0) return 'ended';
  return days === 0 ? 'ends within a day' : `${plural(days, 'day')} left`;
}

/** Ask Cloudinary for a resized, auto-format copy of an image (keeps the original untouched). */
export function cld(url, width) {
  if (!url || !url.includes('/image/upload/')) return url;
  return url.replace('/image/upload/', `/image/upload/c_limit,w_${width},q_auto,f_auto/`);
}

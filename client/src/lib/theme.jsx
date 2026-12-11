import { useCallback, useEffect, useState } from 'react';

/**
 * Light / dark theme. The choice is stored in localStorage and written to
 * <html data-theme="…">; index.css swaps every color token on that attribute.
 * index.html applies the stored choice before first paint, so there is no flash.
 * With no stored choice, the operating system's preference is used.
 */
const KEY = 'rh-theme';
const META = { dark: '#0a0a0a', light: '#f7f5f2' };

function systemTheme() {
  return window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}

export function storedTheme() {
  try {
    const v = localStorage.getItem(KEY);
    if (v === 'light' || v === 'dark') return v;
  } catch {
    /* storage unavailable */
  }
  return null;
}

function apply(theme) {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', META[theme]);
}

export function useTheme() {
  const [theme, setThemeState] = useState(() => document.documentElement.dataset.theme || storedTheme() || systemTheme());

  useEffect(() => apply(theme), [theme]);

  // Follow the OS setting until the user picks a theme themselves.
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: light)');
    if (!mq) return;
    const onChange = () => !storedTheme() && setThemeState(systemTheme());
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Keep other open tabs in step.
  useEffect(() => {
    const onStorage = (e) => e.key === KEY && (e.newValue === 'light' || e.newValue === 'dark') && setThemeState(e.newValue);
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const setTheme = useCallback((next) => {
    try {
      localStorage.setItem(KEY, next);
    } catch {
      /* storage unavailable: still switch for this visit */
    }
    setThemeState(next);
  }, []);

  const toggle = useCallback(() => setTheme(theme === 'dark' ? 'light' : 'dark'), [theme, setTheme]);

  return { theme, setTheme, toggle };
}

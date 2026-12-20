import { useEffect, useState } from 'react';

export const ANALYTICS_STORAGE_KEY = 'pmf-access-consent-v1';
const projectUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim().replace(/\/$/, '');
const publishableKey = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || '').trim();
export const analyticsConfigured = /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(projectUrl) && publishableKey.startsWith('sb_publishable_');
const tokenPattern = /^[a-f0-9]{64}$/;
type Choice = 'undecided' | 'allowed' | 'denied';
type Consent = { choice: Choice; token?: string; pending: string[] };
const empty: Consent = { choice: 'undecided', pending: [] };

function readConsent(): Consent {
  try {
    const raw = JSON.parse(localStorage.getItem(ANALYTICS_STORAGE_KEY) || 'null');
    if (!raw || !['allowed', 'denied', 'undecided'].includes(raw.choice)) return empty;
    const token = typeof raw.token === 'string' && tokenPattern.test(raw.token) ? raw.token : undefined;
    return {
      choice: raw.choice === 'allowed' && !token ? 'undecided' : raw.choice,
      token,
      pending: Array.isArray(raw.pending) ? raw.pending.filter((item: unknown) => typeof item === 'string' && tokenPattern.test(item)) : [],
    };
  } catch { return empty; }
}

function randomToken() {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), byte => byte.toString(16).padStart(2, '0')).join('');
}

// Only send a coarse operating system category, never the full user agent.
export function platformCategory() {
  const agent = navigator.userAgent;
  if (/iPhone|iPad|iPod/i.test(agent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'iOS';
  if (/Android/i.test(agent)) return 'Android';
  if (/Windows/i.test(agent)) return 'Windows';
  if (/Macintosh|Mac OS/i.test(agent)) return 'macOS';
  if (/Linux/i.test(agent)) return 'Linux';
  return 'Other';
}

async function rpc(name: 'pmf_record_access' | 'pmf_revoke_access', payload: Record<string, string>) {
  if (!analyticsConfigured) return false;
  try {
    const response = await fetch(`${projectUrl}/rest/v1/rpc/${name}`, {
      method: 'POST', headers: { apikey: publishableKey, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload), credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store',
      signal: AbortSignal.timeout(10_000),
    });
    return response.ok && await response.json() === true;
  } catch { return false; }
}

export type AccessAnalytics = { configured: boolean; choice: Choice; pendingDeletion: boolean; error: string; choose: (allowed: boolean) => void };

export function useAccessAnalytics(): AccessAnalytics {
  const [consent, setConsent] = useState(readConsent);
  const [error, setError] = useState('');

  function persist(value: Consent) {
    localStorage.setItem(ANALYTICS_STORAGE_KEY, JSON.stringify(value));
    setConsent(value);
  }

  function choose(allowed: boolean) {
    setError('');
    if (allowed && !analyticsConfigured) return;
    try {
      const current = readConsent();
      if (allowed) persist({ choice: 'allowed', token: current.choice === 'allowed' ? current.token : randomToken(), pending: current.pending });
      else persist({ choice: 'denied', pending: [...new Set([...current.pending, ...(current.token ? [current.token] : [])])] });
    } catch {
      if (!allowed) setConsent({ choice: 'denied', pending: [] });
      setError(allowed ? 'Não foi possível salvar a preferência. Nenhuma nova permissão foi concedida.' : 'Não foi possível salvar a revogação. O envio foi interrompido nesta janela; tente desativar novamente antes de reabrir.');
    }
  }

  useEffect(() => {
    const sync = (event: StorageEvent) => { if (!event.key || event.key === ANALYTICS_STORAGE_KEY) setConsent(readConsent()); };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  useEffect(() => {
    if (!analyticsConfigured || (consent.choice !== 'allowed' && !consent.pending.length)) return;
    let running = false;
    let stopped = false;
    let lastHeartbeat = 0;
    async function tick() {
      if (running || stopped || !navigator.onLine || document.visibilityState !== 'visible') return;
      running = true;
      try {
        const snapshot = readConsent();
        for (const token of snapshot.pending) {
          if (stopped) return;
          if (await rpc('pmf_revoke_access', { p_token: token })) {
            const latest = readConsent();
            try { persist({ ...latest, pending: latest.pending.filter(item => item !== token) }); } catch { /* Retry deletion later. */ }
          }
        }
        const latest = readConsent();
        if (!stopped && consent.choice === 'allowed' && latest.choice === 'allowed' && latest.token && Date.now() - lastHeartbeat >= 55_000) {
          lastHeartbeat = Date.now();
          await rpc('pmf_record_access', { p_token: latest.token, p_platform: platformCategory() });
        }
      } finally { running = false; }
    }
    void tick();
    const timer = window.setInterval(() => void tick(), 60_000);
    const wake = () => { void tick(); };
    window.addEventListener('online', wake);
    document.addEventListener('visibilitychange', wake);
    return () => {
      stopped = true;
      window.clearInterval(timer);
      window.removeEventListener('online', wake);
      document.removeEventListener('visibilitychange', wake);
    };
  }, [consent]);

  return { configured: analyticsConfigured, choice: consent.choice, pendingDeletion: !!consent.pending.length, error, choose };
}

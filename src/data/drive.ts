import { makeBackup, type Profile } from './vault';
import { localDate } from '../domain/finance';

const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;
export const driveConfigured = Boolean(clientId);
const scope = 'https://www.googleapis.com/auth/drive.file';
type Token = { access_token?: string; expires_in?: number; error?: string };
type TokenClient = { requestAccessToken: (options?: { prompt?: string }) => void };
type GoogleApi = { accounts: { oauth2: { initTokenClient: (options: { client_id: string; scope: string; callback: (response: Token) => void; error_callback: () => void }) => TokenClient } } };
declare global { interface Window { google?: GoogleApi } }
let scriptLoading: Promise<void> | undefined;

export async function prepareDrive(): Promise<void> {
  if (!clientId) throw new Error('Drive is not configured');
  if (window.google) return;
  if (!scriptLoading) scriptLoading = new Promise((resolve, reject) => {
    const script = document.createElement('script'); script.src = 'https://accounts.google.com/gsi/client'; script.async = true;
    script.onload = () => window.google ? resolve() : reject(new Error('Google Identity Services unavailable'));
    script.onerror = () => { scriptLoading = undefined; reject(new Error('Google Identity Services unavailable')); }; document.head.appendChild(script);
  });
  return scriptLoading;
}
export function requestDriveToken(): Promise<{ token: string; expiresAt: number }> {
  return new Promise((resolve, reject) => {
    if (!clientId || !window.google) { reject(new Error('Drive is not ready')); return; }
    const client = window.google.accounts.oauth2.initTokenClient({ client_id: clientId, scope, callback: response => {
      if (!response.access_token || response.error) reject(new Error('Authorization failed'));
      else resolve({ token: response.access_token, expiresAt: Date.now() + (response.expires_in || 0) * 1000 });
    }, error_callback: () => reject(new Error('Authorization cancelled')) });
    client.requestAccessToken({ prompt: 'select_account' });
  });
}

export async function uploadDriveBackup(profile: Profile, token: string): Promise<void> {
  const day = localDate();
  const backup = JSON.stringify(makeBackup(profile));
  if (new Blob([backup]).size > 5_000_000) throw new Error('Backup exceeds multipart upload limit');
  const boundary = `pmf_${crypto.randomUUID()}`;
  const metadata = { name: `pocket-money-flow-${profile.id}-${day}.json`, mimeType: 'application/json', appProperties: { pocketProfile: profile.id, pocketDate: day } };
  const query = `trashed = false and appProperties has { key='pocketProfile' and value='${profile.id}' } and appProperties has { key='pocketDate' and value='${day}' }`;
  const list = await fetch(`https://www.googleapis.com/drive/v3/files?fields=files(id)&q=${encodeURIComponent(query)}`, { headers: { Authorization: `Bearer ${token}` } });
  if (!list.ok) throw new Error('Drive listing failed');
  const result = await list.json() as { files: { id: string }[] };
  const existing = result.files[0]?.id;
  const payload = `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n--${boundary}\r\nContent-Type: application/json\r\n\r\n${backup}\r\n--${boundary}--`;
  const response = await fetch(`https://www.googleapis.com/upload/drive/v3/files${existing ? `/${encodeURIComponent(existing)}` : ''}?uploadType=multipart`, { method: existing ? 'PATCH' : 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': `multipart/related; boundary=${boundary}` }, body: payload });
  if (!response.ok) throw new Error('Drive upload failed');
}

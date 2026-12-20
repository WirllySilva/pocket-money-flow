import Dexie, { type Table } from 'dexie';
import { emptyVault, type VaultData } from '../domain/model.ts';
import { localDate } from '../domain/finance.ts';

export interface EncryptedPayload { salt: string; iv: string; ciphertext: string; }
export interface Profile { id: string; name: string; createdAt: string; encrypted: EncryptedPayload; }
export interface LocalBackup { id: string; profileId: string; day: string; createdAt: string; encrypted: EncryptedPayload; }
export interface BackupFile { format: 'pocket-money-flow'; version: 1; createdAt: string; profileName: string; encrypted: EncryptedPayload; }
export interface Session { profile: Profile; key: CryptoKey; data: VaultData; }
interface RememberedSession { id: 'active'; profileId: string; key: CryptoKey; }

class PocketDatabase extends Dexie {
  profiles!: Table<Profile, string>;
  backups!: Table<LocalBackup, string>;
  sessions!: Table<RememberedSession, string>;
  constructor() {
    super('pocket-money-flow-v1');
    this.version(1).stores({ profiles: 'id, name', backups: 'id, profileId, day, createdAt' });
    this.version(2).stores({ profiles: 'id, name', backups: 'id, profileId, day, createdAt', sessions: 'id, profileId' });
  }
}
export const db = new PocketDatabase();
const encode = (bytes: Uint8Array) => btoa(Array.from(bytes, byte => String.fromCharCode(byte)).join(''));
const decode = (text: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(text), char => char.charCodeAt(0));

async function deriveKey(password: string, salt: Uint8Array<ArrayBuffer>): Promise<CryptoKey> {
  const input = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 600_000 }, input, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
export async function encryptVault(data: VaultData, key: CryptoKey, salt: string): Promise<EncryptedPayload> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const payload = new TextEncoder().encode(JSON.stringify(data));
  const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, payload);
  return { salt, iv: encode(iv), ciphertext: encode(new Uint8Array(encrypted)) };
}

function isVault(value: unknown): value is VaultData {
  if (!value || typeof value !== 'object') return false;
  const data = value as VaultData;
  return data.schemaVersion === 1 && Array.isArray(data.transactions) && Array.isArray(data.categories)
    && Array.isArray(data.cards) && Array.isArray(data.driverLogs) && !!data.preferences && !!data.notes
    && data.transactions.every(t => typeof t.id === 'string' && Number.isSafeInteger(t.amount) && t.amount > 0 && /^\d{4}-\d{2}-\d{2}$/.test(t.date) && ['income', 'expense'].includes(t.type))
    && data.categories.every(c => typeof c.id === 'string' && typeof c.name === 'string' && ['income', 'expense'].includes(c.type) && /^#[0-9a-fA-F]{6}$/.test(c.color))
    && data.cards.every(c => typeof c.id === 'string' && typeof c.name === 'string' && Number.isSafeInteger(c.limit));
}
export async function decryptVault(payload: EncryptedPayload, key: CryptoKey): Promise<VaultData> {
  const decoded = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: decode(payload.iv) }, key, decode(payload.ciphertext));
  const data: unknown = JSON.parse(new TextDecoder().decode(decoded));
  if (!isVault(data)) throw new Error('Invalid vault schema');
  return data;
}
export async function unlockProfile(profile: Profile, password: string) {
  const key = await deriveKey(password, decode(profile.encrypted.salt));
  return { key, data: await decryptVault(profile.encrypted, key) };
}
// Store a non-extractable Web Crypto key, never the user's password.
// Remembered sessions intentionally trade password-at-launch for convenience.
export async function rememberSession(session: Session): Promise<void> {
  await db.sessions.put({ id: 'active', profileId: session.profile.id, key: session.key });
}
export async function resumeSession(): Promise<Session | null> {
  const remembered = await db.sessions.get('active');
  if (!remembered) return null;
  const profile = await db.profiles.get(remembered.profileId);
  if (!profile) {
    await forgetSession();
    return null;
  }
  try {
    return { profile, key: remembered.key, data: await decryptVault(profile.encrypted, remembered.key) };
  } catch {
    await forgetSession();
    return null;
  }
}
export async function forgetSession(): Promise<void> {
  await db.sessions.delete('active');
}
export async function createProfile(name: string, password: string, data = emptyVault()) {
  if (!name.trim() || password.length < 8) throw new Error('Invalid credentials');
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await deriveKey(password, salt);
  const profile: Profile = { id: crypto.randomUUID(), name: name.trim(), createdAt: new Date().toISOString(), encrypted: await encryptVault(data, key, encode(salt)) };
  await db.profiles.add(profile);
  return { profile, key, data };
}
export async function saveProfile(profile: Profile, key: CryptoKey, data: VaultData): Promise<Profile> {
  const updated = { ...profile, encrypted: await encryptVault(data, key, profile.encrypted.salt) };
  await db.transaction('rw', db.profiles, async () => {
    const current = await db.profiles.get(profile.id);
    if (!current || current.encrypted.iv !== profile.encrypted.iv) throw new Error('Concurrent vault update');
    await db.profiles.put(updated);
  });
  return updated;
}
export async function dailyBackup(profile: Profile) {
  const day = localDate();
  const backup: LocalBackup = { id: `${profile.id}:${day}`, profileId: profile.id, day, createdAt: new Date().toISOString(), encrypted: profile.encrypted };
  await db.transaction('rw', db.backups, async () => {
    await db.backups.put(backup);
    const backups = (await db.backups.where('profileId').equals(profile.id).toArray()).sort((a, b) => b.day.localeCompare(a.day));
    if (backups.length > 7) await db.backups.bulkDelete(backups.slice(7).map(item => item.id));
  });
}
export const makeBackup = (profile: Profile): BackupFile => ({ format: 'pocket-money-flow', version: 1, profileName: profile.name, createdAt: new Date().toISOString(), encrypted: profile.encrypted });
export async function readBackup(file: File, password: string): Promise<{ data: VaultData; name: string }> {
  if (file.size > 50_000_000) throw new Error('Backup too large');
  const backup = JSON.parse(await file.text()) as BackupFile;
  if (backup.format !== 'pocket-money-flow' || backup.version !== 1 || typeof backup.profileName !== 'string' || !backup.encrypted) throw new Error('Invalid backup');
  const key = await deriveKey(password, decode(backup.encrypted.salt));
  return { data: await decryptVault(backup.encrypted, key), name: backup.profileName };
}
export function downloadBackup(profile: Profile) {
  const blob = new Blob([JSON.stringify(makeBackup(profile))], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a'); link.href = url; link.download = `pocket-money-flow-${localDate()}.json`; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export async function deleteProfile(id: string) {
  await db.transaction('rw', db.profiles, db.backups, db.sessions, async () => {
    await db.backups.where('profileId').equals(id).delete();
    await db.profiles.delete(id);
    await db.sessions.where('profileId').equals(id).delete();
  });
}

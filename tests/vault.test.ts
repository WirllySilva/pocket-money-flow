import 'fake-indexeddb/auto';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createProfile, dailyBackup, db, makeBackup, readBackup, saveProfile, unlockProfile, deleteProfile } from '../src/data/vault.ts';

test('vault encryption, wrong-password rejection, independent profiles, backup restore, and conflict detection', async () => {
  const first = await createProfile('First User', 'test-password-123');
  const second = await createProfile('Second User', 'test-password-456');
  const state = { ...first.data, notes: { example: 'Private note' } };
  const saved = await saveProfile(first.profile, first.key, state);
  assert.ok(!JSON.stringify(saved).includes('Private note'));
  assert.notEqual(saved.encrypted.iv, first.profile.encrypted.iv);
  assert.equal((await unlockProfile(saved, 'test-password-123')).data.notes.example, 'Private note');
  await assert.rejects(unlockProfile(saved, 'wrong-password'));
  assert.equal((await unlockProfile(second.profile, 'test-password-456')).data.notes.example, undefined);
  await assert.rejects(saveProfile(first.profile, first.key, state), /Concurrent vault update/);
  await dailyBackup(saved);
  assert.equal(await db.backups.where('profileId').equals(first.profile.id).count(), 1);
  const backup = new File([JSON.stringify(makeBackup(saved))], 'backup.json', { type: 'application/json' });
  assert.equal((await readBackup(backup, 'test-password-123')).data.notes.example, 'Private note');
  await assert.rejects(readBackup(backup, 'wrong-password'));
  await deleteProfile(first.profile.id);
  assert.equal(await db.backups.where('profileId').equals(first.profile.id).count(), 0);
  assert.ok(await db.profiles.get(second.profile.id));
  db.close();
});

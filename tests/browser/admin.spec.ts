import { test, expect } from '@playwright/test';
import { once } from 'node:events';
import { createAdminServer } from '../../admin/server.mjs';

test('local administration dashboard renders real responses only after administrator login', async ({ page }, testInfo) => {
  // Test-only in-memory upstream; this never sends credentials to Supabase.
  const server = createAdminServer({ project: { url: 'https://pmf-test.supabase.co', key: 'sb_publishable_test' }, remoteFetch: async (url, options) => {
    if (new URL(url).pathname === '/auth/v1/token') return Response.json({ access_token: 'mock-admin-token', expires_in: 3600 });
    if (options.headers.Authorization !== 'Bearer mock-admin-token') return Response.json({}, { status: 403 });
    return Response.json({ generated_at: '2026-12-20T17:00:00Z', stats: { total: 2, online: 1, today: 2, week: 2, new_today: 1 }, installations: [
      { id: 'abc00001-abcd-0000-0000-000000000001', platform: 'Android', first_seen: '2026-12-20T15:00:00Z', last_seen: '2026-12-20T16:59:00Z', online: true },
      { id: 'abc00002-abcd-0000-0000-000000000002', platform: 'iOS', first_seen: '2026-12-19T15:00:00Z', last_seen: '2026-12-20T15:00:00Z', online: false },
    ] });
  }});
  server.listen(0, '127.0.0.1'); await once(server, 'listening');
  const address = server.address(); if (!address || typeof address === 'string') throw new Error('Missing server address');
  try {
    await page.goto(`http://127.0.0.1:${address.port}`);
    await expect(page.getByRole('heading', { name: 'Painel administrativo' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Acessos ao aplicativo.' })).toBeHidden();
    await page.getByLabel('E-mail administrativo').fill('admin@example.com');
    await page.getByLabel('Senha administrativa').fill('test-only');
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(page.getByRole('heading', { name: 'Acessos ao aplicativo.' })).toBeVisible();
    await expect(page.locator('#total')).toHaveText('2');
    await expect(page.locator('#online')).toHaveText('1');
    await expect(page.getByRole('row', { name: /Android.*Online/ })).toBeVisible();
    await expect(page.getByRole('row', { name: /iOS.*Offline/ })).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath('admin-dashboard-mock.png') });
    await page.getByLabel('Filtrar sistema').selectOption('iOS');
    await expect(page.getByRole('row', { name: /Android.*Online/ })).toHaveCount(0);
    await page.getByRole('button', { name: 'Sair' }).click();
    await expect(page.getByRole('heading', { name: 'Painel administrativo' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Acessos ao aplicativo.' })).toBeHidden();
  } finally {
    server.closeAllConnections(); await new Promise<void>(resolve => server.close(() => resolve()));
  }
});

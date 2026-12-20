import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createAdminServer } from '../admin/server.mjs';

test('local admin server rejects unauthorized requests and never exposes the upstream token', async () => {
  const calls: { path: string; authorization?: string; body: unknown }[] = [];
  const server = createAdminServer({ project: { url: 'https://test-project.supabase.co', key: 'sb_publishable_test' }, remoteFetch: async (url, options) => {
    const path = new URL(url).pathname;
    const body = JSON.parse(options.body);
    calls.push({ path, authorization: options.headers.Authorization, body });
    if (path === '/auth/v1/token') return Response.json({ access_token: body.email === 'owner@example.com' ? 'admin-token' : 'other-token', expires_in: 3600 });
    if (options.headers.Authorization !== 'Bearer admin-token') return Response.json({}, { status: 403 });
    return Response.json({ stats: { total: 1, online: 1, today: 1, week: 1, new_today: 1 }, installations: [] });
  }});
  server.listen(0, '127.0.0.1'); await once(server, 'listening');
  const address = server.address(); assert(address && typeof address !== 'string');
  const origin = `http://127.0.0.1:${address.port}`;
  const login = (email: string) => fetch(`${origin}/api/login`, { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: 'test-only' }) });
  try {
    assert.equal((await fetch(`${origin}/api/snapshot`)).status, 401);
    assert.equal(calls.length, 0);
    assert.equal((await fetch(`${origin}/api/login`, { method: 'POST', headers: { Origin: 'https://untrusted.example' }, body: '{}' })).status, 403);
    assert.equal((await login('other@example.com')).status, 403);
    const authorized = await login('owner@example.com'); assert.equal(authorized.status, 200);
    assert.deepEqual(await authorized.json(), { ok: true });
    const cookie = authorized.headers.get('set-cookie'); assert(cookie?.includes('HttpOnly') && cookie.includes('SameSite=Strict'));
    assert(!cookie.includes('admin-token'));
    const headers = { Cookie: cookie.split(';')[0] };
    const snapshot = await fetch(`${origin}/api/snapshot`, { headers }); assert.equal(snapshot.status, 200);
    assert.equal((await snapshot.json()).stats.total, 1);
    assert.equal((await fetch(`${origin}/api/logout`, { method: 'POST', headers: { ...headers, Origin: origin } })).status, 200);
    assert.equal((await fetch(`${origin}/api/snapshot`, { headers })).status, 401);
  } finally { server.closeAllConnections(); await new Promise<void>(resolve => server.close(() => resolve())); }
});

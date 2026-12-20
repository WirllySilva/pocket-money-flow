import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const config = {
  url: (process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '').replace(/\/$/, ''),
  key: process.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_PUBLISHABLE_KEY || '',
};
const validConfig = ({ url, key }) => /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url) && key.startsWith('sb_publishable_');
const staticFiles = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/admin.css', ['admin.css', 'text/css; charset=utf-8']],
  ['/admin.js', ['admin.js', 'text/javascript; charset=utf-8']],
]);

export function createAdminServer({ project = config, remoteFetch = fetch } = {}) {
  const sessions = new Map();
  const loginAttempts = [];
  const respond = (response, code, body, type = 'application/json; charset=utf-8') => {
    response.writeHead(code, { 'Content-Type': type });
    response.end(type.startsWith('application/json') ? JSON.stringify(body) : body);
  };
  async function remote(path, payload, token) {
    return remoteFetch(`${project.url}${path}`, {
      method: 'POST', headers: { apikey: project.key, 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(payload), signal: AbortSignal.timeout(15_000), redirect: 'error',
    });
  }
  function cookieId(request) { return /(?:^|;\s*)pmf_admin=([a-f0-9]{64})(?:;|$)/.exec(request.headers.cookie || '')?.[1]; }
  function clearCookie(response) { response.setHeader('Set-Cookie', 'pmf_admin=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0'); }
  async function readJson(request) {
    let raw = '';
    for await (const chunk of request) {
      raw += chunk;
      if (Buffer.byteLength(raw) > 4096) throw new Error('Request too large');
    }
    return JSON.parse(raw);
  }
  const server = createServer(async (request, response) => {
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('X-Frame-Options', 'DENY');
    response.setHeader('Referrer-Policy', 'no-referrer');
    response.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
    const host = `127.0.0.1:${server.address()?.port}`;
    if (request.headers.host !== host || (request.method === 'POST' && request.headers.origin !== `http://${host}`) || request.headers['sec-fetch-site'] === 'cross-site') {
      return respond(response, 403, { error: 'Acesso local obrigatório.' });
    }
    const path = request.url;
    const now = Date.now();
    for (const [id, session] of sessions) if (session.expires <= now) sessions.delete(id);
    try {
      if (request.method === 'GET' && staticFiles.has(path)) {
        const [file, mime] = staticFiles.get(path);
        return respond(response, 200, await readFile(new URL(file, import.meta.url)), mime);
      }
      if (request.method === 'GET' && path === '/api/status') {
        return respond(response, 200, { configured: validConfig(project), authenticated: sessions.has(cookieId(request)) });
      }
      if (!validConfig(project)) return respond(response, 503, { error: 'Configure o Supabase no arquivo .env.admin.' });
      if (request.method === 'POST' && path === '/api/login') {
        while (loginAttempts.length && now - loginAttempts[0] > 60_000) loginAttempts.shift();
        if (loginAttempts.length >= 6) return respond(response, 429, { error: 'Aguarde um minuto antes de tentar novamente.' });
        loginAttempts.push(now);
        let data;
        try { data = await readJson(request); } catch { return respond(response, 400, { error: 'Solicitação inválida.' }); }
        if (typeof data?.email !== 'string' || typeof data?.password !== 'string' || !data.email || !data.password) return respond(response, 400, { error: 'Informe e-mail e senha.' });
        const auth = await remote('/auth/v1/token?grant_type=password', { email: data.email, password: data.password });
        if (!auth.ok) return respond(response, 401, { error: 'Não foi possível entrar. Confira as credenciais administrativas.' });
        const details = await auth.json();
        if (typeof details.access_token !== 'string' || !Number.isFinite(details.expires_in) || details.expires_in <= 0) return respond(response, 502, { error: 'Resposta de autenticação inválida.' });
        const authorized = await remote('/rest/v1/rpc/pmf_admin_snapshot', {}, details.access_token);
        if (!authorized.ok) return respond(response, 403, { error: 'Esta conta não tem acesso administrativo ou o banco ainda não foi configurado.' });
        // Never send the Supabase JWT, refresh token or password to the dashboard.
        const id = randomBytes(32).toString('hex');
        sessions.delete(cookieId(request));
        const lifetime = Math.min(details.expires_in, 3600);
        sessions.set(id, { token: details.access_token, expires: now + lifetime * 1000 });
        response.setHeader('Set-Cookie', `pmf_admin=${id}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${lifetime}`);
        return respond(response, 200, { ok: true });
      }
      if (request.method === 'POST' && path === '/api/logout') {
        sessions.delete(cookieId(request)); clearCookie(response);
        return respond(response, 200, { ok: true });
      }
      if (request.method === 'GET' && path === '/api/snapshot') {
        const id = cookieId(request);
        const session = sessions.get(id);
        if (!session) return respond(response, 401, { error: 'Entre no painel administrativo.' });
        const result = await remote('/rest/v1/rpc/pmf_admin_snapshot', {}, session.token);
        if (result.status === 401 || result.status === 403) {
          sessions.delete(id); clearCookie(response);
          return respond(response, 401, { error: 'Sessão expirada ou acesso revogado. Entre novamente.' });
        }
        if (!result.ok) return respond(response, 502, { error: 'Não foi possível carregar os registros do Supabase.' });
        return respond(response, 200, await result.json());
      }
      return respond(response, 404, { error: 'Página não encontrada.' });
    } catch {
      return respond(response, 502, { error: 'Falha de comunicação. Verifique a internet e a configuração do Supabase.' });
    }
  });
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = 4310;
  createAdminServer().listen(port, '127.0.0.1', () => {
    console.log(`Pocket Money Flow Admin: http://127.0.0.1:${port}`);
    if (!validConfig(config)) console.log('Supabase is not configured. Follow docs/ACCESS-ANALYTICS.md.');
  });
}

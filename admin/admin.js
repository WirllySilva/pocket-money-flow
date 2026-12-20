const byId = id => document.getElementById(id);
let installations = [];
let timer;
let refreshing = false;
const dateFormat = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Fortaleza' });
const numberFormat = new Intl.NumberFormat('pt-BR');

async function api(path, body) {
  const result = await fetch(path, body === undefined ? { cache: 'no-store' } : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), cache: 'no-store' });
  const response = await result.json();
  if (!result.ok) throw Object.assign(new Error(response.error || 'Não foi possível carregar.'), { status: result.status });
  return response;
}
function loginScreen(message = '', configured = true) {
  clearInterval(timer); installations = []; byId('rows').replaceChildren();
  for (const id of ['total', 'online', 'today', 'week', 'new_today']) byId(id).textContent = '—';
  byId('dashboard').hidden = true; byId('logout').hidden = true; byId('login').hidden = false;
  byId('login-form').hidden = !configured; byId('login-status').textContent = message;
}
function renderRows() {
  const platform = byId('platform').value;
  const visible = installations.filter(item => platform === 'all' || item.platform === platform);
  const rows = visible.map(item => {
    const row = document.createElement('tr');
    for (const value of [String(item.id).slice(0, 12), item.platform === 'Other' ? 'Outros' : item.platform, dateFormat.format(new Date(item.first_seen)), dateFormat.format(new Date(item.last_seen))]) {
      const cell = document.createElement('td'); cell.textContent = value; row.append(cell);
    }
    const cell = document.createElement('td'); const state = document.createElement('span');
    state.className = item.online ? 'badge online' : 'badge'; state.textContent = item.online ? 'Online' : 'Offline'; cell.append(state); row.append(cell); return row;
  });
  byId('rows').replaceChildren(...rows); byId('empty').hidden = !!visible.length;
}
async function refresh() {
  if (refreshing) return;
  refreshing = true; byId('refresh').disabled = true;
  try {
    const data = await api('/api/snapshot');
    if (byId('dashboard').hidden) return;
    for (const id of ['total', 'online', 'today', 'week', 'new_today']) byId(id).textContent = numberFormat.format(data.stats[id]);
    installations = data.installations; renderRows();
    byId('status').textContent = `Atualizado em ${dateFormat.format(new Date(data.generated_at))} · atualização a cada 15 segundos`;
    byId('status').classList.remove('error');
  } catch (error) {
    if (error.status === 401) loginScreen(error.message);
    else { byId('status').textContent = `Dados não atualizados: ${error.message}`; byId('status').classList.add('error'); }
  } finally { refreshing = false; byId('refresh').disabled = false; }
}
function openDashboard() {
  byId('login').hidden = true; byId('dashboard').hidden = false; byId('logout').hidden = false;
  void refresh(); clearInterval(timer); timer = setInterval(() => { if (!document.hidden) void refresh(); }, 15_000);
}
byId('login-form').addEventListener('submit', async event => {
  event.preventDefault(); byId('login-button').disabled = true; byId('login-status').textContent = 'Entrando...';
  try { await api('/api/login', { email: byId('email').value, password: byId('password').value }); openDashboard(); }
  catch (error) { byId('login-status').textContent = error.message; }
  finally { byId('password').value = ''; byId('login-button').disabled = false; }
});
byId('logout').addEventListener('click', async () => { try { await api('/api/logout', {}); loginScreen(); } catch (error) { byId('status').textContent = error.message; } });
byId('refresh').addEventListener('click', refresh);
byId('platform').addEventListener('change', renderRows);
api('/api/status').then(status => {
  if (status.authenticated) openDashboard();
  else loginScreen(status.configured ? '' : 'Configuração pendente. Copie .env.example para .env.admin e configure a URL e a chave publicável do Supabase.', status.configured);
}).catch(error => loginScreen(error.message, false));

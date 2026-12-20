import { test, expect, type Page } from '@playwright/test';

async function createLocalProfile(page: Page) {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Entrar no seu perfil' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Entrar', exact: true })).toBeDisabled();
  await expect(page.getByLabel('Seu nome')).toHaveCount(0);
  await page.getByRole('button', { name: 'Criar perfil', exact: true }).click();
  await page.getByLabel('Seu nome').fill('Test User');
  await page.getByLabel('Senha local', { exact: true }).fill('test-password-123');
  await page.getByLabel('Confirme a senha').fill('test-password-123');
  await page.getByRole('button', { name: 'Criar perfil', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Olá, Test.' })).toBeVisible();
}

test('local profile, encrypted storage, transaction persistence and offline reload', async ({ page, context }) => {
  page.on('pageerror', error => console.log('Page error:', error.message));
  page.on('requestfailed', request => console.log('Request failed:', request.url(), request.failure()));
  await createLocalProfile(page);
  await page.getByRole('button', { name: 'Novo lançamento', exact: true }).first().click();
  await page.getByLabel('Valor (R$)').fill('123,45');
  await page.getByLabel('Descrição').fill('Test grocery');
  await page.getByLabel('Categoria').selectOption('groceries');
  await page.getByRole('button', { name: 'Salvar lançamento' }).click();
  await expect(page.getByText('Test grocery')).toBeVisible();
  const storage = await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => { const request = indexedDB.open('pocket-money-flow-v1'); request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
    const profiles = await new Promise<unknown>((resolve, reject) => { const request = db.transaction('profiles').objectStore('profiles').getAll(); request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
    db.close(); return JSON.stringify(profiles);
  });
  expect(storage).toContain('ciphertext');
  expect(storage).not.toContain('Test grocery');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await expect(page.getByText('Test grocery')).toBeVisible();
  const reopened = await context.newPage();
  await reopened.goto('/');
  await expect(reopened.getByText('Test grocery')).toBeVisible();
  await page.getByRole('navigation', { name: 'Navegação principal' }).getByRole('button', { name: 'Mais' }).click();
  await page.getByRole('button', { name: 'Sair do perfil' }).click();
  await expect(reopened.getByRole('heading', { name: 'Entrar no seu perfil' })).toBeVisible();
  await reopened.close();
  await page.reload();
  await page.getByLabel('Senha local', { exact: true }).fill('wrong-password');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Senha incorreta');
  await page.getByLabel('Senha local', { exact: true }).fill('test-password-123');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page.getByText('Test grocery')).toBeVisible();
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await context.setOffline(true);
  await page.goto('/');
  await expect(page.getByText('Test grocery')).toBeVisible();
  await context.setOffline(false);
});

test('driver records and mobile navigation', async ({ page }, testInfo) => {
  await createLocalProfile(page);
  await page.getByRole('button', { name: 'Motorista', exact: true }).click();
  await page.getByRole('button', { name: 'Lançamento', exact: true }).click();
  await page.getByRole('button', { name: 'Receita', exact: true }).click();
  await page.getByLabel('Valor (R$)').fill('100,00');
  await page.getByLabel('Descrição').fill('Test ride');
  await page.getByLabel('Categoria').selectOption('rides');
  await page.getByRole('button', { name: 'Salvar lançamento' }).click();
  await expect(page.getByText('Test ride')).toBeVisible();
  await page.getByRole('button', { name: 'Registrar', exact: true }).click();
  await page.getByLabel('Horas trabalhadas').fill('2');
  await page.getByLabel('Quilômetros rodados').fill('25');
  await page.getByLabel('Corridas realizadas').fill('3');
  await page.getByRole('button', { name: 'Salvar jornada' }).click();
  await expect(page.getByText('25 km', { exact: true })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('driver-desktop.png'), fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('navigation', { name: 'Navegação móvel' }).getByRole('button', { name: 'Início' }).click();
  await expect(page.getByText('Test ride')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
  await page.screenshot({ path: testInfo.outputPath('dashboard-mobile.png'), fullPage: true });
});

test('mobile-first layout fits phones, tablets, and desktops', async ({ page }) => {
  test.setTimeout(60_000);
  const widths = [320, 390, 768, 1024, 1360];
  const assertNoOverflow = async (width: number, screen: string) => {
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${screen} at ${width}px`).toBeTruthy();
  };

  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/');
  await assertNoOverflow(320, 'Sign-in');
  await createLocalProfile(page);

  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 });
    const mobile = width < 1024;
    const navigation = page.getByRole('navigation', { name: mobile ? /móvel/ : /principal/ });
    await expect(navigation).toBeVisible();
    const otherNavigation = page.getByRole('navigation', { name: mobile ? /principal/ : /móvel/ });
    await expect(otherNavigation).toBeHidden();
    for (const name of [/Início/, /Cartões/, /Relatórios/, /Mais/]) {
      await navigation.getByRole('button', { name }).click();
      await assertNoOverflow(width, name.source);
    }
    await page.getByRole('button', { name: 'Novo lançamento', exact: true }).first().click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await assertNoOverflow(width, 'Transaction form');
    await page.getByRole('button', { name: 'Fechar', exact: true }).click();
  }
});

test('login is the default and an encrypted backup restores data in a separate browser context', async ({ page, browser }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Entrar no seu perfil' })).toBeVisible();
  await page.getByRole('button', { name: 'Criar perfil', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Crie seu perfil' })).toBeVisible();
  await page.getByRole('button', { name: 'Voltar ao login' }).click();
  await expect(page.getByRole('heading', { name: 'Entrar no seu perfil' })).toBeVisible();
  await createLocalProfile(page);
  await page.getByRole('button', { name: 'Novo lançamento', exact: true }).first().click();
  await page.getByLabel('Valor (R$)').fill('45,00');
  await page.getByLabel('Descrição').fill('Portable expense');
  await page.getByLabel('Categoria').selectOption('groceries');
  await page.getByRole('button', { name: 'Salvar lançamento' }).click();
  await expect(page.getByText('Portable expense')).toBeVisible();
  await page.getByRole('navigation', { name: 'Navegação móvel' }).getByRole('button', { name: 'Mais' }).click();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exportar backup criptografado' }).click();
  const backupPath = await (await downloadPromise).path();

  const otherContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
  try {
    const otherPage = await otherContext.newPage();
    await otherPage.goto(page.url());
    await expect(otherPage.getByRole('heading', { name: 'Entrar no seu perfil' })).toBeVisible();
    await expect(otherPage.getByText('Nenhum perfil encontrado neste navegador.', { exact: false })).toBeVisible();
    await expect(otherPage.getByRole('button', { name: 'Entrar', exact: true })).toBeDisabled();
    await otherPage.getByRole('button', { name: 'Restaurar backup' }).click();
    await otherPage.getByLabel('Arquivo de backup').setInputFiles(backupPath);
    await otherPage.getByLabel('Senha do backup').fill('test-password-123');
    await otherPage.getByRole('button', { name: 'Restaurar perfil' }).click();
    await expect(otherPage.getByText('Portable expense')).toBeVisible();
    await otherPage.reload();
    await expect(otherPage.getByText('Portable expense')).toBeVisible();
  } finally {
    await otherContext.close();
  }

  await page.getByRole('navigation', { name: 'Navegação móvel' }).getByRole('button', { name: 'Início' }).click();
  await expect(page.getByText('Portable expense')).toBeVisible();
});

test('mobile mode switching, monetary masks and vertical-only transaction sheet', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 650 });
  await createLocalProfile(page);
  await page.getByRole('button', { name: 'Modo motorista' }).click();
  await expect(page.getByRole('heading', { name: 'Minha jornada.' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'driver');
  await page.screenshot({ path: testInfo.outputPath('driver-mobile.png'), fullPage: true });
  await page.getByRole('button', { name: 'Novo lançamento' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByLabel('Área')).toHaveValue('driver');
  const amount = dialog.getByLabel('Valor (R$)');
  for (const [digit, value] of [['1','0,01'],['2','0,12'],['3','1,23'],['4','12,34'],['5','123,45'],['6','1.234,56']]) {
    await amount.pressSequentially(digit);
    await expect(amount).toHaveValue(value);
  }
  await amount.press('Backspace');
  await expect(amount).toHaveValue('123,45');
  await expect(page.locator('body')).toHaveCSS('position', 'fixed');
  await expect(dialog).toHaveCSS('overflow-x', 'hidden');
  await expect(dialog).toHaveCSS('touch-action', 'pan-y');
  await expect(dialog).toHaveCSS('overflow-y', 'auto');
  await dialog.evaluate(element => { element.scrollLeft = 100; element.scrollTop = 80; });
  expect(await dialog.evaluate(element => element.scrollLeft)).toBe(0);
  expect(await dialog.evaluate(element => element.scrollTop)).toBeGreaterThan(0);
  await dialog.getByRole('button', { name: 'Fechar' }).click();
  await expect(page.locator('body')).not.toHaveCSS('position', 'fixed');
  await page.getByRole('button', { name: 'Editar', exact: true }).click();
  await page.getByLabel('Valor da meta (R$)').fill('150000');
  await expect(page.getByLabel('Valor da meta (R$)')).toHaveValue('1.500,00');
  await page.getByRole('button', { name: 'Salvar meta' }).click();
  await expect(page.getByText(/R\$\s*1\.500,00/)).toBeVisible();
  await page.getByRole('button', { name: 'Modo financeiro' }).click();
  await expect(page.getByRole('heading', { name: 'Olá, Test.' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.getByRole('navigation', { name: 'Navegação móvel' }).getByRole('button', { name: 'Cartões' }).click();
  await page.getByRole('button', { name: 'Novo cartão' }).click();
  await page.getByLabel('Nome do cartão').fill('Test card');
  await page.getByLabel('Limite (R$)').fill('250000');
  await expect(page.getByLabel('Limite (R$)')).toHaveValue('2.500,00');
  await page.getByRole('button', { name: 'Salvar cartão' }).click();
  await expect(page.getByText('Test card', { exact: true })).toBeVisible();
});

test('voluntary Pix support is available in both modes and works on compact phones and desktops', async ({ page }, testInfo) => {
  // Exercise the clipboard action without changing the host system clipboard.
  await page.addInitScript(() => {
    Object.defineProperty(navigator.clipboard, 'writeText', {
      configurable: true,
      value: async (value: string) => { document.documentElement.dataset.copiedPix = value; },
    });
  });
  await page.setViewportSize({ width: 320, height: 800 });
  await createLocalProfile(page);
  const supportButton = page.getByRole('button', { name: 'Apoiar o projeto' });
  await expect(supportButton).toBeVisible();
  expect(await page.locator('.mobile-header').evaluate(element => element.scrollWidth <= element.clientWidth)).toBeTruthy();
  await supportButton.click();
  const support = page.getByRole('dialog', { name: 'Apoie o projeto' });
  const keyField = support.getByLabel('Chave Pix', { exact: true });
  const key = await keyField.inputValue();
  expect(key).toBeTruthy();
  await expect(keyField).not.toBeEditable();
  await support.getByRole('button', { name: 'Copiar chave Pix' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-copied-pix', key);
  await expect(support.getByRole('button', { name: 'Chave copiada!' })).toBeVisible();
  await support.getByRole('button', { name: 'Fechar' }).click();
  await expect(page.getByRole('heading', { name: 'Olá, Test.' })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: testInfo.outputPath('support-header-mobile.png') });
  await page.getByRole('button', { name: 'Modo motorista' }).click();
  await supportButton.click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'driver');
  await expect(support).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('support-dialog-driver.png') });
  await page.evaluate(() => Object.defineProperty(navigator.clipboard, 'writeText', {
    configurable: true,
    value: async () => { throw new Error('Clipboard access denied'); },
  }));
  await support.getByRole('button', { name: 'Copiar chave Pix' }).click();
  await expect(support.getByRole('status')).toContainText('Selecione e copie a chave manualmente.');
  await expect(keyField).toBeFocused();
  await support.getByRole('button', { name: 'Fechar' }).click();
  await page.setViewportSize({ width: 1360, height: 900 });
  await supportButton.click();
  await expect(support).toBeVisible();
  await expect(support.getByText('Valor livre')).toBeVisible();
  await support.getByRole('button', { name: 'Fechar' }).click();
});

test('help guides installation and recovery before login and opens backup settings after login', async ({ page, context }, testInfo) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Como usar', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Como usar.' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Android · Chrome' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'iPhone · Safari' })).toBeVisible();
  await expect(page.getByText('O backup na nuvem não é automático;', { exact: false })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
  await page.getByRole('button', { name: 'Ir para restauração' }).click();
  await expect(page.getByRole('heading', { name: 'Recupere seu perfil' })).toBeVisible();
  await page.getByRole('button', { name: 'Voltar ao login' }).click();
  await createLocalProfile(page);

  const mobileNav = page.getByRole('navigation', { name: 'Navegação móvel' });
  await mobileNav.getByRole('button', { name: 'Mais' }).click();
  await page.getByRole('button', { name: /Como usar/ }).click();
  await expect(mobileNav.getByRole('button', { name: 'Mais' })).toHaveClass('active');
  await expect(page.getByRole('heading', { name: 'Fazer backup' })).toBeVisible();
  for (const width of [320, 390, 768, 1360]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `Help at ${width}px`).toBeTruthy();
  }
  await page.screenshot({ path: testInfo.outputPath('help-desktop.png'), fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: testInfo.outputPath('help-mobile.png'), fullPage: true });
  await page.getByRole('button', { name: 'Abrir configurações de backup' }).click();
  await expect(page.getByRole('heading', { name: 'Backup e segurança' })).toBeInViewport();
  await expect(page.getByRole('button', { name: 'Exportar backup criptografado' })).toBeVisible();
  await page.getByRole('switch', { name: 'Tema escuro' }).click();
  await expect(page.getByRole('switch', { name: 'Tema escuro' })).toBeChecked();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('button', { name: /Como usar/ }).click();
  await expect(page.getByRole('heading', { name: 'Como usar.' })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('help-dark.png') });
  await page.getByRole('button', { name: 'Voltar para Mais' }).click();
  await expect(page.getByRole('heading', { name: 'Configurações.' })).toBeVisible();
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await context.setOffline(true);
  await page.reload();
  await mobileNav.getByRole('button', { name: 'Mais' }).click();
  await page.getByRole('button', { name: /Como usar/ }).click();
  await expect(page.getByRole('heading', { name: 'Como evitar perder seus dados' })).toBeVisible();
  await context.setOffline(false);
});

test('privacy information is available before login and in settings without enabling statistics', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Privacidade e termos', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Política de privacidade' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Termos de uso' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
  await page.getByRole('button', { name: 'Voltar', exact: true }).click();
  await createLocalProfile(page);
  await page.getByRole('navigation', { name: 'Navegação móvel' }).getByRole('button', { name: 'Mais' }).click();
  await page.getByRole('button', { name: /Privacidade e termos/ }).click();
  await expect(page.getByRole('heading', { name: 'Estatísticas de acesso' })).toBeVisible();
  await expect(page.getByText(/Nenhuma permissão concedida|Monitoramento indisponível nesta versão/)).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('privacy-mobile.png') });
});

test('configured access statistics send only after opt-in and request deletion on opt-out', async ({ page }) => {
  test.skip(!process.env.VITE_SUPABASE_URL || !process.env.VITE_SUPABASE_PUBLISHABLE_KEY, 'Build and run with a dedicated mock Supabase configuration.');
  const requests: { name: string; body: Record<string, unknown> }[] = [];
  await page.route('https://*.supabase.co/rest/v1/rpc/pmf_*', async route => {
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST, OPTIONS' } });
    requests.push({ name: route.request().url().split('/').pop()!, body: route.request().postDataJSON() });
    return route.fulfill({ status: 200, contentType: 'application/json', headers: {'access-control-allow-origin': '*'}, body: 'true' });
  });
  await page.goto('/');
  const prompt = page.getByRole('region', { name: 'Estatísticas opcionais' });
  await expect(prompt).toBeVisible();
  expect(requests).toHaveLength(0);
  await prompt.getByRole('button', { name: 'Não permitir' }).click();
  await page.reload(); await expect(prompt).toHaveCount(0);
  expect(requests).toHaveLength(0);
  await page.getByRole('button', { name: 'Privacidade e termos', exact: true }).click();
  await page.getByRole('button', { name: 'Permitir estatísticas' }).click();
  await expect.poll(() => requests.length).toBe(1);
  expect(requests[0].name).toBe('pmf_record_access');
  expect(Object.keys(requests[0].body).sort()).toEqual(['p_platform', 'p_token']);
  const token = requests[0].body.p_token; expect(token).toMatch(/^[a-f0-9]{64}$/);
  await page.getByRole('button', { name: 'Não permitir' }).click();
  await expect.poll(() => requests.find(entry => entry.name === 'pmf_revoke_access')?.body.p_token).toBe(token);
  await expect(page.getByText('Compartilhamento desativado')).toBeVisible();
  await expect(page.getByText(/A exclusão do registro anterior está pendente/)).toHaveCount(0);
});

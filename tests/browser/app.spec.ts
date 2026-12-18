import { test, expect, type Page } from '@playwright/test';

async function createLocalProfile(page: Page) {
  await page.goto('/');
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
  await page.getByLabel('Senha local', { exact: true }).fill('wrong-password');
  await page.getByRole('button', { name: 'Desbloquear', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Senha incorreta');
  await page.getByLabel('Senha local', { exact: true }).fill('test-password-123');
  await page.getByRole('button', { name: 'Desbloquear', exact: true }).click();
  await expect(page.getByText('Test grocery')).toBeVisible();
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await context.setOffline(true);
  await page.goto('/');
  await page.getByLabel('Senha local', { exact: true }).fill('test-password-123');
  await page.getByRole('button', { name: 'Desbloquear', exact: true }).click();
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

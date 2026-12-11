import { test, expect, seed, note } from './helpers.js';

test.beforeEach(async ({ page }) => {
  await seed(page, {
    notebooks: [{ id: 'nba', name: 'Aノート', createdAt: 1 }, { id: 'nbb', name: 'Bノート', createdAt: 2 }],
    notes: [note('a', 'メモ', { notebookId: 'nba' })],
  });
});

const sidebar = page => page.locator('#notebookList .side-item').evaluateAll(els => els.map(e => e.firstChild.textContent));

test('one settings button on the home screen leads to every setting', async ({ page }) => {
  await page.goto('/');
  await page.click('#settingsBtn');
  await expect(page).toHaveURL(/#settings$/);
  await expect(page.locator('#settingsView h2')).toHaveText(['表示', '並び順', 'プレビュー', 'データ']);
  await expect(page.locator('#lastBackupNote')).toHaveText('まだ書き出していません');
});

test('theme: pick one, and back to following the device', async ({ page }) => {
  await page.goto('/#settings');
  await expect(page.locator('#setTheme')).toHaveValue('auto');
  await page.selectOption('#setTheme', 'green');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'green');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'green');
  await page.selectOption('#setTheme', 'auto');
  await expect(page.locator('html')).not.toHaveAttribute('data-theme', /./);
  await page.reload();
  await expect(page.locator('html')).not.toHaveAttribute('data-theme', /./);
});

test('notebook order: switch, and reset the dragged order (undoable)', async ({ page }) => {
  await page.goto('/#settings');
  await expect(page.locator('#resetNbOrder')).toBeDisabled();
  await page.locator('#notebookList [data-notebook="nbb"]').dragTo(page.locator('#notebookList [data-notebook="nba"]'), { targetPosition: { x: 20, y: 3 } });
  await expect.poll(() => sidebar(page)).toEqual(['Bノート', 'Aノート']);
  await expect(page.locator('#setNbOrder')).toHaveValue('custom');
  await expect(page.locator('#nbOrderNote')).toHaveText('ドラッグで決めた並びがあります');
  await page.click('#resetNbOrder');
  await expect.poll(() => sidebar(page)).toEqual(['Aノート', 'Bノート']);
  await expect(page.locator('#setNbOrder')).toHaveValue('name');
  await expect(page.locator('#resetNbOrder')).toBeDisabled();
  await page.click('#toastUndo');
  await expect.poll(() => sidebar(page)).toEqual(['Bノート', 'Aノート']);
  await page.selectOption('#setNbOrder', 'name');
  await expect.poll(() => sidebar(page)).toEqual(['Aノート', 'Bノート']);
});

test('note list sorting and preview text size go back to how they started', async ({ page }) => {
  await page.goto('/#list');
  await page.selectOption('#sortSelect', 'created');
  await page.click('#sortDir');
  await page.goto('/#settings');
  await expect(page.locator('#sortNote')).toHaveText('作成日順 · 昇順');
  await page.click('#resetSort');
  await expect(page.locator('#sortNote')).toHaveText('更新日順 · 降順');
  await expect(page.locator('#resetSort')).toBeDisabled();
  await page.goto('/#list');
  await expect(page.locator('#sortSelect')).toHaveValue('updated');

  await page.goto('/#settings');
  await expect(page.locator('#stageSizeNote')).toHaveText('22px');
  await page.click('#setStageUp');
  await page.click('#setStageUp');
  await expect(page.locator('#stageSizeNote')).toHaveText('26px');
  await page.goto('/#n/a');
  await page.click('#stageBtn');
  expect(await page.locator('#stageBody').evaluate(el => getComputedStyle(el).fontSize)).toBe('26px');
  await page.click('#stageExit');
  await page.goto('/#settings');
  await page.click('#resetStage');
  await expect(page.locator('#stageSizeNote')).toHaveText('22px');
});

test('data: export from the settings page and see the date', async ({ page }) => {
  await page.goto('/#settings');
  await Promise.all([page.waitForEvent('download'), page.click('#setExport')]);
  await expect(page.locator('#lastBackupNote')).not.toHaveText('まだ書き出していません');
});

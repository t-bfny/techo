import { test, expect, seed, readStore } from './helpers.js';

const sidebar = page => page.locator('#notebookList .side-item').evaluateAll(els => els.map(e => e.firstChild.textContent));

test.beforeEach(async ({ page }) => {
  await seed(page, {
    notebooks: [
      { id: 'nba', name: 'Aノート', createdAt: 1 },
      { id: 'nbb', name: 'Bノート', createdAt: 2 },
      { id: 'nbc', name: 'Cノート', createdAt: 3 },
    ],
  });
  await page.goto('/#list');
});

test('notebooks: by name until one is dragged, then in your order everywhere; undo and back to names', async ({ page }) => {
  await expect.poll(() => sidebar(page)).toEqual(['Aノート', 'Bノート', 'Cノート']);

  // drag C onto the top half of A: goes above it
  const a = page.locator('#notebookList [data-notebook="nba"]');
  await page.locator('#notebookList [data-notebook="nbc"]').dragTo(a, { targetPosition: { x: 20, y: 3 } });
  await expect.poll(() => sidebar(page)).toEqual(['Cノート', 'Aノート', 'Bノート']);
  await expect(page.locator('#toastMsg')).toHaveText('手動の並びに切り替えました');
  const orders = Object.fromEntries((await readStore(page, 'notebooks')).map(nb => [nb.id, nb.order]));
  expect(orders).toEqual({ nbc: 0, nba: 1, nbb: 2 });

  // the same order on the home screen, the notebooks page and the move menu; kept after a reload
  await page.reload();
  await expect.poll(() => sidebar(page)).toEqual(['Cノート', 'Aノート', 'Bノート']);
  await page.goto('/#home');
  await expect(page.locator('#homeNotebooks .side-item')).toHaveText([/^Cノート/, /^Aノート/, /^Bノート/]);
  await page.goto('/#notebooks');
  await expect(page.locator('#nbOrderSelect')).toHaveValue('custom');
  await expect(page.locator('.nb-row .nb-name .link-plain')).toHaveText(['Cノート', 'Aノート', 'Bノート']);

  // drag A onto the bottom half of B: goes below it
  await page.locator('#notebookList [data-notebook="nba"]').dragTo(page.locator('#notebookList [data-notebook="nbb"]'), { targetPosition: { x: 20, y: 30 } });
  await expect.poll(() => sidebar(page)).toEqual(['Cノート', 'Bノート', 'Aノート']);
  await expect(page.locator('#toastMsg')).toHaveText('ノートブックを並べ替えました');
  await page.click('#toastUndo');
  await expect.poll(() => sidebar(page)).toEqual(['Cノート', 'Aノート', 'Bノート']);

  // back to names from the page's selector; the dragged order is kept for later
  await page.selectOption('#nbOrderSelect', 'name');
  await expect.poll(() => sidebar(page)).toEqual(['Aノート', 'Bノート', 'Cノート']);
  // and from the sidebar heading's right-click menu
  await page.click('#nbHead', { button: 'right', position: { x: 5, y: 5 } });
  await page.click('#popover .menu-item:has-text("手動")');
  await expect.poll(() => sidebar(page)).toEqual(['Cノート', 'Aノート', 'Bノート']);
});

test('a new notebook goes to the end of your order', async ({ page }) => {
  await page.locator('#notebookList [data-notebook="nbc"]').dragTo(page.locator('#notebookList [data-notebook="nba"]'), { targetPosition: { x: 20, y: 3 } });
  await expect.poll(() => sidebar(page)).toEqual(['Cノート', 'Aノート', 'Bノート']);
  page.answer = '0番目のつもり';
  await page.click('#addNotebookBtn');
  await expect.poll(() => sidebar(page)).toEqual(['Cノート', 'Aノート', 'Bノート', '0番目のつもり']);
});

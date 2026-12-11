import { test, expect, seed, note } from './helpers.js';

const fontOf = (page, sel) => page.locator(sel).evaluate(el => getComputedStyle(el).fontFamily);

test('font setting: default, Meiryo, the browser sans-serif (named after the real font); applies everywhere and is remembered', async ({ page }) => {
  await seed(page, { notebooks: [{ id: 'nb1', name: 'マイノート', createdAt: 1 }], notes: [note('a', 'フォント確認')] });
  await page.goto('/#settings');
  const select = page.locator('#setFont');
  await expect(select).toHaveValue('system');
  expect(await fontOf(page, 'body')).toContain('Yu Gothic UI');
  await expect(select.locator('option')).toHaveText(['標準', 'メイリオ', /^ブラウザ標準/]);
  expect(await select.locator('option').nth(1).evaluate(el => getComputedStyle(el).fontFamily)).toContain('Meiryo'); // each choice in its own font

  await select.selectOption('meiryo');
  expect(await fontOf(page, 'body')).toMatch(/^"?Meiryo/);
  await page.goto('/#n/a');
  expect(await fontOf(page, '.tiptap')).toMatch(/^"?Meiryo/);
  expect(await fontOf(page, '#titleInput')).toMatch(/^"?Meiryo/);
  // set before the first paint: already there when the page's own script hasn't run yet
  await page.reload({ waitUntil: 'commit' });
  await page.waitForSelector('html[data-font="meiryo"]', { state: 'attached' });

  await page.goto('/#settings');
  await expect(select).toHaveValue('meiryo');
  await select.selectOption('browser');
  expect(await fontOf(page, 'body')).toBe('sans-serif');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-font', 'browser');
  await select.selectOption('system');
  await expect(page.locator('html')).not.toHaveAttribute('data-font', /./);
  expect(await fontOf(page, 'body')).toContain('Yu Gothic UI');
});

test('the browser default is named after the font it really is', async ({ page }) => {
  await page.goto('/#settings');
  const real = await page.evaluate(() => {
    const p = document.createElement('span');
    p.textContent = '永あア漢字の幅を測る Wwmil 0123456789';
    p.style.cssText = 'position:absolute;font-size:40px;white-space:nowrap';
    document.body.append(p);
    const w = f => { p.style.fontFamily = f; return p.getBoundingClientRect().width; };
    return { sans: w('sans-serif'), meiryo: w('"Meiryo", monospace'), mono: w('monospace') };
  });
  const label = page.locator('#setFont option').nth(2);
  if (Math.abs(real.meiryo - real.mono) > 0.5 && Math.abs(real.meiryo - real.sans) < 0.5) await expect(label).toHaveText('ブラウザ標準(メイリオ)');
  else await expect(label).toHaveText(/^ブラウザ標準/);
});

test('v0.20.0 saved this choice as "wikipedia": still the browser font', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.setItem('techo.font', JSON.stringify('wikipedia')));
  await page.goto('/#settings');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-font', 'browser');
  await expect(page.locator('#setFont')).toHaveValue('browser');
});

import { test, expect } from '@playwright/test';

const route = '/kien-thuc/gradient-descent/';

test('guide opens at example, explains the default, and supports keyboard exploration', async ({ page }) => {
  await page.goto(route);
  await page.locator('a[href="#cong-cu"]').first().click();
  const guide = page.getByRole('region', { name: 'Ví dụ nhanh: mô hình học từ 392 chiếc xe' });
  await expect(guide).toBeVisible();
  await expect(guide.locator('xpath=ancestor::*[@aria-busy]')).toHaveCount(0);
  await expect(guide.getByRole('radio', {name: 'Sau 10 bước'})).toBeChecked();
  const note = guide.locator('[data-step-note]:visible');
  await expect(note).toContainText('4,4 dặm/gallon');
  await guide.getByRole('radio', {name: 'Chưa học'}).check();
  await expect(note).toContainText('9,6 dặm/gallon');
  await guide.getByRole('radio', {name: 'Chưa học'}).press('ArrowRight');
  await expect(guide.getByRole('radio', {name: 'Sau 1 bước'})).toBeChecked();
  await expect(note).toContainText('8,1 dặm/gallon');
  await expect(guide.locator('line.fit:visible')).toHaveCount(1);
});

test('no JavaScript on mobile: presets still change the figure and result', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, reducedMotion: 'reduce', viewport: {width: 375, height: 812} });
  const page = await context.newPage();
  try {
    await page.goto(new URL(route, test.info().project.use.baseURL).href);
    const guide = page.locator('.gd-quick');
    await expect(guide.locator('[data-step-note]:visible')).toContainText('4,4 dặm/gallon');
    await guide.getByRole('radio', {name: 'Chưa học'}).check();
    await expect(guide.locator('[data-step-note]:visible')).toContainText('9,6 dặm/gallon');
    await expect(guide.locator('line.fit:visible')).toHaveAttribute('data-step','0');
    const rect = await guide.boundingBox();
    expect(rect!.x + rect!.width).toBeLessThanOrEqual(375);
  } finally { await context.close(); }
});

test('rate change updates result without starting motion; replay remains optional', async ({ page }) => {
  await page.emulateMedia({reducedMotion: 'reduce'});
  await page.goto(route);
  const lab = page.locator('[data-glass-lab="gradient-descent"]');
  await expect(lab).toHaveAttribute('aria-busy', 'false');
  await lab.locator('[data-chapter="2"]').click();
  const prior = await lab.locator('[data-metrics]').innerText();
  const preset = lab.getByRole('button', {name: 'Quá dài · 0,11'});
  await preset.click();
  await expect(preset).toHaveAttribute('aria-pressed','true');
  await expect(lab.locator('[data-play]')).toHaveAttribute('aria-pressed','false');
  await expect(lab.locator('[data-scrub]')).toHaveValue('1000');
  await expect(lab.locator('[data-metrics]')).not.toHaveText(prior);
  await expect(lab.locator('[data-metrics]')).toContainText('0,11');
  await expect(lab.locator('input[name="lr"]')).toHaveValue('0.11');
});

test('an existing shared-shell lab without the optional slot still starts on its canvas', async ({page}) => {
  await page.goto('/kien-thuc/batch-mini-batch-sgd/');
  const lab = page.locator('[data-glass-lab]');
  await expect(lab).toHaveAttribute('aria-busy','false');
  await expect(page.locator('.gd-quick')).toHaveCount(0);
  await expect(lab.locator(':scope > :first-child')).toHaveAttribute('data-screen','');
  await expect(lab.locator('canvas')).toBeVisible();
});

import { expect, test } from '@playwright/test';

// WebGL (3DGS) runs on SwiftShader in headless Chrome: ~8 s per frame for 1.25 M Gaussians on CPU, so the 3DGS
// test gets a longer budget and its layout checks wait for the main thread instead of polling.
test.use({ launchOptions: { executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] } });
test.describe.configure({ timeout: 360_000 });

const labs = [
  { category: 'kien-thuc', slug: 'nerf', metric: '22,48 dB' },
  { category: 'kien-thuc', slug: 'gaussian-splatting', metric: '22,48 dB' },
  { category: 'du-an', slug: 'synctalk', metric: '35,49 dB' },
  { category: 'du-an', slug: 'instag', metric: '33,63 dB' },
];

for (const { category, slug, metric } of labs) {
  test(`${slug}: cảnh thật mở được, bấm một điểm ảnh, đi hết bốn bước, đặt lại`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(`/${category}/${slug}/`);
    const lab = page.locator('[data-radiance-mode]');
    await expect(lab).toHaveAttribute('aria-busy', 'false', { timeout: 120_000 });
    await expect(lab.locator('[data-error]')).toBeHidden();
    await expect(lab.locator('[data-loading]')).toBeHidden();
    await expect(page.locator('iframe')).toHaveCount(0);
    await expect(lab.locator('.metrics')).toContainText(metric);
    await expect(lab.locator('[data-step-number]')).toHaveText('1/4');

    // Bốn bước, mỗi bước một câu dẫn khác nhau. 3DGS tự vào một góc chụp thật ở bước 3 để có danh sách hạt.
    const told = new Set<string>();
    for (const stage of [0, 1, 2, 3]) {
      const button = lab.locator(`[data-stage="${stage}"]`);
      await button.click();
      await expect(button).toHaveAttribute('aria-pressed', 'true');
      await expect(lab.locator('[data-step-number]')).toHaveText(`${stage + 1}/4`);
      told.add((await lab.locator('[data-step-description]').textContent())!);
    }
    expect(told.size).toBe(4);

    // Bấm một điểm ảnh: phần “đi dọc tia” và số liệu đổi sang tia ấy.
    const canvas = lab.locator('[data-scene-canvas]');
    if (slug !== 'instag') {
      const calc = lab.locator('[data-walk-calc]');
      await expect(calc).not.toBeEmpty();
      const before = await lab.locator('.rl-part:has([data-walk]) .rl-head p').textContent();
      const box = (await canvas.boundingBox())!;
      await canvas.click({ position: { x: box.width * 0.22, y: box.height * 0.68 } });
      await expect(lab.locator('.rl-part:has([data-walk]) .rl-head p')).not.toHaveText(before!);
    }

    // Bảng số nằm trong phần gập lại.
    await lab.locator('.rl-numbers > summary').click();
    await expect(lab.locator('[data-table] tbody tr').first()).toBeVisible();

    const slider = lab.locator('input[name="position"]');
    await lab.getByRole('button', { name: 'Đặt lại' }).click();
    await expect(lab.locator('[data-step-number]')).toHaveText('1/4');
    const initial = await slider.inputValue();
    await slider.fill(slug === 'nerf' ? '9' : slug === 'gaussian-splatting' ? '60' : '30');
    await lab.getByRole('button', { name: 'Đặt lại' }).click();
    await expect(slider).toHaveValue(initial);

    await page.setViewportSize({ width: 375, height: 812 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
    expect(await canvas.evaluate(element => element.getBoundingClientRect().width)).toBeGreaterThan(320);
    expect(errors).toEqual([]);
  });
}

for (const slug of ['synctalk', 'instag']) {
  test(`${slug}: reference video, render and audio share one frame clock`, async ({ page }) => {
    await page.goto(`/du-an/${slug}/`);
    const lab = page.locator('[data-radiance-mode]');
    await expect(lab).toHaveAttribute('aria-busy', 'false', { timeout: 60_000 });
    await expect.poll(() => lab.locator('[data-reference]').evaluate(media => (media as HTMLVideoElement).readyState)).toBeGreaterThanOrEqual(1);
    await lab.locator('input[name="position"]').fill('80');
    await expect.poll(() => lab.locator('[data-reference]').evaluate(media => (media as HTMLVideoElement).currentTime)).toBeCloseTo(3.22, 1);
    await expect.poll(() => lab.locator('[data-rendered]').evaluate(media => (media as HTMLVideoElement).currentTime)).toBeCloseTo(3.22, 1);
    await expect(lab.locator('[data-selection]').first()).toContainText('80');
    await lab.locator('[data-play]').click();
    await expect(lab.locator('[data-play]')).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(async () => Number(await lab.locator('input[name="position"]').inputValue()), { timeout: 15_000 }).toBeGreaterThan(80);
    await lab.locator('[data-play]').click();
    await expect(lab.locator('[data-play]')).toHaveAttribute('aria-pressed', 'false');
    expect(await lab.locator('[data-audio]').evaluate(media => (media as HTMLAudioElement).muted)).toBe(true);
  });
}

test('NeRF keeps working when the orbit slider moves while ray traces are still downloading', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  // Slow every trace download so the slider always moves mid-fetch (the reported "reading 'columns'" race).
  await page.route(/traces-\d+\.[a-zA-Z0-9_-]+\.bin$/, async route => { await new Promise(resolve => setTimeout(resolve, 400)); await route.continue(); });
  await page.goto('/kien-thuc/nerf/');
  const lab = page.locator('[data-radiance-mode]');
  await expect(lab).toHaveAttribute('aria-busy', 'false', { timeout: 60_000 });
  // Record every error message the lab ever shows, even one that a later refresh hides again.
  await lab.locator('[data-error]').evaluate(element => {
    const seen: string[] = []; (window as unknown as { labErrors: string[] }).labErrors = seen;
    new MutationObserver(() => { if (!(element as HTMLElement).hidden && element.textContent) seen.push(element.textContent); }).observe(element, { attributes: true, childList: true, characterData: true, subtree: true });
  });
  const slider = lab.locator('input[name="position"]');
  for (const value of ['3', '9', '17', '22', '5', '30', '12']) { await slider.fill(value); await page.waitForTimeout(60); }
  await expect(lab.locator('.rl-part:has([data-walk]) .rl-head p')).toContainText('120°', { timeout: 10_000 });
  await expect(lab.locator('[data-error]')).toBeHidden();
  expect(await page.evaluate(() => (window as unknown as { labErrors: string[] }).labErrors)).toEqual([]);
  await expect(lab.locator('[data-walk-calc]')).not.toBeEmpty();
  expect(errors).toEqual([]);
});

test('3DGS pixel inspector reproduces the CUDA colour for the selected test view', async ({ page }) => {
  await page.goto('/kien-thuc/gaussian-splatting/');
  const lab = page.locator('[data-radiance-mode]');
  await expect(lab).toHaveAttribute('aria-busy', 'false', { timeout: 120_000 });
  await lab.locator('[data-view]').selectOption('2');
  await page.evaluate(() => { document.documentElement.dataset.mode = 'engineer'; document.dispatchEvent(new CustomEvent('modechange', { detail: { mode: 'engineer' } })); });
  await expect(lab.locator('.rl-part:has([data-walk]) .rl-head p')).toContainText('0229');
  const rows = await lab.locator('[data-readout] div').evaluateAll(items => items.map(item => [item.querySelector('dt')?.textContent, item.querySelector('dd')?.textContent]));
  const colour = rows.find(([label]) => /Màu điểm ảnh|Màu tính lại|Màu C/.test(label ?? '') && !/CUDA/.test(label ?? ''))?.[1], cuda = rows.find(([label]) => /CUDA/.test(label ?? ''))?.[1];
  const numbers = (text = '') => text!.split(' ; ').map((part) => Number(part.replace(',', '.')));
  expect(numbers(colour!), JSON.stringify(rows)).toEqual(numbers(cuda!));
});

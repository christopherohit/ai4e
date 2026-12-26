import { expect, test } from '@playwright/test';
import { posts } from './lessons';

/** Hình ô ly và hình canvas: mở được, đi hết các bước, không lỗi. Công cụ gốc của Polo Club có test riêng. */
const external = ['cnn-explainer', 'transformer-explainer', 'ganlab', 'dodrio', 'fairvis', 'viscuit', 'energyvis'];
const special = ['sdvx-modeler', 'medlab-body-atlas', 'nerf-explainer', 'gaussian-splatting-explainer', 'synctalk', 'instag', 'bswmd'];

for (const { id, url, viz } of posts.filter((post) => post.viz && !external.includes(post.viz) && !special.includes(post.viz))) {
  test(`${id}: hình đi hết các bước`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    const explorer = page.locator('[data-explorer]').first();

    if (await explorer.count()) {
      await expect(explorer).toHaveAttribute('aria-busy', 'false');
      const title = explorer.locator('.ex-guide__title span');
      if (await title.count()) {
        const total = Number((await title.textContent())!.split('/')[1]);
        const next = explorer.getByRole('button', { name: 'Bước sau' });
        for (let step = 2; step <= total; step++) { await next.click(); await expect(title).toHaveText(`${step}/${total}`); }
        await expect(next).toBeDisabled();
      }
      const cell = explorer.locator('.ex-cell:visible').last();
      if (await cell.count()) { await cell.click(); await expect(explorer.locator('.ex-cell.is-on')).toHaveCount(1); await expect(explorer.locator('[data-calc]')).not.toBeEmpty(); }
    } else {
      const lab = page.locator('[data-glass-lab]').first();
      await expect(lab).toHaveAttribute('aria-busy', 'false');
      const next = lab.locator('[data-next]'), count = lab.locator('[data-count]');
      await expect(next).toHaveText('Bắt đầu');
      await next.click();
      await expect(count).toHaveText(/^1\/\d+$/);
      await next.click();
      await expect(count).toHaveText(/^2\/\d+$/);
      for (const chapter of await lab.locator('[data-chapter]').all()) { await chapter.click(); await expect(chapter).toHaveAttribute('aria-pressed', 'true'); }
    }
    expect(errors, viz).toEqual([]);
  });
}

test('chỉ vào một ô thì các ô nguồn sáng lên và phép tính hiện ra', async ({ page }) => {
  await page.goto('/kien-thuc/attention-qkv-tinh-tay/');
  const cell = page.locator('[data-block="s"] .ex-cell').first();
  await cell.hover();
  await expect(cell).toHaveClass(/is-on/);
  await expect(page.locator('.ex-cell.is-src').first()).toBeVisible();
  await expect(page.locator('[data-calc] mark')).toBeVisible();
});

test('hình co lại cho vừa màn hình hẹp thay vì bị cắt', async ({ page }) => {
  await page.setViewportSize({ width: 1180, height: 900 });
  await page.goto('/kien-thuc/attention-qkv-tinh-tay/');
  await expect.poll(() => page.locator('.ex-flow').evaluate((flow) => flow.scrollWidth - flow.clientWidth)).toBeLessThanOrEqual(2);
});

test('diffusion: gạt hết cát thì ra một bức tranh đã học, dặn mèo thì ra mèo', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/kien-thuc/diffusion-explainer/');
  const lab = page.locator('[data-explorer="diffusion-steps-explainer"]');
  for (let step = 0; step < 3; step++) await lab.getByRole('button', { name: 'Bước sau' }).click();
  await expect(lab.locator('.df-item', { hasText: 'nhà kín cửa' })).toContainText('100%');
  await lab.getByRole('button', { name: 'mèo', exact: true }).last().click();
  await lab.getByRole('button', { name: 'Gạt hết một lượt' }).click();
  await expect(lab.locator('.df-item:not(.is-off) b')).toHaveText(/mèo/);
});

test('mở công cụ Stable Diffusion thật chỉ khi người đọc bấm vào', async ({ page }) => {
  const asked: string[] = [];
  page.on('request', (request) => { if (request.url().includes('/native/diffusion-explainer/')) asked.push(request.url()); });
  await page.goto('/kien-thuc/diffusion-explainer/');
  await page.waitForTimeout(800);
  expect(asked).toEqual([]);
  await page.locator('#cong-cu-goc').click();
  await expect(page.locator('#native-tool-root #text-vector-generator-container')).toBeVisible();
});

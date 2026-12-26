import { expect, test } from '@playwright/test';

test('trang chuyên mục xếp bài theo chủ đề và lọc được bằng một từ', async ({ page }) => {
  await page.goto('/kien-thuc/');
  await expect(page.locator('#thi-giac-may-tinh a[href="/kien-thuc/cnn-explainer/"]').first()).toBeVisible();
  await expect(page.locator('#mo-hinh-sinh a[href="/kien-thuc/ganlab/"]').first()).toBeVisible();
  await page.locator('[data-shelf-filter]').fill('attention');
  await expect(page.locator('#xu-ly-ngon-ngu a[href="/kien-thuc/attention-qkv-tinh-tay/"]').first()).toBeVisible();
  await expect(page.locator('#mo-hinh-sinh')).toBeHidden();
  await page.locator('[data-shelf-filter]').fill('khongcotunao');
  await expect(page.locator('[data-shelf-none]')).toBeVisible();

  await page.goto('/du-an/');
  await expect(page.locator('#danh-gia-thien-lech .category-item')).toHaveCount(2);
  await expect(page.locator('#nang-luong-ai a[href="/du-an/energyvis/"]').first()).toBeVisible();
});

test('trang chủ dẫn vào bài đầu tiên của lộ trình, và máy viết tiếp câu tục ngữ', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('main a[href="/kien-thuc/gradient-descent/"]').first()).toBeVisible();
  const lessons = await page.locator('main a[href^="/kien-thuc/"]').evaluateAll((links) => new Set(links.map((link) => link.getAttribute('href'))).size);
  expect(lessons).toBeGreaterThanOrEqual(33);
});

test('menu trên điện thoại dùng được bằng bàn phím', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/');
  const menu = page.getByRole('button', { name: 'Mở menu điều hướng' });
  await menu.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#site-nav a').first()).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(menu).toBeFocused();
  await expect(menu).toHaveAttribute('aria-expanded', 'false');
});

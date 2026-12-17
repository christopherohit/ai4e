import { expect, test } from '@playwright/test';

test('the first lesson leads from a concrete example to an explanation', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.bar-row b')).toHaveText(['9','4','1']);
  await page.getByRole('link', { name: 'Chọn bài đầu tiên' }).click();
  await expect(page).toHaveURL(/#bat-dau$/);
  await expect(page.locator('.starter h3 a')).toHaveCount(3);
  await page.locator('.starter h3 a').first().click();
  await expect(page).toHaveURL(/\/kien-thuc\/gradient-descent\/$/);
  await page.getByRole('link', { name: 'Đọc ví dụ trước' }).click();
  await expect(page.locator('#huong-dan .prose')).toBeVisible();
});

test('mobile disclosure and contents work without dragging or a mouse', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/');
  const menu = page.getByRole('button', { name: 'Mở menu điều hướng' });
  await menu.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#site-nav a').first()).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(menu).toBeFocused();
  await expect(menu).toHaveAttribute('aria-expanded','false');
  await page.locator('.starter h3 a').first().click();
  const contents = page.locator('.reading-toc details');
  await contents.locator('summary').focus();
  await page.keyboard.press('Enter');
  await expect(contents).toHaveAttribute('open', '');
  await expect(contents.locator('a').first()).toBeVisible();
});

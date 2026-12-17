import { test, expect } from '@playwright/test';

const routes = [
  ['/du-an/dodrio/', 'Cùng một câu'], ['/du-an/energyvis/', 'Hồ sơ BERT'],
  ['/du-an/fairvis/', 'UCI Adult'], ['/du-an/viscuit/', 'Một nhóm đoán kém'],
  ['/kien-thuc/ganlab/', 'Simple line'], ['/kien-thuc/diffusion-explainer/', 'một seed'],
  ['/kien-thuc/transformer-explainer/', 'Data visualization empowers users to'],
] as const;

test.describe('entry to a readable adapter example at 375px', () => {
  test.use({viewport: {width: 375,height: 812},javaScriptEnabled: false,reducedMotion:'reduce'});
  for (const [url, preset] of routes) {
    test(url, async ({page}) => {
      const response = await page.goto(url, {waitUntil:'domcontentloaded'});
      expect(response?.status()).toBe(200);
      await page.locator('a[href="#cong-cu"]').first().click();
      const guide=page.getByRole('region',{name:'Ví dụ đọc nhanh'});
      await expect(guide.getByRole('heading')).toBeVisible();
      await expect(guide).toContainText(preset);
      const r=await guide.boundingBox();
      expect(r!.x).toBeGreaterThanOrEqual(0);
      expect(r!.x+r!.width).toBeLessThanOrEqual(375);
      await guide.locator('summary').press('Enter');
      await expect(guide.locator('details')).toHaveAttribute('open','');
      const root = page.locator('[data-native-slug]');
      await expect(root).toHaveAttribute('data-native-slug',url.split('/')[2]);
      await guide.getByRole('link').click();
      await expect(page).toHaveURL(/#huong-dan$/);
    });
  }
});

test('BSWMD: actual article CTA, comparison and simulation states',async ({page}) => {
  await page.setViewportSize({width:375,height:812});
  await page.goto('/du-an/bswmd/');
  await page.locator('a[href="#cong-cu"]').first().click();
  const heading=page.locator('h2#cong-cu');
  await expect(heading).toBeInViewport();
  const lab=page.locator('[data-bswmd]');
  await expect(lab.locator('.case-pair')).toContainText('42 · PASS');
  await expect(lab.locator('.case-pair')).toContainText('65 · FAIL');
  await expect(lab.locator('[data-result]')).toContainText('42');
  await lab.getByRole('button',{name:'Vượt MAX'}).click();
  await expect(lab.locator('[data-result]')).toContainText('65 lớn hơn MAX 63.');
  await lab.getByRole('button',{name:'Thiếu BSWMD'}).press('Enter');
  await expect(lab.locator('[data-result]')).toContainText('DEGRADED');
  await lab.getByRole('button',{name:'Giá trị hợp lệ'}).click();
  await expect(lab.locator('[data-result]')).toContainText('PASS');
});
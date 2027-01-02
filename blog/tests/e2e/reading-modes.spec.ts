import { expect, test } from '@playwright/test';
import { lessons } from './lessons';

const attention = '/kien-thuc/attention-qkv-tinh-tay/';
const tab = (name: string) => `[data-mode-switch] button:has-text("${name}")`;

test('một bài, ba cách đọc: đổi thẻ là đổi chữ, hình và mục lục', async ({ page }) => {
  await page.goto(attention);
  await expect(page.locator('html')).toHaveAttribute('data-mode', 'beginner');
  await expect(page.locator('.mode-block:visible')).toHaveCount(1);
  const guide = page.locator('.ex-guide__text').first();
  const before = await guide.textContent();

  await page.locator(tab('Kỹ thuật')).click();
  await expect(page.locator('html')).toHaveAttribute('data-mode', 'engineer');
  await expect(page.locator('.mode-block[data-for="engineer"]')).toBeVisible();
  await expect(page.locator('.mode-block[data-for="beginner"]')).toBeHidden();
  await expect(guide).not.toHaveText(before!);
  await expect(page.locator('.lesson-toc a:visible').first()).toBeVisible();

  await page.locator(tab('Chuyên gia')).click();
  await expect(page.locator('.mode-block[data-for="expert"]')).toBeVisible();
  await expect(page.locator(tab('Chuyên gia'))).toHaveAttribute('aria-pressed', 'true');
});

test('nhớ cách đọc cho bài sau, và liên kết chia sẻ mở đúng cách đọc', async ({ page, context }) => {
  await page.goto(attention);
  await page.locator(tab('Kỹ thuật')).click();
  await expect(page).toHaveURL(/\?doc=ky-thuat$/);
  await page.goto('/kien-thuc/causal-mask-khong-nhin-tuong-lai/');
  await expect(page.locator('html')).toHaveAttribute('data-mode', 'engineer');

  const fresh = await context.browser()!.newPage();
  await fresh.goto(new URL(`${attention}?doc=chuyen-gia`, page.url()).href);
  await expect(fresh.locator('.mode-block[data-for="expert"]')).toBeVisible();
  await fresh.close();
});

test('liên kết tới một đề mục của bản khác thì mở đúng bản đó', async ({ page }) => {
  await page.goto(attention);
  const id = await page.locator('.mode-block[data-for="expert"] h2').last().getAttribute('id');
  await page.goto('about:blank');
  await page.goto(`${attention}#${id}`);
  await expect(page.locator('html')).toHaveAttribute('data-mode', 'expert');
  await expect(page.locator(`[id="${id}"]`)).toBeInViewport();
});

test('chữ gọi hình: mở đúng bước rồi quay về đúng câu đang đọc', async ({ page }) => {
  await page.goto('/kien-thuc/quantization/');
  const link = page.locator('.mode-block[data-for="beginner"] [data-try-step="4"]');
  await link.scrollIntoViewIfNeeded();
  await link.click();
  await expect(page.locator('.ex-guide__title')).toContainText('4/5');
  await expect(page.locator('.ex-guide')).toBeInViewport();
  await page.getByRole('button', { name: 'Đọc tiếp chỗ vừa rồi' }).click();
  await expect(link).toBeInViewport();
  await expect(link).toBeFocused();
  await expect(page.locator('.try-back')).toHaveCount(0);
});

test('trắc nghiệm trả lời ngay vì sao đúng, vì sao sai', async ({ page }) => {
  await page.goto('/kien-thuc/quantization/');
  const quiz = page.locator('.mode-block[data-for="beginner"]').locator('button', { hasText: 'Vì số to bất thường' });
  await quiz.click();
  await expect(page.locator('.mode-block[data-for="beginner"]')).toContainText('Nhóm càng nhỏ thì thiệt hại càng nhỏ');
});

test('bài chưa có ba cách đọc nói rõ điều đó', async ({ page }) => {
  await page.goto('/kien-thuc/svm/');
  if (await page.locator('[data-mode-switch]').count()) return; // đã được viết lại
  await expect(page.locator('.lesson-single')).toContainText('mới có bản kỹ thuật');
});

test.describe('điện thoại', () => {
  test.use({ viewport: { width: 375, height: 812 }, hasTouch: true });
  for (const { id, url } of lessons) for (const mode of ['de-hieu', 'ky-thuat', 'chuyen-gia']) {
    test(`${id} (${mode}) không tràn ngang`, async ({ page }) => {
      await page.goto(`${url}?doc=${mode}`, { waitUntil: 'domcontentloaded' });
      await page.evaluate(() => document.fonts.ready);
      await expect(page.locator('.mode-block:visible')).toHaveCount(1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
    });
  }
});

test('phiếu kiểm tra: chấm ngay, nhớ bài làm, chỉ chỗ đọc lại và cho làm lại câu sai', async ({ page }) => {
  await page.goto('/kien-thuc/gradient-descent/?doc=de-hieu');
  const deck = page.locator('.deck:visible');
  await expect(deck).toHaveCount(1);
  await expect(deck.locator('.ask:visible')).toHaveCount(1);
  await deck.locator('.ask:visible .pick:not([data-right])').first().click();
  await expect(deck.locator('.ask:visible [data-reply]')).toContainText('Chưa đúng.');
  await expect(deck.locator('.ask:visible .pick.is-right')).toHaveCount(1);
  await deck.locator('.ask:visible [data-next]').click();
  for (let index = 1; index < 15; index += 1) {
    await expect(deck.locator('.ask:visible .ask__no')).toHaveText(`Câu ${index + 1}`);
    await deck.locator('.ask:visible .pick[data-right]').click();
    await deck.locator('.ask:visible [data-next]').click();
  }
  await expect(deck.locator('[data-score]')).toHaveText('Đúng 14 trên 15 câu');
  await expect(deck.locator('[data-again-list] a')).toHaveCount(1);
  await page.reload();
  await expect(page.locator('.deck:visible [data-score]')).toHaveText('Đúng 14 trên 15 câu');
  await page.locator('.deck:visible [data-redo-wrong]').click();
  await page.locator('.deck:visible .ask:visible .pick[data-right]').click();
  await page.locator('.deck:visible .ask:visible [data-next]').click();
  await expect(page.locator('.deck:visible [data-score]')).toHaveText('Đúng 15 trên 15 câu');
  // Mỗi cách đọc một phiếu riêng, chưa ai đụng tới.
  await page.locator('[data-mode-switch] [data-set-mode="expert"]').click();
  await expect(page.locator('.deck:visible .ask:visible .ask__no')).toHaveText('Câu 1');
});

test('trò thả bi: bước 0,2 trúng đáy, bước 0,5 văng ra khỏi bát', async ({ page }) => {
  await page.goto('/kien-thuc/gradient-descent/?doc=de-hieu');
  const bowl = page.locator('[data-bowl]'), step = bowl.locator('[data-step]');
  await bowl.locator('label', { hasText: /^0,2$/ }).click();
  await step.click();
  await expect(bowl.locator('[data-say]')).toContainText('Giờ đoán 3 đồng, sai số 0. Tới đáy rồi.');
  await expect(step).toBeDisabled();
  await bowl.locator('label', { hasText: /^0,5$/ }).click();
  for (let index = 0; index < 3; index += 1) await step.click();
  await expect(bowl.locator('[data-say]')).toContainText('văng ra khỏi bát');
});

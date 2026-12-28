import { test, expect } from '@playwright/test';
import { DODRIO_WORDS, serveDodrioData } from './fixtures/dodrio';

/** Công cụ gốc của Polo Club, mount thẳng vào bài. Ba tệp lớn lấy từ trang của nhóm tác giả khi không có bản trên máy:
 *  trọng số GPT-2, ảnh của Diffusion Explainer, dữ liệu của Dodrio (ở đây thay bằng một câu mẫu nhỏ). */
const tools = [
  ['du-an', 'dodrio', '.graph-container'],
  ['du-an', 'fairvis', '#root button'],
  ['du-an', 'energyvis', '#energymap svg'],
  ['du-an', 'viscuit', '#selection .subgroup-entry-image-display img'],
  ['kien-thuc', 'diffusion-explainer', '#text-vector-generator-container'],
  ['kien-thuc', 'ganlab', 'gan-lab #iteration-count'],
  ['kien-thuc', 'transformer-explainer', '.main-section.active .nodes'],
];
for (const [category, slug, selector] of tools) {
  test(`${slug} mounts directly without iframe`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    const failed: string[] = [];
    page.on('response', response => {
      if (response.url().startsWith('http://127.0.0.1:') && response.status() >= 400) failed.push(`${response.status()} ${response.url()}`);
    });
    if (slug === 'dodrio') await serveDodrioData(page);
    await page.goto(`/${category}/${slug}/`, { waitUntil: 'domcontentloaded' });
    if (await page.locator('#cong-cu-goc').count()) await page.locator('#cong-cu-goc').click();
    await expect(page.locator('iframe')).toHaveCount(0);
    await expect(page.locator(`#native-tool-root ${selector}`).first()).toBeVisible({ timeout: 20000 });
    await expect(page.locator('#native-tool-root')).toHaveAttribute('aria-busy', 'false');
    await expect.poll(() => page.locator('#native-tool-root').evaluate(element => element.scrollHeight - element.clientHeight)).toBeLessThanOrEqual(2);
    if (slug === 'dodrio') {
      const root = page.locator('#native-tool-root');
      // Chữ trong câu là dữ liệu: “out”, “not”, “real” không được dịch như tên nút.
      await expect(root.locator('.graph-container .node-text')).toHaveText(['[CLS]', ...DODRIO_WORDS, '[SEP]']);
      await expect(root.locator('.token-group .text-token-arc')).toHaveText(DODRIO_WORDS);
      // Đủ 12 cột đầu trong khung, tiêu đề không đè lên hàng số, và dưới hình không có khoảng trống.
      const layout = await root.evaluate(element => {
        const box = (target: Element) => target.getBoundingClientRect();
        const names = [...element.querySelectorAll('.lower-atlas-container .head-name-group text')].map(box);
        return { columns: names.length, over: Math.max(...names.map(name => name.right)) - box(element).right, gap: Math.min(...names.map(name => name.top)) - box(element.querySelector('.lower-atlas-label')!).bottom, blank: box(element).bottom - box(element.querySelector('.main-content')!).bottom };
      });
      expect(layout.columns).toBe(12);
      expect(layout.over).toBeLessThanOrEqual(0);
      expect(layout.gap).toBeGreaterThanOrEqual(0);
      expect(layout.blank).toBeLessThan(24);
      // Dữ liệu về rất nhanh thì bảng chi tiết từng co lại còn một góc.
      await root.locator('.lower-atlas-container .expand-button').click();
      await expect.poll(async () => (await root.locator('.atlas-svg-full').boundingBox())!.width).toBeGreaterThan(600);
    }
    if (slug === 'energyvis') {
      await page.locator('#native-tool-root').getByRole('button', { name: 'BERT', exact: true }).click();
      await expect(page.locator('#native-tool-root #energymap svg').first()).toBeVisible();
    }
    if (slug === 'fairvis') {
      await page.locator('#native-tool-root').getByRole('button', { name: 'Chọn', exact: true }).first().click();
      await expect(page.locator('#native-tool-root')).not.toContainText('Chọn bộ dữ liệu');
    }
    if (slug === 'ganlab') {
      const count = page.locator('#native-tool-root #iteration-count');
      const before = await count.textContent();
      await page.locator('#native-tool-root #play-pause-button').click();
      await expect(count).not.toHaveText(before!);
      await page.locator('#native-tool-root #play-pause-button').click();
    }
    if (slug === 'viscuit') {
      await page.locator('#native-tool-root #selection .subgroup-entry').first().dispatchEvent('click');
      await expect(page.locator('#native-tool-root #neurons')).not.toBeEmpty();
    }
    if (slug === 'diffusion-explainer') {
      await page.locator('#native-tool-root #controller-timestep-slider').fill('20');
      await expect(page.locator('#native-tool-root #generated-image')).toHaveAttribute('src', /_20\.jpg$/);
      await expect(page.locator('#native-tool-root')).toContainText('Text Representation');
    }
    if (slug === 'transformer-explainer') {
      await page.setViewportSize({ width: 1920, height: 1080 });
      await expect.poll(() => page.locator('#native-tool-root').evaluate(element => element.scrollWidth - element.clientWidth)).toBeLessThanOrEqual(2);
      await expect(page.locator('#native-tool-root .transformer-toolbar')).toBeVisible();
      const mlpPath = page.locator('#native-tool-root g.mlpUp path').first();
      await mlpPath.dispatchEvent('click');
      const popup = page.locator('#native-tool-root .mlp-weight-popover[role="group"]');
      await expect(popup).toBeVisible();
      await expect.poll(() => popup.evaluate(element => getComputedStyle(element).opacity)).toBe('1');
      const canvasBounds = await page.locator('#native-tool-root .transformer-canvas').boundingBox();
      const popupBounds = await popup.boundingBox();
      expect(popupBounds!.y).toBeGreaterThanOrEqual(canvasBounds!.y);
      expect(popupBounds!.y + popupBounds!.height).toBeLessThanOrEqual(canvasBounds!.y + canvasBounds!.height);
      await mlpPath.dispatchEvent('click');
      await expect(popup).toHaveCount(0);
      const root = page.locator('#native-tool-root');
      const nextBlock = root.locator('[data-click="transformer-block-next-btn"]');
      for (let block = 2; block <= 12; block++) {
        await expect(nextBlock).toBeEnabled();
        await nextBlock.click();
        await expect(root.locator('.transformer-bounding-title .title-text')).toHaveText(`Transformer Block ${block}`);
        if (block < 12) await expect(nextBlock).toBeEnabled();
        await expect.poll(() => root.evaluate(element => element.scrollWidth - element.clientWidth)).toBeLessThanOrEqual(2);
        expect(await root.evaluate(element => element.scrollLeft)).toBe(0);
      }
      expect(await root.evaluate(element => getComputedStyle(element).overflowY)).toBe('hidden');
      // Cột kết quả phải hiện cả chữ, không chỉ phần trăm: chữ nằm tràn sang trái cột nên rất dễ bị cắt mất.
      const word = root.locator('.softmax .first-column .token-string .text-box span').first();
      await expect(word).toHaveText(/\S/);
      const hit = await word.evaluate(element => { const box = element.getBoundingClientRect(); return element === document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2); });
      expect(hit, 'chữ ứng viên không bị lớp nào che').toBe(true);
      await expect(root.getByRole('button', { name: /Tải GPT-2/ })).toBeVisible();
    }
    await page.setViewportSize({ width: 375, height: 812 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
    expect(failed).toEqual([]);
    expect(errors).toEqual([]);
  });
}

test.describe('nút tải GPT-2', () => {
  const PIECES = 'https://poloclub.github.io/transformer-explainer/model-v2/**';
  const press = async (page: import('@playwright/test').Page) => {
    await page.goto('/kien-thuc/transformer-explainer/', { waitUntil: 'domcontentloaded' });
    // Bấm ngay khi nút vừa hiện: lệnh từng bị mất vì bộ tách token chưa tải xong.
    await page.locator('#native-tool-root').getByRole('button', { name: /Tải GPT-2/ }).click({ timeout: 20000 });
    return page.locator('#native-tool-root .helper-text');
  };

  test('bộ nhớ đệm đầy thì vẫn tải đủ 63 mảnh, và nói rõ khi không mở được mô hình', async ({ page }) => {
    await page.addInitScript(() => { Cache.prototype.put = () => Promise.reject(new DOMException('Quota exceeded.', 'QuotaExceededError')); });
    const asked = new Set<string>();
    let stumbled = false;
    await page.route(PIECES, route => {
      asked.add(route.request().url());
      // Mạng chập chờn một nhịp ở mảnh 7: trang phải tự thử lại.
      if (!stumbled && route.request().url().endsWith('part7')) { stumbled = true; return route.abort(); }
      return route.fulfill({ body: 'không phải mô hình thật', headers: { 'access-control-allow-origin': '*' } });
    });
    const line = await press(page);
    await expect(line).toContainText('Không mở được GPT-2', { timeout: 20000 });
    await expect(line.getByRole('button', { name: 'Thử lại' })).toBeVisible();
    expect(asked.size).toBe(63);
  });

  test('mạng đứt giữa chừng thì báo bị ngắt', async ({ page }) => {
    await page.route(PIECES, route => route.request().url().endsWith('part20') ? route.abort() : route.fulfill({ body: 'x', headers: { 'access-control-allow-origin': '*' } }));
    const line = await press(page);
    await expect(line).toContainText('Tải mô hình bị ngắt', { timeout: 20000 });
    // Các mảnh còn dở không được ghi đè lời báo.
    await page.waitForTimeout(1500);
    await expect(line).toContainText('Tải mô hình bị ngắt');
  });
});

import { test, expect } from '@playwright/test';

/** Công cụ gốc của Polo Club, mount thẳng vào bài. Ba tệp lớn lấy từ trang của nhóm tác giả khi không có bản trên máy:
 *  trọng số GPT-2, ảnh của Diffusion Explainer, dữ liệu của Dodrio. */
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
    await page.goto(`/${category}/${slug}/`, { waitUntil: 'domcontentloaded' });
    if (await page.locator('#cong-cu-goc').count()) await page.locator('#cong-cu-goc').click();
    await expect(page.locator('iframe')).toHaveCount(0);
    await expect(page.locator(`#native-tool-root ${selector}`).first()).toBeVisible({ timeout: 20000 });
    await expect(page.locator('#native-tool-root')).toHaveAttribute('aria-busy', 'false');
    await expect.poll(() => page.locator('#native-tool-root').evaluate(element => element.scrollHeight - element.clientHeight)).toBeLessThanOrEqual(2);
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
    // Dodrio tải dữ liệu từ poloclub.github.io; máy không ra được mạng thì chỉ có lỗi này.
    expect(errors.filter(error => !(slug === 'dodrio' && error === 'Failed to fetch'))).toEqual([]);
  });
}

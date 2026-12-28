import { expect, test, type Page } from '@playwright/test';

async function waitAtlasReady(page: Page) {
  const root = page.locator('[data-medlab]');
  await expect(root).toBeVisible({ timeout: 30_000 });
  await root.scrollIntoViewIfNeeded();
  await expect(root).toHaveAttribute('aria-busy', 'false', { timeout: 60_000 });
  await expect(root.locator('[data-loading]')).toBeHidden({ timeout: 30_000 });
  await expect.poll(async () => Number((await root.locator('[data-visible-count]').textContent())?.replace(/\D/g, '') ?? '0')).toBeGreaterThanOrEqual(800);
  return root;
}

test.describe('MedLab 3D Body Atlas — full feature suite', () => {
  test('loads cleanly, renders organ thumbnails, and supports search + detail + isolate + pin', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

    await page.goto('/du-an/ban-do-co-the-nguoi/', { waitUntil: 'networkidle' });
    const root = await waitAtlasReady(page);

    // 10 organ cards and 3 featured cards are rendered
    await expect(root.locator('.ml-card')).toHaveCount(10);
    await expect(root.locator('.ml-feature')).toHaveCount(3);
    await expect(root.locator('[data-card-count]')).toHaveText('10');

    // Search via '/' shortcut, Vietnamese query, keyboard selection, and click-outside
    await page.locator('[data-stage]').click({ position: { x: 10, y: 10 } });
    await page.keyboard.press('/');
    const search = root.locator('[data-search]');
    await expect(search).toBeFocused();
    await search.fill('xyz_khong_ton_tai');
    await expect(root.locator('[data-results]')).toContainText('Không tìm thấy cấu trúc');

    // Click outside dismisses results dropdown
    await root.locator('.ml-top').click();
    await expect(root.locator('[data-results]')).toBeHidden();

    // Search 'tim' and pick first hit via Enter
    await search.fill('tim');
    await expect(root.locator('[data-results] [data-hit]').first()).toBeVisible();
    await search.press('Enter');

    const detail = root.locator('[data-detail]');
    await expect(detail).toBeVisible();
    await expect(detail.locator('h3')).toHaveText('Tim');

    // Filter included sub-structures and select a sub-part
    await detail.locator('[data-d-filter]').fill('valve');
    const subParts = detail.locator('[data-d-list] [data-part]');
    await expect(subParts.first()).toBeVisible();
    const subCount = await subParts.count();
    expect(subCount).toBeGreaterThan(0);

    // Isolate + Pin + Focus
    const isolateBtn = detail.locator('[data-d-isolate]');
    await isolateBtn.click();
    await expect(isolateBtn).toHaveAttribute('aria-pressed', 'true');
    const pinBtn = detail.locator('[data-d-pin]');
    await pinBtn.click();
    await expect(pinBtn).toHaveAttribute('aria-pressed', 'true');
    await detail.locator('[data-d-focus]').click();

    // Click a specific sub-part
    await subParts.first().click();
    await expect(detail.locator('.ml-part-name')).toBeVisible();
    await expect(root.locator('[data-visible-count]')).toHaveText('1');

    // Back to full body
    await detail.locator('[data-back]').click();
    await expect(root.locator('[data-home]')).toBeVisible();
    await expect(root.locator('[data-labels-layer] .ml-label')).toHaveCount(1); // pinned Tim label remains

    expect(errors).toEqual([]);
  });

  test('switches regions, loads extra systems (>2200 parts), and handles male/female sex-specific organs', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

    await page.goto('/du-an/ban-do-co-the-nguoi/', { waitUntil: 'networkidle' });
    const root = await waitAtlasReady(page);

    // Cycle through all 5 anatomical regions and explode inside Thorax
    for (const r of ['head', 'thorax', 'abdomen', 'arm', 'leg']) {
      await root.locator(`[data-region="${r}"]`).click();
      await expect(root.locator(`[data-region="${r}"]`)).toHaveAttribute('aria-pressed', 'true');
      const visible = Number((await root.locator('[data-visible-count]').textContent())?.replace(/\D/g, '') ?? '0');
      expect(visible, `region ${r}`).toBeGreaterThan(20);
    }

    // Explode 100% while in a region, then reset
    const explode = root.locator('[data-explode]');
    await explode.fill('100');
    await explode.dispatchEvent('input');
    await expect(root.locator('[data-explode-value]')).toHaveText('100%');
    await root.locator('[data-explode-reset]').click();
    await expect(root.locator('[data-explode-value]')).toHaveText('0%');

    // Return to full body
    await root.locator('[data-region=""]').click();

    // Systems tab: enable all systems and wait for extra.bin (>2200 parts)
    await root.locator('[data-tab="systems"]').click();
    await root.locator('[data-systems-all]').click();
    await expect.poll(async () => Number((await root.locator('[data-visible-count]').textContent())?.replace(/\D/g, '') ?? '0'), { timeout: 60_000 }).toBeGreaterThan(2200);

    // Explode 100% with ALL systems loaded (muscles + vessels + skeleton)
    await explode.fill('100');
    await explode.dispatchEvent('input');
    await expect(root.locator('[data-explode-value]')).toHaveText('100%');
    await root.locator('[data-explode-reset]').click();

    // Restore default systems
    await root.locator('[data-systems-default]').click();
    await expect.poll(async () => Number((await root.locator('[data-visible-count]').textContent())?.replace(/\D/g, '') ?? '0')).toBe(825);

    // Organs tab: select female-only organ (uterus) from male atlas -> auto-switches to female with visible > 0 immediately
    await root.locator('[data-tab="organs"]').click();
    await root.locator('[data-organ-list] [data-organ="uterus"]').click();
    await expect(root).toHaveAttribute('data-sex', 'female');
    await expect(root.locator('[data-sex="female"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(root.locator('[data-detail] h3')).toHaveText('Tử cung');
    const uterusVisible = Number((await root.locator('[data-visible-count]').textContent())?.replace(/\D/g, '') ?? '0');
    expect(uterusVisible).toBeGreaterThan(0);

    // Switching back to male cleanly exits female-only selection instead of leaving 0 visible parts
    await root.locator('[data-sex="male"]').click();
    await expect(root).toHaveAttribute('data-sex', 'male');
    await expect(root.locator('[data-home]')).toBeVisible();
    await expect.poll(async () => Number((await root.locator('[data-visible-count]').textContent())?.replace(/\D/g, '') ?? '0')).toBeGreaterThan(800);

    expect(errors).toEqual([]);
  });

  test('smart labels stay above bottom bar, guided tour completes 10 steps, quiz restores systems, and reset clears state', async ({ page }) => {
    test.setTimeout(300_000); // đi hết 10 bước 3D; máy không có card đồ hoạ mất gần 2 phút
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

    await page.goto('/du-an/ban-do-co-the-nguoi/', { waitUntil: 'networkidle' });
    const root = await waitAtlasReady(page);

    // Views & Zoom buttons
    for (const v of ['front', 'back', 'side', 'perspective']) {
      await root.locator(`[data-view="${v}"]`).click();
      await expect(root.locator(`[data-view="${v}"]`)).toHaveAttribute('aria-pressed', 'true');
    }
    await root.locator('[data-zoom="1"]').click();
    await root.locator('[data-zoom="-1"]').click();
    await root.locator('[data-zoom="0"]').click();

    // Smart labels: activate and confirm labels render cleanly above bottom control bar
    const labelsBtn = root.locator('[data-labels]');
    await labelsBtn.click();
    await expect(labelsBtn).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(async () => root.locator('[data-labels-layer] .ml-label').count()).toBeGreaterThanOrEqual(8);

    const labelOverlap = await page.evaluate(() => {
      const bottom = document.querySelector('.ml-bottom')!.getBoundingClientRect();
      const labels = [...document.querySelectorAll('[data-labels-layer] .ml-label')];
      return labels.filter(el => el.getBoundingClientRect().bottom > bottom.top + 4).length;
    });
    expect(labelOverlap).toBe(0);

    // Guided tour: walk all 10 steps (including diaphragm step 5) and finish
    await root.locator('[data-home] [data-learn]').click();
    const tour = root.locator('[data-tour-panel]');
    await expect(tour).toBeVisible();
    await expect(tour.locator('[data-tour-step]')).toContainText('Bước 1/10');
    for (let step = 2; step <= 10; step++) {
      await tour.locator('[data-tour-next]').click();
      await expect(tour.locator('[data-tour-step]')).toContainText(`Bước ${step}/10`);
    }
    // Step back once then finish
    await tour.locator('[data-tour-prev]').click();
    await expect(tour.locator('[data-tour-step]')).toContainText('Bước 9/10');
    await tour.locator('[data-tour-next]').click();
    await tour.locator('[data-tour-next]').click(); // Kết thúc
    await expect(tour).toBeHidden();

    // Uncheck cardiac system, then start Quiz -> Quiz must auto-restore default systems so Heart is clickable
    await root.locator('[data-tab="systems"]').click();
    await root.locator('[data-system="cardiac"]').uncheck();
    await root.locator('[data-quiz]').click();
    const quiz = root.locator('[data-quiz-panel]');
    await expect(quiz).toBeVisible();
    await expect(quiz.locator('[data-quiz-step]')).toContainText('Câu 1/10');
    await expect(root.locator('[data-system="cardiac"]')).toBeChecked();

    // Test 3D canvas orbit drag, wheel zoom, and quiz picking interaction
    const canvas = root.locator('[data-canvas]');
    const box = (await canvas.boundingBox())!;
    await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.45);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.62, box.y + box.height * 0.48, { steps: 6 });
    await page.mouse.up();
    await page.mouse.wheel(0, -120);
    await page.waitForTimeout(200);
    await root.locator('[data-view="front"]').click();
    await page.waitForTimeout(350);
    // Tap center-chest on canvas during Quiz -> should trigger feedback (either hit or miss message)
    await canvas.click({ position: { x: box.width * 0.5, y: box.height * 0.42 } });
    await expect(quiz.locator('[data-quiz-feedback]')).not.toHaveText('');

    await quiz.locator('[data-quiz-close]').click();
    await expect(quiz).toBeHidden();

    // Credits modal open + Escape close
    await root.locator('[data-credits]').click();
    const credits = root.locator('[data-credits-panel]');
    await expect(credits).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(credits).toBeHidden();

    // Overflow menu: open, reset all, verify menu closed + aria-expanded=false + labels off + view=perspective
    await root.locator('[data-view="back"]').click();
    await root.locator('[data-explode]').fill('65');
    await root.locator('[data-explode]').dispatchEvent('input');
    const menuBtn = root.locator('[data-menu]');
    await menuBtn.click();
    await expect(menuBtn).toHaveAttribute('aria-expanded', 'true');
    await root.locator('[data-action="reset"]').click();
    await expect(menuBtn).toHaveAttribute('aria-expanded', 'false');
    await expect(root.locator('[data-menu-list]')).toBeHidden();
    await expect(labelsBtn).toHaveAttribute('aria-pressed', 'false');
    await expect(root.locator('[data-explode-value]')).toHaveText('0%');
    await expect(root.locator('[data-view="perspective"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(root).toHaveAttribute('data-sex', 'male');

    expect(errors).toEqual([]);
  });

  test('renders cleanly on mobile 375px viewport with explode and tabs usable', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/du-an/ban-do-co-the-nguoi/', { waitUntil: 'networkidle' });
    const root = await waitAtlasReady(page);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);

    await root.locator('[data-explode]').fill('100');
    await root.locator('[data-explode]').dispatchEvent('input');
    await expect(root.locator('[data-explode-value]')).toHaveText('100%');
    await root.locator('.ml-card').first().click();
    await expect(root.locator('[data-detail]')).toBeVisible();

    expect(errors).toEqual([]);
  });
});

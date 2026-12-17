import { expect, test } from '@playwright/test';
test('rewritten article text survives the guided shell, including mobile contents', async ({page})=>{
  await page.setViewportSize({width:375,height:812});
  await page.goto('/kien-thuc/gradient-descent/');
  await page.locator('.hybrid-nav a[href="#huong-dan"]').click();
  await expect(page.locator('.prose .story-hook__question')).toContainText('Một mô hình đoán sai.');
  await expect(page.locator('.reading-toc summary')).toBeVisible();
});
test('PagedAttention: revised intro, real advanced chapter and keyboard response at site subpath',async({page})=>{
  await page.goto('/kien-thuc/paged-attention/');
  const prose=page.locator('#huong-dan .prose');
  await expect(prose.locator('.story-hook__question')).toContainText('Chatbot chưa biết câu trả lời sẽ dài bao nhiêu.');
  const lab=page.locator('[data-glass-lab="paged-attention"]');
  await expect(lab).toHaveAttribute('aria-busy','false');
  await page.getByRole('region',{name:'Gợi ý đọc mô phỏng'}).getByRole('link').click();
  const t=lab.locator('button[data-chapter="2"]');await t.focus();await t.press('Enter');
  await expect(t).toHaveAttribute('aria-pressed','true');
  await expect(lab.locator('[data-chapter-label]')).toContainText('3');
  const slider=lab.locator('input[name="step"]');const prior=await slider.inputValue();await slider.focus();await slider.press('ArrowRight');await expect(slider).not.toHaveValue(prior);
  await page.locator('.hybrid-nav a[href="#huong-dan"]').click();await expect(page).toHaveURL(/#huong-dan$/);
});

test('a foundational introduction is not news; its illustrated example is accessible',async({page})=>{
  await page.setViewportSize({width:375,height:812});
  await page.goto('/ai-news/'); await expect(page.locator('.news-masthead__meta')).toContainText('38 BÀI PHÂN TÍCH');
  await expect(page.locator('article.news-card')).toHaveCount(37);
  await expect(page.locator('main a[href$="/embedding-tra-bang/"]')).toHaveCount(0);
  await page.goto('/kien-thuc/embedding-tra-bang/');
  const fig=page.locator('figure.reading-figure'); await expect(fig.getByRole('img')).toHaveAttribute('alt',/mèo/i);
  const img=fig.getByRole('img'); await img.scrollIntoViewIfNeeded(); await expect.poll(()=>img.evaluate((e:HTMLImageElement)=>e.naturalWidth)).toBeGreaterThan(0);
  await expect(fig.getByRole('link')).toBeVisible();
  const projection=await fig.boundingBox();expect(projection!.x+projection!.width).toBeLessThanOrEqual(375);
});
test('field-guide answer is accessible before JavaScript and under a narrow viewport',async({browser})=>{
  const c=await browser.newContext({javaScriptEnabled:false,viewport:{width:375,height:812}});
  try{
    const page=await c.newPage();
    await page.goto(new URL('/du-an/bswmd/',test.info().project.use.baseURL).href);
    const section=page.locator('details.reading-check');await expect(section.locator('summary')).toContainText('Tự kiểm:');
    await section.locator('summary').focus();await page.keyboard.press('Enter');await expect(section.locator('p')).toContainText('DEGRADED');
  }finally{await c.close();}
});

import { expect, test, type Page } from '@playwright/test';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { lessons, posts } from './lessons';

const DIST = join(process.cwd(), 'dist');

function htmlFiles(directory: string): string[] {
  return readdirSync(directory).flatMap((name) => {
    const file = join(directory, name);
    if (statSync(file).isDirectory()) return htmlFiles(file);
    return name.endsWith('.html') ? [file] : [];
  });
}

const pages = htmlFiles(DIST);
const routes = pages.map((file) => '/' + relative(DIST, file).replace(/index\.html$/, '').replace(/\\/g, '/'));
const postRoutes = routes.filter((route) => /^\/(kien-thuc|du-an)\/[^/]+\/$/.test(route));

async function noHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(() => ({
    document: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    body: document.body.scrollWidth - document.documentElement.clientWidth,
  }));
  expect(overflow.document, 'document horizontal overflow (px)').toBeLessThanOrEqual(1);
  expect(overflow.body, 'body horizontal overflow (px)').toBeLessThanOrEqual(1);
}

test('all built routes return 200, with a working 404 page', async ({ request }) => {
  expect([...postRoutes].sort()).toEqual(posts.map((post) => post.url).sort());
  for (const route of routes) {
    const response = await request.get(route);
    expect(response.status(), route).toBe(200);
    expect(response.headers()['content-type'], route).toContain('text/html');
  }
  const index = await request.get('/search-index.json');
  expect(index.status()).toBe(200);
  const docs = await index.json() as { url: string; body: string }[];
  expect(docs.map((doc) => doc.url).sort()).toEqual([...postRoutes].sort());
  expect(docs.filter((doc) => /<[A-Za-z]|question=/.test(doc.body)), 'chỉ mục không lẫn mã thẻ').toEqual([]);
  expect((await request.get('/missing-smoke-route/')).status()).toBe(404);
});

test('internal links and assets in every dist HTML file resolve', async ({ page, baseURL }) => {
  const documents = pages.map((file) => ({
    route: '/' + relative(DIST, file).replace(/\\/g, '/'),
    html: readFileSync(file, 'utf8'),
  }));
  const links = await page.evaluate(({ documents, origin }) => {
    const parser = new DOMParser();
    const home = parser.parseFromString(documents.find(({ route }) => route === '/index.html')!.html, 'text/html');
    const site = new URL(home.querySelector('link[rel="canonical"]')?.getAttribute('href') ?? origin);
    return documents.flatMap(({ route, html }) => {
      const document = parser.parseFromString(html, 'text/html');
      const documentURL = new URL(route, site);
      const base = new URL(document.querySelector('base[href]')?.getAttribute('href') ?? documentURL.href, documentURL);
      return Array.from(document.querySelectorAll('[href], [src], [srcset]')).flatMap((element) => {
        const references = [element.getAttribute('href'), element.getAttribute('src')];
        const srcset = element.getAttribute('srcset');
        if (srcset) references.push(...srcset.split(',').map((candidate) => candidate.trim().split(/\s+/)[0]));
        return references.flatMap((reference) => {
          if (!reference || /\[\[|\{\{/.test(reference)) return [];
          const url = new URL(reference, base);
          if (url.origin !== site.origin && url.origin !== origin) return [];
          return [{ from: route, reference, pathname: decodeURIComponent(url.pathname) }];
        });
      });
    });
  }, { documents, origin: baseURL! });
  expect(links.length).toBeGreaterThan(100);
  const broken = links.filter(({ pathname }) => {
    const target = join(DIST, pathname);
    return !existsSync(target) || (!statSync(target).isFile() && !existsSync(join(target, 'index.html')));
  });
  expect(broken).toEqual([]);
});

test('theme toggle persists in both directions across reload', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  const toggle = page.getByRole('button', { name: 'Chuyển giao diện sáng/tối' });
  for (const theme of ['dark', 'light']) {
    await toggle.click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    expect(await page.evaluate(() => localStorage.getItem('theme'))).toBe(theme);
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    await expect(toggle).toHaveAttribute('aria-pressed', String(theme === 'dark'));
  }
});

for (const shortcut of ['Meta+k', 'Control+k', '/']) {
  test(`${shortcut} search "mang no ron" shows the CNN post`, async ({ page }) => {
    await page.goto('/');
    await page.keyboard.press(shortcut);
    const input = page.locator('#search-palette-input');
    await expect(input).toBeFocused();
    await input.fill('mang no ron');
    const cnn = page.locator('[data-search-results] a[href="/kien-thuc/cnn-explainer/"]');
    await expect(cnn).toBeVisible();
    await cnn.click();
    await expect(page).toHaveURL(/\/kien-thuc\/cnn-explainer\/$/);
  });
}

test('gõ tên gọi tiếng Anh thì ô tìm kiếm đưa tới bài giải thích nó', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Control+k');
  await page.locator('#search-palette-input').fill('copy on write');
  const first = page.locator('.search-palette__item').first();
  await expect(first).toHaveAttribute('href', /paged-attention/);
  await expect(first.locator('.search-palette__desc')).toContainText('Có giải thích: copy-on-write');
});

test('thẻ bài nào cũng có ảnh bìa hiện được, trong khung 16:9', async ({ page }) => {
  for (const route of ['/kien-thuc/', '/du-an/', '/ai-news/']) {
    await page.goto(route);
    await page.evaluate(() => { for (const image of document.images) image.loading = 'eager'; });
    const cards = await page.locator('.post-card').count();
    expect(cards).toBeGreaterThan(5);
    await expect.poll(() => page.locator('.post-card img').evaluateAll((images) => (images as HTMLImageElement[]).filter((image) => image.naturalWidth > 0).length), { timeout: 20000 }).toBe(cards);
    const ratios = await page.locator('.post-card img').evaluateAll((images) => images.map((image) => image.clientWidth / image.clientHeight));
    expect(ratios.filter((ratio) => Math.abs(ratio - 16 / 9) > 0.02), route).toEqual([]);
  }
});

test('search page shows results for ?q=', async ({ page }) => {
  await page.goto('/tim-kiem/?q=mang%20no%20ron');
  await expect(page.locator('[data-search-page-results] a[href="/kien-thuc/cnn-explainer/"]')).toBeVisible();
  await expect(page.locator('[data-search-page-results] mark').first()).toBeVisible();
});

test.describe('375px viewport', () => {
  test.use({ viewport: { width: 375, height: 800 } });
  // Bài trong lộ trình được kiểm tra ở cả ba cách đọc trong reading-modes.spec.ts.
  for (const route of ['/', '/ai-news/', '/kien-thuc/', '/du-an/', ...postRoutes.filter((route) => !lessons.some((lesson) => lesson.url === route)), '/tim-kiem/?q=cnn', '/chu-de/', '/gioi-thieu/']) {
    test(`no horizontal scroll: ${route}`, async ({ page }) => {
      await page.goto(route, { waitUntil: 'domcontentloaded' });
      await page.evaluate(() => document.fonts.ready);
      if (route.startsWith('/tim-kiem/')) {
        await expect(page.locator('[data-search-page-results] a').first()).toBeVisible();
      }
      await noHorizontalScroll(page);
      await page.locator('.site-footer').scrollIntoViewIfNeeded();
      await noHorizontalScroll(page);
    });
  }
});

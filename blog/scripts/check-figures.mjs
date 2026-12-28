// Walks through every step of every figure in a real browser and reports text a reader could not read: clipped by the
// frame, drawn on top of other text, or smaller than 8.8px. Needs a built site and Chrome.
//
//   npm run build && npx astro preview --port 4322 &
//   npm run check:figures                    all posts, phone (390px) and desktop (1280px)
//   npm run check:figures -- 390 pca svm     one width, a few posts
import { readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const args = process.argv.slice(2), widths = args.filter((a) => /^\d+$/.test(a)).map(Number), only = args.filter((a) => !/^\d+$/.test(a));
const root = process.env.SITE ?? 'http://127.0.0.1:4322';
const postsDir = join(dirname(fileURLToPath(import.meta.url)), '../src/content/posts');
const posts = readdirSync(postsDir, { recursive: true }).filter((f) => f.endsWith('.mdx')).map((f) => ({ section: f.split(/[\\/]/)[0], id: f.split(/[\\/]/).at(-1).replace('.mdx', '') }))
  .filter(({ id }) => !only.length || only.includes(id)).sort((a, b) => a.id.localeCompare(b.id));

/** Runs in the page before any script: remembers every word the canvases draw in their latest frame. */
function recordCanvasText() {
  const P = CanvasRenderingContext2D.prototype, { fillText, fillRect, clearRect } = P;
  const words = (window.__words = new Map()); // canvas → { h: chiều cao khung đang vẽ, list }
  const wipe = (canvas, w, h) => { if (w >= canvas.clientWidth - 2 && h > 300) words.set(canvas, { h, list: [] }); }; // tô nền là mở đầu một khung hình mới
  P.fillRect = function (x, y, w, h) { wipe(this.canvas, w, h); return fillRect.call(this, x, y, w, h); };
  P.clearRect = function (x, y, w, h) { wipe(this.canvas, w, h); return clearRect.call(this, x, y, w, h); };
  P.fillText = function (text, x, y, ...rest) {
    const canvas = this.canvas, T = this.getTransform();
    if (canvas.isConnected && !T.b && !T.c && String(text).trim()) {
      const k = canvas.clientWidth / canvas.width, w = this.measureText(text).width, size = parseFloat(/([\d.]+)px/.exec(this.font)?.[1] ?? '0');
      const left = this.textAlign === 'center' ? x - w / 2 : /right|end/.test(this.textAlign) ? x - w : x, middle = this.textBaseline === 'middle' ? y : this.textBaseline === 'top' ? y + size * 0.45 : y - size * 0.35;
      if (!words.has(canvas)) words.set(canvas, { h: canvas.clientHeight, list: [] });
      words.get(canvas).list.push({ text: String(text), l: (T.a * left + T.e) * k, r: (T.a * (left + w) + T.e) * k, y: (T.d * middle + T.f) * k, size: size * T.a * k, alpha: this.globalAlpha });
    }
    return fillText.call(this, text, x, y, ...rest);
  };
}

/** Runs in the page: every problem visible in the figure right now. */
function inspect(figure) {
  const frame = figure.getBoundingClientRect(), left = Math.max(0, frame.left), right = Math.min(innerWidth, frame.right), found = [], boxes = [];
  const up = function* (el) { for (let a = el; a && a !== figure.parentElement; a = a.parentElement) yield a; };
  const scrolls = (el) => [...up(el.parentElement)].some((a) => /auto|scroll/.test(getComputedStyle(a).overflowX) && a.scrollWidth > a.clientWidth + 1 && el.getBoundingClientRect().left - a.getBoundingClientRect().left + a.scrollLeft >= -1);
  const skip = '.sr-only, .visually-hidden, .katex, script, style, option, select, textarea, details:not([open]) > :not(summary)';
  for (const el of figure.querySelectorAll('*')) {
    const texts = [...el.childNodes].filter((n) => n.nodeType === 3 && n.nodeValue.trim());
    if (!texts.length || el.closest(skip) || !el.getClientRects().length) continue;
    const styles = [...up(el)].map((a) => getComputedStyle(a)), opacity = styles.reduce((o, s) => o * +s.opacity, 1);
    if (opacity < 0.05 || styles.some((s) => s.visibility === 'hidden')) continue;
    const rect = el.getBoundingClientRect(), label = el.textContent.trim().replace(/\s+/g, ' ').slice(0, 40);
    if ((rect.left < left - 2 || rect.right > right + 2) && !scrolls(el)) found.push(`bị cắt ở mép: “${label}”`);
    const svg = el instanceof SVGElement ? el.closest('svg') : null, edge = svg?.getBoundingClientRect();
    if (svg && getComputedStyle(svg).overflowX !== 'visible' && (rect.top < edge.top - 2.5 || rect.bottom > edge.bottom + 2.5)) found.push(`bị cắt trong SVG: “${label}”`);
    const size = parseFloat(getComputedStyle(el).fontSize) * (svg ? Math.hypot(el.getScreenCTM().a, el.getScreenCTM().b) : 1);
    if (size > 1 && size < 8.8) found.push(`chữ ${size.toFixed(1)}px: “${label}”`);
    if (opacity >= 0.3 && !styles.some((s) => /sticky|fixed/.test(s.position))) for (const node of texts) {
      const range = document.createRange(); range.selectNodeContents(node);
      for (const r of range.getClientRects()) if (r.width > 2) boxes.push({ on: 'page', el, text: node.nodeValue.trim(), l: r.left, r: r.right, t: r.top + r.height * 0.18, b: r.bottom - r.height * 0.18 });
    }
  }
  for (const [canvas, { h: tall, list }] of window.__words) {
    if (!figure.contains(canvas)) continue;
    for (const w of list) {
      if (w.alpha < 0.1 || w.size <= 1) continue;
      if (w.l < -2 || w.r > canvas.clientWidth + 2 || w.y < 4 || w.y > tall + 1) found.push(`bị cắt trên canvas: “${w.text.slice(0, 40)}”`);
      if (w.size < 8) found.push(`chữ ${w.size.toFixed(1)}px trên canvas: “${w.text.slice(0, 40)}”`);
      if (w.alpha > 0.3) boxes.push({ on: canvas, text: w.text, l: w.l, r: w.r, t: w.y - w.size * 0.36, b: w.y + w.size * 0.36 });
    }
  }
  boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => {
    if (a.on !== b.on || (a.el && a.el === b.el) || (a.text === b.text && Math.abs(a.l - b.l) < 1)) return;
    const w = Math.min(a.r, b.r) - Math.max(a.l, b.l), h = Math.min(a.b, b.b) - Math.max(a.t, b.t);
    if (w > 1.5 && h > 1.5 && w * h > 0.25 * Math.min((a.r - a.l) * (a.b - a.t), (b.r - b.l) * (b.b - b.t))) found.push(`đè lên nhau: “${a.text.slice(0, 26)}” và “${b.text.slice(0, 26)}”`);
  }));
  return [...new Set(found)];
}

const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--no-sandbox'] });
let problems = 0;
for (const width of widths.length ? widths : [390, 1280]) {
  const phone = width < 600, context = await browser.newContext({ viewport: { width, height: 844 }, isMobile: phone, hasTouch: phone, reducedMotion: 'reduce' }); // giảm chuyển động: mỗi nhịp nhảy thẳng tới khung cuối
  await context.addInitScript(recordCanvasText);
  const page = await context.newPage();
  for (const { section, id } of posts) {
    await page.goto(`${root}/${section}/${id}/`, { waitUntil: 'load' });
    await page.evaluate(() => { for (const lab of document.querySelectorAll('.glass-lab')) for (let a = lab; a; a = a.parentElement) if (a.tagName === 'DETAILS') a.open = true; });
    for (const figure of await page.locator('[data-explorer]:visible, .glass-lab:visible').all()) {
      await figure.evaluate((el) => (el.querySelector('canvas, .ex-stage') ?? el).scrollIntoView({ block: 'center', behavior: 'instant' }));
      await page.waitForTimeout(350);
      const seen = new Set(), report = async (step) => { for (const line of await figure.evaluate(inspect)) if (!seen.has(line)) { seen.add(line); problems += 1; console.log(`${width}px  ${id}, bước ${step}: ${line}`); } };
      if (await figure.evaluate((el) => el.hasAttribute('data-explorer'))) {
        const steps = await figure.evaluate((el) => +(el.querySelector('.ex-guide__title span')?.textContent.split('/')[1] ?? 1));
        for (let step = 0; step < steps; step++) { await figure.evaluate((el, i) => el.dispatchEvent(new CustomEvent('ex:show', { detail: { step: i, cell: null } })), step); await page.waitForTimeout(200); await report(step + 1); }
      } else for (let chapter = 0; chapter < await figure.locator('[data-chapter]').count(); chapter++) {
        await figure.evaluate((el, i) => el.querySelector(`[data-chapter="${i}"]`).click(), chapter);
        for (let beat = 1; beat < 9; beat++) {
          await page.waitForTimeout(240); await report(`${chapter + 1}.${beat}`);
          if (!(await figure.evaluate((el) => { const next = el.querySelector('[data-next]'); if (!next || next.disabled || /Phần sau/.test(next.textContent)) return false; next.click(); return true; }))) break;
        }
      }
    }
  }
  await context.close();
}
await browser.close();
console.log(problems ? `${problems} chỗ cần xem lại` : `Không có chữ nào bị cắt, chồng nhau hay quá bé trong ${posts.length} bài.`);
process.exitCode = problems ? 1 : 0;

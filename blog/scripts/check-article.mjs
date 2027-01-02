// Kiểm một hoặc nhiều bài: node scripts/check-article.mjs <slug> [slug…]
// 1) có đủ bài và phiếu kiểm tra, 2) qua các kiểm thử về ba cách đọc và phiếu, 3) mọi khối Python chạy được và khớp ghi chú.
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { basename, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const posts = resolve(root, 'src/content/posts');
const files = new Map(readdirSync(posts, { recursive: true }).map(String).filter((file) => file.endsWith('.mdx')).map((file) => [basename(file, '.mdx'), resolve(posts, file)]));
const slugs = process.argv.slice(2);
if (!slugs.length) { console.error('Cần ít nhất một slug.'); process.exit(2); }
let bad = false;
for (const slug of slugs) {
  if (!files.has(slug)) { console.error(`${slug}: không có bài này`); bad = true; continue; }
  if (!existsSync(resolve(root, `src/content/quizzes/${slug}.json`))) { console.error(`${slug}: chưa có src/content/quizzes/${slug}.json`); bad = true; continue; }
  const name = slug.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const test = spawnSync('npx', ['vitest', 'run', 'tests/unit/quizzes.test.ts', 'tests/unit/reading-modes.test.ts', '-t', `${name}:|mọi gợi ý đọc thêm|ảnh bìa`], { cwd: root, stdio: 'inherit' });
  if (test.status) bad = true;
  const python = process.env.PYTHON ?? 'python3';
  if (spawnSync(python, ['-c', 'import numpy']).status) console.warn('Bỏ qua phần chạy code: máy này chưa có numpy.');
  else if (spawnSync(python, [resolve(root, '../scripts/check-article-code.py'), files.get(slug)], { stdio: 'inherit' }).status) bad = true;
}
process.exit(bad ? 1 : 0);

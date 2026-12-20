import { describe, expect, it } from 'vitest';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

const BLOG_ROOT = resolve(import.meta.dirname, '../..');
const POSTS_ROOT = resolve(BLOG_ROOT, 'src/content/posts');

const STORY_COMPONENTS = [
  'StoryHook.astro',
  'CompareGrid.astro',
  'MetricStrip.astro',
  'MathFold.astro',
  'QuizCheck.astro',
  'ReadingBar.astro',
];

function collectMdxFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...collectMdxFiles(full));
    else if (entry.endsWith('.mdx')) out.push(full);
  }
  return out.sort();
}

const ALL_POSTS = collectMdxFiles(POSTS_ROOT);
const labPosts = ALL_POSTS.filter(file => /^viz:/m.test(readFileSync(file, 'utf8').split('---')[1] ?? ''));
const shortReads = ALL_POSTS.filter(file => !labPosts.includes(file));

describe('Editorial storytelling UX & 100% illustration coverage', () => {
  it('provides all 6 storytelling and reading-comfort Astro components', () => {
    for (const file of STORY_COMPONENTS) {
      expect(existsSync(resolve(BLOG_ROOT, 'src/components', file)), `Missing ${file}`).toBe(true);
    }
  });

  it('wires ReadingBar into both PostLayout and InteractivePostLayout', () => {
    for (const layout of ['PostLayout.astro', 'InteractivePostLayout.astro']) {
      const src = readFileSync(resolve(BLOG_ROOT, 'src/layouts', layout), 'utf8');
      expect(src).toContain('ReadingBar');
    }
  });

  it('gives all 53 guided lab posts the full editorial storytelling structure', () => {
    expect(labPosts).toHaveLength(53);
    for (const fullPath of labPosts) {
      const rel = relative(POSTS_ROOT, fullPath);
      const body = readFileSync(fullPath, 'utf8');
      expect(body, `${rel} missing <StoryHook>`).toContain('<StoryHook');
      expect(body, `${rel} missing <Figure>`).toContain('<Figure');
      expect(body, `${rel} missing <CompareGrid>`).toContain('<CompareGrid');
      expect(body, `${rel} missing <MetricStrip>`).toContain('<MetricStrip');
      expect(body, `${rel} missing <QuizCheck>`).toContain('<QuizCheck');
    }
  });

  it('checks 40 concise reads for a real cover, structured explanation and primary-source link', () => {
    expect(shortReads).toHaveLength(40);
    for (const path of shortReads) {
      const source = readFileSync(path, 'utf8');
      const cover = source.match(/^cover:\s*(.+)$/m)?.[1]?.trim();
      expect(cover, path).toBeTruthy();
      expect(existsSync(resolve(path, '..', cover!)), path).toBe(true);
      expect((source.match(/^##\s+/gm) ?? []).length, path).toBeGreaterThanOrEqual(2);
      expect(source, path).toMatch(/https:\/\//);
    }
  });

  it('resolves every relative figure asset imported across the 53 lab posts on disk', () => {
    const importRe = /from\s+['"](\.\.\/[^'"]+assets\/figures\/[^'"]+)['"]/g;
    for (const fullPath of labPosts) {
      const rel = relative(POSTS_ROOT, fullPath);
      const body = readFileSync(fullPath, 'utf8');
      const matches = [...body.matchAll(importRe)];
      expect(matches.length, `${rel} should import at least one figure asset`).toBeGreaterThan(0);
      for (const m of matches) {
        const assetPath = resolve(fullPath, '..', m[1]);
        expect(existsSync(assetPath), `Missing imported figure ${m[1]} in ${rel}`).toBe(true);
      }
    }
  });
});

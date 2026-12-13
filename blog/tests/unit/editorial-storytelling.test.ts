import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const BLOG_ROOT = resolve(import.meta.dirname, '../..');

const STORY_COMPONENTS = [
  'StoryHook.astro',
  'CompareGrid.astro',
  'MetricStrip.astro',
  'MathFold.astro',
  'QuizCheck.astro',
  'ReadingBar.astro',
];

const FLAGSHIP_POSTS = [
  'kien-thuc/toi-uu-llm/flash-attention-3-hopper.mdx',
  'kien-thuc/xu-ly-ngon-ngu/multi-head-latent-attention-mla.mdx',
  'kien-thuc/xu-ly-ngon-ngu/differential-attention-va-sink.mdx',
  'kien-thuc/xu-ly-ngon-ngu/rope-yarn-long-context.mdx',
  'kien-thuc/xu-ly-ngon-ngu/graphrag-knowledge-graph-retrieval.mdx',
  'kien-thuc/xu-ly-ngon-ngu/agentic-rag-adaptive-retrieval.mdx',
  'kien-thuc/toi-uu-llm/mcp-va-kien-truc-multi-agent.mdx',
  'kien-thuc/toi-uu-llm/test-time-compute-va-grpo.mdx',
  'kien-thuc/toi-uu-llm/speculative-decoding-eagle.mdx',
  'kien-thuc/mo-hinh-sinh/dit-va-flow-matching.mdx',
  'kien-thuc/toi-uu-llm/nen-kv-cache-xuyen-lop-healing.mdx',
  'kien-thuc/nen-tang/gradient-descent.mdx',
  'kien-thuc/toi-uu-llm/paged-attention.mdx',
  'kien-thuc/toi-uu-llm/inference-engineering.mdx',
  'kien-thuc/xu-ly-ngon-ngu/transformer-explainer.mdx',
  'kien-thuc/toi-uu-llm/loopbit-nen-low-bit-tu-sua-loi.mdx',
  'kien-thuc/toi-uu-llm/mixture-of-experts.mdx',
];

describe('Editorial storytelling UX & illustration coverage', () => {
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

  it('equips all 17 flagship articles with StoryHook, Figure, CompareGrid, MetricStrip, and QuizCheck', () => {
    for (const rel of FLAGSHIP_POSTS) {
      const fullPath = resolve(BLOG_ROOT, 'src/content/posts', rel);
      expect(existsSync(fullPath), `Missing post ${rel}`).toBe(true);
      const body = readFileSync(fullPath, 'utf8');
      expect(body, `${rel} missing <StoryHook>`).toContain('<StoryHook');
      expect(body, `${rel} missing <Figure>`).toContain('<Figure');
      expect(body, `${rel} missing <CompareGrid>`).toContain('<CompareGrid');
      expect(body, `${rel} missing <MetricStrip>`).toContain('<MetricStrip');
      expect(body, `${rel} missing <QuizCheck>`).toContain('<QuizCheck');
    }
  });

  it('resolves every relative figure asset imported in flagship posts on disk', () => {
    const importRe = /from\s+['"](\.\.\/[^'"]+assets\/figures\/[^'"]+)['"]/g;
    for (const rel of FLAGSHIP_POSTS) {
      const fullPath = resolve(BLOG_ROOT, 'src/content/posts', rel);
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

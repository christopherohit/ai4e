import { test, expect } from '@playwright/test';

// Routes verified from each article's viz frontmatter and the mounted GlassLab ID.
const cases = [
  [
    "activation",
    "/kien-thuc/ham-kich-hoat/"
  ],
  [
    "agentic-rag",
    "/kien-thuc/agentic-rag-adaptive-retrieval/"
  ],
  [
    "bias-variance",
    "/kien-thuc/bias-variance/"
  ],
  [
    "classifier-metrics",
    "/kien-thuc/danh-gia-bo-phan-loai/"
  ],
  [
    "diff-attention",
    "/kien-thuc/differential-attention-va-sink/"
  ],
  [
    "flash-attention",
    "/kien-thuc/flash-attention-3-hopper/"
  ],
  [
    "flow-matching",
    "/kien-thuc/dit-va-flow-matching/"
  ],
  [
    "gated-delta-net",
    "/kien-thuc/gated-delta-net/"
  ],
  [
    "graphrag",
    "/kien-thuc/graphrag-knowledge-graph-retrieval/"
  ],
  [
    "hypothesis",
    "/kien-thuc/p-value/"
  ],
  [
    "inference",
    "/kien-thuc/inference-engineering/"
  ],
  [
    "jev",
    "/kien-thuc/jev/"
  ],
  [
    "kernel-eval",
    "/kien-thuc/agentic-kernel-generation-auto-kforge/"
  ],
  [
    "kv-compression",
    "/kien-thuc/nen-kv-cache-xuyen-lop-healing/"
  ],
  [
    "looped-llm",
    "/kien-thuc/loopbit-nen-low-bit-tu-sua-loi/"
  ],
  [
    "lora",
    "/kien-thuc/lora-dora-pissa-vera-qlora/"
  ],
  [
    "mcp-agent",
    "/kien-thuc/mcp-va-kien-truc-multi-agent/"
  ],
  [
    "mini-batch-sgd",
    "/kien-thuc/batch-mini-batch-sgd/"
  ],
  [
    "mla",
    "/kien-thuc/multi-head-latent-attention-mla/"
  ],
  [
    "moe",
    "/kien-thuc/mixture-of-experts/"
  ],
  [
    "moe-tpu-multimodal",
    "/kien-thuc/moe-tpu-open-data-va-multimodal-code/"
  ],
  [
    "naive-bayes",
    "/kien-thuc/naive-bayes/"
  ],
  [
    "paged-attention",
    "/kien-thuc/paged-attention/"
  ],
  [
    "pca",
    "/kien-thuc/pca/"
  ],
  [
    "quantization",
    "/kien-thuc/quantization/"
  ],
  [
    "qwen3-8-flash-next",
    "/kien-thuc/qwen3-8-flash-next/"
  ],
  [
    "regularization",
    "/kien-thuc/l1-l2-regularization/"
  ],
  [
    "rope-yarn",
    "/kien-thuc/rope-yarn-long-context/"
  ],
  [
    "sparse-attention",
    "/kien-thuc/sparse-attention/"
  ],
  [
    "speculative-decoding",
    "/kien-thuc/speculative-decoding-eagle/"
  ],
  [
    "speech-asr",
    "/kien-thuc/llm-asr-speech-va-ctc-grpo/"
  ],
  [
    "svm",
    "/kien-thuc/svm/"
  ]
] as const;

for (const [id, route] of cases) {
  test(`first look: ${id} starts with real chapter output`, async ({page}) => {
    const errors: string[] = [];
    page.on('pageerror', err => errors.push(err.message));
    const response = await page.goto(route, {waitUntil: 'domcontentloaded'});
    expect(response?.status()).toBe(200);
    await page.locator('a[href="#cong-cu"]').first().click();
    const guide = page.getByRole('region', {name: 'Gợi ý đọc mô phỏng'});
    await expect(guide.getByRole('heading')).toBeVisible();
    await expect(guide).toContainText('Nhìn vào đâu?');
    await expect(guide).toContainText('Điều cần nhớ:');
    await guide.getByRole('link').click();
    const lab = page.locator(`[data-glass-lab="${id}"]`);
    await expect(lab).toHaveAttribute('aria-busy','false');
    await expect(lab).toHaveAttribute('data-guided-start','true');
    await expect(lab.locator('[data-scrub]')).toHaveValue('1000');
    await expect(lab.locator('[data-play]')).toHaveAttribute('aria-pressed','false');
    await expect(lab.locator('[data-metrics] li').first()).toBeVisible();
    await expect(lab.locator('[data-subtitle]')).not.toBeEmpty();
    expect(errors).toEqual([]);
  });
}

test('guided first look: actual play, scrub and chapter navigation still work', async ({page}) => {
  await page.goto('/kien-thuc/naive-bayes/');
  const lab = page.locator('[data-glass-lab="naive-bayes"]');
  await expect(lab.locator('[data-scrub]')).toHaveValue('1000');
  await lab.locator('[data-play]').click();
  await expect(lab.locator('[data-play]')).toHaveAttribute('aria-pressed','true');
  await expect(lab.locator('[data-scrub]')).not.toHaveValue('1000');
  await lab.locator('[data-scrub]').press('ArrowRight');
  await expect(lab.locator('[data-play]')).toHaveAttribute('aria-pressed','false');
  await lab.locator('[data-chapter="1"]').click();
  await expect(lab.locator('[data-chapter="1"]')).toHaveAttribute('aria-pressed','true');
});

test('unlisted lab still has its original playback default', async ({page}) => {
  await page.goto('/kien-thuc/test-time-compute-va-grpo/');
  const lab = page.locator('[data-glass-lab="test-time-scaling"]');
  await expect(lab).toHaveAttribute('aria-busy','false');
  await expect(page.locator('[data-first-look]')).toHaveCount(0);
  await expect(lab).not.toHaveAttribute('data-guided-start','true');
  await expect(lab.locator('[data-play]')).toHaveAttribute('aria-pressed','true');
});

test('on a narrow screen without JS the reading guide still precedes a clear fallback', async ({browser}) => {
  const c = await browser.newContext({javaScriptEnabled: false,reducedMotion: 'reduce',viewport:{width:320,height:760}});
  try {
    const page = await c.newPage(); await page.goto(new URL('/kien-thuc/pca/',test.info().project.use.baseURL).href);
    const guide = page.locator('[data-first-look]');
    await expect(guide.getByRole('heading')).toBeVisible();
    await guide.locator('summary').click();
    await expect(guide.getByText('Hình động cần JavaScript.',{exact:false})).toBeVisible();
    const rect = await guide.boundingBox(); expect(rect!.x + rect!.width).toBeLessThanOrEqual(320);
  } finally {await c.close();}
});

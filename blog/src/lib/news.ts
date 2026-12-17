/** News is an editorial decision, never a side effect of publishing the article today. */
interface NewsEntry { id: string; data: { tags: readonly string[]; category: string } }

// These eight dispatches featured in the original research section but predate
// consistent tagging. Keep their public placement without changing dates or URLs.
// For new research updates, use the 'AI News' tag in article frontmatter.
const originalDispatches = new Set([
  'agentic-kernel-generation-auto-kforge',
  'llm-asr-speech-va-ctc-grpo',
  'loopbit-nen-low-bit-tu-sua-loi',
  'lora-dora-pissa-vera-qlora',
  'moe-tpu-open-data-va-multimodal-code',
  'nen-kv-cache-xuyen-lop-healing',
  'pretraining-misalignment-va-verifiable-oracle',
  'suy-luan-tiem-an-va-activation-contexts',
]);

export function isNewsPost(post: NewsEntry): boolean {
  return post.data.tags.includes('AI News')
    || (post.data.category === 'kien-thuc' && originalDispatches.has(post.id));
}

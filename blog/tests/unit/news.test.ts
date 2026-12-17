import { describe, it, expect } from 'vitest';
import { isNewsPost } from '../../src/lib/news';

const entry = (id: string, tags: string[], date: string, category = 'kien-thuc') => ({
  id, data: { date: new Date(date), tags, category },
});
describe('news is editorial rather than chronological', () => {
  it('keeps a newly published foundational lesson out of the news feed', () => {
    expect(isNewsPost(entry('hoi-quy-tuyen-tinh', ['Nền tảng'], '2026-12-19'))).toBe(false);
  });
  it('includes an explicitly tagged preprint regardless of publication date', () => {
    for (const date of ['2025-01-01', '2026-12-19']) {
      expect(isNewsPost(entry('bai-bao-moi', ['AI News'], date))).toBe(true);
    }
  });
  it('keeps an original commissioned research update even without a tag', () => {
    expect(isNewsPost(entry('llm-asr-speech-va-ctc-grpo', ['ASR'], '2026-12-13'))).toBe(true);
  });
  it('does not treat a project with the same legacy ID as news', () => {
    expect(isNewsPost(entry('llm-asr-speech-va-ctc-grpo', ['ASR'], '2026-12-13','du-an'))).toBe(false);
  });
});

import { describe, expect, it } from 'vitest';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import { articleModes, modeSource, MODES } from '../../src/lib/modes';
import { COVER_STYLES } from '../../src/lib/covers';

const POSTS_ROOT = resolve(import.meta.dirname, '../../src/content/posts');
const posts = readdirSync(POSTS_ROOT, { recursive: true }).map(String).filter((file) => file.endsWith('.mdx')).map((file) => {
  const source = readFileSync(resolve(POSTS_ROOT, file), 'utf8');
  return { id: basename(file, '.mdx'), file, source, body: source.replace(/^---\n[\s\S]*?\n---\n/, '') };
});
const ids = new Set(posts.map((post) => post.id));
const modern = posts.filter((post) => /^<Beginner>$/m.test(post.body));
const lessons = [...readFileSync(resolve(import.meta.dirname, '../../src/lib/path.ts'), 'utf8').matchAll(/'([a-z0-9-]+)'/g)].map((match) => match[1]!).filter((id) => ids.has(id));

/** Pairs written in <Tag items={[['a', 'b'], …]} />. */
const pairs = (source: string, tag: string) => {
  const list = source.match(new RegExp(`<${tag}\\s[\\s\\S]*?\\]\\}\\s*/>`))?.[0] ?? '';
  return [...list.matchAll(/\['([^']*)', '([^']*)'\]/g)].map((match) => [match[1]!, match[2]!] as const);
};

describe('ba cách đọc', () => {
  it('đọc đúng từng phần trong một tệp và tính riêng thời gian', () => {
    const body = '<Beginner>\n\nMột hai ba.\n\n</Beginner>\n\n<Engineer>\n\n```python\nprint(1)\n```\n\n</Engineer>\n\n<Expert>\n\nÝ kiến.\n\n</Expert>\n';
    expect(modeSource(body, 'Beginner')).toBe('Một hai ba.');
    expect(articleModes(body).map((mode) => mode.id)).toEqual(['beginner', 'engineer', 'expert']);
    expect(articleModes('Bài cũ chưa chia.')).toEqual([]);
  });

  it('mọi bài trong lộ trình ở trang chủ đều có đủ ba cách đọc', () => {
    expect(lessons.length).toBeGreaterThanOrEqual(33);
    const missing = lessons.filter((id) => !modern.some((post) => post.id === id));
    expect(missing).toEqual([]);
  });

  it.each(modern.map((post) => [post.id, post] as const))('%s: đủ ba phần, không chữ nào nằm ngoài', (_, post) => {
    expect(articleModes(post.body)).toHaveLength(3);
    const outside = MODES.reduce((rest, { tag }) => rest.replace(new RegExp(`^<${tag}>$[\\s\\S]*?^</${tag}>$`, 'gm'), ''), post.body).trim();
    expect(outside).toBe('');

    const beginner = modeSource(post.body, 'Beginner'), engineer = modeSource(post.body, 'Engineer'), expert = modeSource(post.body, 'Expert');
    expect(beginner).toContain('<Vocab');
    expect(pairs(beginner, 'AskMore').length, 'bản dễ hiểu phải kể nốt những điều câu chuyện chưa kịp kể').toBeGreaterThanOrEqual(4);
    for (const [question, answer] of pairs(beginner, 'AskMore')) {
      expect(question, 'phải là một câu hỏi').toMatch(/[?？]$/);
      expect(answer.split(/\s+/).length, `câu trả lời dài quá cho người mới: ${question}`).toBeLessThanOrEqual(60);
    }
    expect(beginner).toContain('<QuizCheck');
    expect(beginner.match(/\$\$/g)?.length ?? 0, 'bản dễ hiểu có nhiều nhất một công thức, đặt ở cuối').toBeLessThanOrEqual(2);
    expect(pairs(engineer, 'Terms').length, 'bản kỹ thuật phải có tên gọi chuẩn để tra tiếp').toBeGreaterThanOrEqual(6);
    expect(engineer).toContain('<SeeAlso');
    expect(engineer).toContain('**Nguồn');
    expect(engineer).toMatch(/https:\/\//);
    expect(expert).toContain('<Verdict');
    expect(expert).toContain('<SeeAlso');
    expect(expert.match(/https:\/\//g)?.length ?? 0, 'bản chuyên gia phải dẫn nguồn').toBeGreaterThanOrEqual(2);
  });

  it('mọi gợi ý đọc thêm trỏ tới bài có thật, và không trỏ về chính nó', () => {
    for (const post of modern) for (const match of post.body.matchAll(/\{\s*id:\s*'([^']+)'/g)) {
      expect(ids.has(match[1]!), `${post.id} → ${match[1]}`).toBe(true);
      expect(match[1], post.id).not.toBe(post.id);
    }
  });

  it('bài nào cũng có ảnh bìa thật, và cách đặt ảnh chỉ khai báo cho bài có thật', () => {
    for (const post of posts) {
      const cover = post.source.match(/^cover:\s*(.+)$/m)?.[1]?.trim();
      expect(cover && existsSync(resolve(POSTS_ROOT, post.file, '..', cover)), post.file).toBe(true);
    }
    expect(Object.keys(COVER_STYLES).filter((id) => !posts.some((post) => post.id === id))).toEqual([]);
  });

  it('bài chưa chia ba cách đọc vẫn giữ ảnh bìa, đề mục và nguồn', () => {
    for (const post of posts.filter((item) => !modern.includes(item))) {
      const cover = post.source.match(/^cover:\s*(.+)$/m)?.[1]?.trim();
      expect(cover && existsSync(resolve(POSTS_ROOT, post.file, '..', cover)), post.file).toBe(true);
      expect(post.body.match(/^##\s+/gm)?.length ?? 0, post.file).toBeGreaterThanOrEqual(2);
      expect(post.body, post.file).toMatch(/https:\/\//);
    }
  });
});

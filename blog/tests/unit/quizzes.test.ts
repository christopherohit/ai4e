import { describe, expect, it } from 'vitest';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import { mathText } from '../../src/lib/remark-modes.mjs';
import { MODE_IDS, MODES, modeSource } from '../../src/lib/modes';
import { arrange, hash, quizText, quizVersion, QUIZ_SIZE, type QuizSet } from '../../src/lib/quiz';

const ROOT = resolve(import.meta.dirname, '../../src/content');
const files = readdirSync(resolve(ROOT, 'quizzes')).filter((file) => file.endsWith('.json'));
const posts = new Map(readdirSync(resolve(ROOT, 'posts'), { recursive: true }).map(String).filter((file) => file.endsWith('.mdx'))
  .map((file) => [basename(file, '.mdx'), readFileSync(resolve(ROOT, 'posts', file), 'utf8')]));
const sets = files.map((file) => [basename(file, '.json'), JSON.parse(readFileSync(resolve(ROOT, 'quizzes', file), 'utf8')) as QuizSet] as const);

const plain = (heading: string) => heading.replace(/\$([^$]+)\$/g, (_, math: string) => mathText(math)).replace(/[`*]/g, '').trim();
const words = (text: string) => text.split(/\s+/).length;

describe('phiếu kiểm tra cuối bài', () => {
  it('xếp đáp án đều các vị trí, lần nào cũng như nhau, và không nhận HTML', () => {
    const item = (q: string) => ({ q, right: 'đúng', why: 'vì', wrong: [['a', 'b'], ['c', 'd']] as [string, string][], see: 'x' });
    const spots = Array.from({ length: 15 }, (_, index) => arrange(item(`câu ${index}`), index, 7).findIndex((choice) => choice.correct));
    for (const spot of [0, 1, 2]) expect(spots.filter((value) => value === spot)).toHaveLength(5);
    expect(arrange(item('q'), 3, 7)).toEqual(arrange(item('q'), 3, 7));
    expect(quizVersion([item('q')])).not.toBe(quizVersion([item('p')]));
    expect(quizText('a < b là `x<y>` và *nhấn* 2 * 3')).toBe('a &lt; b là <code>x&lt;y&gt;</code> và <em>nhấn</em> 2 * 3');
  });

  it.each(sets)('%s: mỗi cách đọc đủ 15 câu, câu nào cũng chỉ về một phần có thật', (id, set) => {
    const source = posts.get(id);
    expect(source, 'phải có bài viết cùng tên').toBeTruthy();
    for (const mode of MODE_IDS) {
      const items = set[mode];
      expect(items, mode).toHaveLength(QUIZ_SIZE);
      const text = modeSource(source!, MODES.find((entry) => entry.id === mode)!.tag);
      const heads = new Set([...text.replace(/```[\s\S]*?```/g, '').matchAll(/^#{2,3}\s+(.+)$/gm)].map((match) => plain(match[1]!)));
      expect(new Set(items.map((item) => item.q)).size, `${mode}: câu hỏi trùng nhau`).toBe(QUIZ_SIZE);
      for (const item of items) {
        const where = `${mode}: ${item.q}`;
        expect(heads.has(item.see), `${where} → không có phần “${item.see}”`).toBe(true);
        expect(item.wrong.length, where).toBeGreaterThanOrEqual(2);
        const labels = [item.right, ...item.wrong.map(([label]) => label)];
        expect(new Set(labels).size, `${where}: đáp án trùng nhau`).toBe(labels.length);
        for (const why of [item.why, ...item.wrong.map(([, reason]) => reason)]) expect(words(why), `${where}: lời giải quá ngắn: ${why}`).toBeGreaterThanOrEqual(4);
      }
      expect(new Set(items.map((item) => item.see)).size, `${mode}: câu hỏi phải trải khắp bài`).toBeGreaterThanOrEqual(7);
      // Không đoán được bằng cách luôn chọn câu dài nhất.
      const longest = items.filter((item) => item.wrong.every(([label]) => item.right.length > label.length * 1.15)).length;
      expect(longest, `${mode}: đáp án đúng dài nhất ở quá nhiều câu`).toBeLessThanOrEqual(6);
      const spots = items.map((item, index) => arrange(item, index, hash(id + mode)).findIndex((choice) => choice.correct));
      for (let index = 2; index < spots.length; index += 1) expect(spots[index] === spots[index - 1] && spots[index] === spots[index - 2], `${mode}: ba câu liền cùng một vị trí`).toBe(false);
    }
  });

  it.each(sets)('%s: bài có phiếu phải đạt độ dài mới, bản dễ hiểu có câu chốt và câu ngắn', (id) => {
    const source = posts.get(id)!;
    const prose = (tag: 'Beginner' | 'Engineer' | 'Expert') => words(modeSource(source, tag).replace(/```[\s\S]*?```/g, ' ').replace(/\$\$[\s\S]*?\$\$/g, ' ').replace(/<\/?[A-Za-z][^>]*>/g, ' '));
    expect(prose('Beginner'), 'bản dễ hiểu quá ngắn').toBeGreaterThanOrEqual(2800);
    expect(prose('Engineer'), 'bản kỹ thuật quá ngắn').toBeGreaterThanOrEqual(2000);
    expect(prose('Expert'), 'bản chuyên gia quá ngắn').toBeGreaterThanOrEqual(1700);
    const beginner = modeSource(source, 'Beginner');
    expect(beginner.match(/<Recap>/g)?.length ?? 0, 'bản dễ hiểu cần câu chốt sau mỗi phần').toBeGreaterThanOrEqual(8);
    // Câu dài làm người mới hụt hơi: trung bình dưới 14 chữ, không câu nào quá 40.
    const flat = beginner.replace(/<(AskMore|Vocab|QuizCheck)[\s\S]*?\/>/g, '').replace(/\$\$[\s\S]*?\$\$/g, '').replace(/^\|.*$/gm, '').replace(/^#+ .*$/gm, '').replace(/<\/?[A-Za-z][^>]*>/g, '');
    const sentences = flat.split(/(?<=[.!?:…])\s+|\n{2,}|^- |\n- /m).map((text) => text.trim()).filter((text) => words(text) > 2);
    expect(sentences.reduce((sum, text) => sum + words(text), 0) / sentences.length, 'câu trung bình quá dài').toBeLessThan(14);
    expect(sentences.filter((text) => words(text) > 40), 'câu quá dài').toEqual([]);
  });

  it('ảnh bìa của bài có phiếu là tệp thật', () => {
    for (const [id] of sets) {
      const cover = posts.get(id)!.match(/^cover:.*covers\/(.+)$/m)?.[1]?.trim();
      expect(cover && existsSync(resolve(ROOT, '../assets/covers', cover)), id).toBe(true);
    }
  });
});

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { unified } from '@astrojs/markdown-remark';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { rehypeKatexViet } from '../../src/lib/rehype-katex-viet.mjs';

/** Dựng HTML đúng như trang thật: Markdown, KaTeX, rồi bước vá chữ Việt. */
async function html(markdown: string) {
  const processor = await unified({ remarkPlugins: [remarkMath], rehypePlugins: [rehypeKatex, rehypeKatexViet] }).createRenderer({} as never);
  return (await processor.render(markdown)).code.replace(/\u00a0/g, ' '); // KaTeX dùng dấu cách không ngắt
}

describe('chữ Việt trong công thức', () => {
  it('ghép dấu trở lại vào chữ, cả phần nhìn lẫn phần đọc thành tiếng', async () => {
    const out = await html('$\\text{định nghĩa mâu thuẫn, số lần gấp đôi, ngưỡng}$');
    expect(out.match(/định nghĩa mâu thuẫn, số lần gấp đôi, ngưỡng/g)?.length).toBe(3); // MathML, mã nguồn, phần nhìn
    expect(out).not.toContain('accent-body');
    expect(out).not.toContain('<mover');
  });
  it('không đụng tới dấu mũ của toán', async () => {
    const out = await html('$\\hat{y} = \\tilde{x} + \\text{softmax}(z)$');
    expect(out.match(/accent-body/g)?.length).toBe(2); expect(out).toContain('softmax');
  });
  it('giữ công thức nằm trong chữ', async () => {
    const out = await html('$$\\text{điểm $x_1$ xa}$$');
    expect(out).toContain('msupsub');
  });
  it('CSS và bản dựng công thức cùng một phiên bản, nếu không chỉ số sẽ to bằng chữ chính', async () => {
    const css = readFileSync(new URL('../../node_modules/katex/dist/katex.min.css', import.meta.url), 'utf8');
    const small = (await html('$x_{t-1}$')).match(/class="([\w-]*sizing) reset-size6 size3/)?.[1];
    expect(small).toBeTruthy();
    expect(css).toContain(`.${small}.reset-size6.size3`);
  });
});

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { unified } from '@astrojs/markdown-remark';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { rehypeFormulas } from '../../src/lib/rehype-formulas.mjs';

/** Dựng HTML đúng như trang thật: Markdown, KaTeX, rồi hai bước vá. */
async function html(markdown: string) {
  const processor = await unified({ remarkPlugins: [remarkMath], rehypePlugins: [[rehypeKatex, { strict: false }], rehypeFormulas] }).createRenderer({} as never);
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

describe('công thức dài xuống dòng', () => {
  const drawn = async (tex: string) => (await html(`$$\n${tex}\n$$`)).split('class="katex-html"')[1];
  const count = (out: string, name: string) => out.split(`class="${name}"`).length - 1;
  it('tách vế ở khoảng trống lớn, rồi trước dấu bằng, rồi trước dấu cộng', async () => {
    const out = await drawn('a = b, \\qquad c = d + e');
    expect([count(out, 'clause'), count(out, 'gap-wide'), count(out, 'part'), count(out, 'base')]).toEqual([2, 1, 4, 5]);
  });
  it('không ngắt trong ngoặc', async () => {
    const out = await drawn('y = 1 - (1 - p)^{m - 1}');
    expect([count(out, 'clause'), count(out, 'part'), count(out, 'base')]).toEqual([1, 2, 3]);
    expect(count(await drawn('E[\\log D(x)] + E[\\log(1 - D(G(z)))]'), 'base')).toBe(2); // “)]” là một ký hiệu, đóng hai ngoặc
  });
  it('không làm mất ký hiệu nào', async () => {
    const letters = (out: string) => out.replace(/<[^>]+>/g, '').replace(/[\s\u200b]/g, '');
    for (const tex of ['P(w \\mid c) = \\frac{n_{w,c} + \\alpha}{N_c + \\alpha V}', '\\mathcal L = \\alpha T^2 KL(p \\Vert q) + (1 - \\alpha) CE,\\quad q = z / T'])
      expect(letters(await drawn(tex)).replace(/^[^>]*>/, '')).toBe(letters((await html(`$${tex.replace('\\quad', '')}$`)).split('class="katex-html"')[1]).replace(/^[^>]*>/, ''));
  });
});

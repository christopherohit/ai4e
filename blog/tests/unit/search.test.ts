import { describe, expect, it } from 'vitest';
import { glossaryNames } from '../../src/lib/glossary';
import { foldTone } from '../../src/lib/normalize';
import { createSearchEngine, highlight, matchedNames, searchDocs, snippet, stripMdx, type SearchDoc } from '../../src/lib/search';

const doc = (partial: Partial<SearchDoc> & Pick<SearchDoc, 'id' | 'title'>): SearchDoc => ({
  url: `/kien-thuc/${partial.id}/`,
  description: '',
  category: 'kien-thuc',
  tags: [],
  headings: [],
  body: '',
  ...partial,
});

const FIXTURE: SearchDoc[] = [
  doc({
    id: 'cnn-explainer',
    title: 'CNN Explainer: mạng nơ-ron tích chập hoạt động thế nào?',
    description: 'Khám phá từng lớp tích chập, ReLU và max pooling của một mạng nơ-ron phân loại ảnh.',
    tags: ['CNN', 'Thị giác máy tính', 'Học sâu'],
    headings: ['Tích chập là gì?', 'Hàm kích hoạt ReLU'],
    body: 'Mạng nơ-ron tích chập dùng các bộ lọc trượt trên ảnh để phát hiện cạnh và họa tiết.',
  }),
  doc({
    id: 'transformer-explainer',
    title: 'Transformer Explainer: bên trong GPT-2',
    description: 'Cơ chế self-attention, embedding và dự đoán token tiếp theo.',
    tags: ['Transformer', 'Cơ chế chú ý', 'Mô hình ngôn ngữ'],
    headings: ['Self-attention', 'Query, Key, Value'],
    body: 'Mỗi token tạo vector query, key và value; attention đo mức liên quan giữa các token. Mạng nơ-ron MLP xử lý tiếp.',
  }),
  doc({
    id: 'dodrio',
    category: 'du-an',
    url: '/du-an/dodrio/',
    title: 'Dodrio: khám phá các đầu chú ý của Transformer',
    description: 'Công cụ tương tác phân tích attention head theo cú pháp và ngữ nghĩa.',
    tags: ['Transformer', 'Cơ chế chú ý', 'Khả năng diễn giải'],
    headings: ['Attention head'],
    body: 'Dodrio tóm tắt trọng số chú ý của BERT.',
  }),
  doc({
    id: 'fairvis',
    category: 'du-an',
    url: '/du-an/fairvis/',
    title: 'FairVis: kiểm tra tính công bằng của mô hình học máy',
    description: 'Phát hiện thiên lệch giữa các nhóm con.',
    tags: ['Công bằng', 'Thiên lệch'],
    headings: ['Nhóm con'],
    body: 'Mạng nơ-ron hay cây quyết định đều có thể thiên lệch.',
  }),
  doc({
    id: 'diffusion-explainer',
    title: 'Diffusion Explainer: từ nhiễu đến hình ảnh',
    description: 'Mô hình khuếch tán Stable Diffusion sinh ảnh từ câu lệnh văn bản.',
    tags: ['Diffusion', 'Mô hình sinh'],
    headings: ['Khử nhiễu'],
    body: 'Mô hình khuếch tán khử nhiễu dần dần trong không gian ẩn.',
  }),
];

const engine = createSearchEngine(FIXTURE);
const ids = (query: string, category?: 'kien-thuc' | 'du-an') =>
  searchDocs(engine, query, { category }).map((hit) => hit.doc.id);

describe('searchDocs ranking', () => {
  it('finds the CNN post first for "mang no ron" (no diacritics)', () => {
    expect(ids('mang no ron')[0]).toBe('cnn-explainer');
  });

  it('finds the CNN post first for "mạng nơ-ron" (with diacritics)', () => {
    expect(ids('mạng nơ-ron')[0]).toBe('cnn-explainer');
  });

  it('ranks transformer/dodrio first for "attention"', () => {
    expect(ids('attention').slice(0, 2).sort()).toEqual(['dodrio', 'transformer-explainer']);
  });

  it('expands English synonyms to Vietnamese text', () => {
    expect(ids('fairness')[0]).toBe('fairvis');
    expect(ids('convolution')[0]).toBe('cnn-explainer');
    expect(ids('khuech tan')[0]).toBe('diffusion-explainer');
  });

  it('supports prefix and fuzzy matching', () => {
    expect(ids('transfor')).toContain('transformer-explainer');
    expect(ids('difusion')[0]).toBe('diffusion-explainer');
  });

  it('filters by category', () => {
    expect(ids('attention', 'du-an')).toEqual(['dodrio']);
  });

  it('returns nothing for blank queries', () => {
    expect(ids('   ')).toEqual([]);
  });
});

describe('highlight', () => {
  it('marks matches regardless of diacritics and escapes HTML', () => {
    expect(highlight('Mạng nơ-ron <b>', ['mang', 'no'])).toBe('<mark>Mạng</mark> <mark>nơ</mark>-ron &#60;b&#62;');
  });

  it('marks prefix matches only up to the term length', () => {
    expect(highlight('Transformer', ['trans'])).toBe('<mark>Trans</mark>former');
  });
});

describe('highlight in Vietnamese', () => {
  it('does not treat a short syllable as a prefix', () => {
    expect(highlight('nói về nơ-ron và nối dây', ['no', 'ron'])).toBe('nói về <mark>nơ</mark>-<mark>ron</mark> và nối dây');
  });

  it('marks what the reader typed, and synonyms only when nothing typed is on the card', () => {
    const [first] = searchDocs(engine, 'mạng nơ-ron');
    expect(first!.terms).toEqual(['mang', 'no', 'ron']);
    const [fair] = searchDocs(engine, 'fairness');
    expect(highlight(fair!.doc.title + ' ' + fair!.doc.description, fair!.terms)).toContain('<mark>');
  });
});

describe('snippet', () => {
  it('returns an excerpt around the first match', () => {
    const text = `${'mở đầu '.repeat(60)}tích chập ở đây ${'kết thúc '.repeat(60)}`;
    const result = snippet(text, ['tich'], 100);
    expect(result.startsWith('…')).toBe(true);
    expect(result).toContain('tích chập');
    expect(result.length).toBeLessThanOrEqual(102);
  });
});

describe('cụm từ gõ nguyên vẹn', () => {
  const docs = [
    doc({ id: 'hoi-duong', title: 'Hỏi đường: quy tắc đi tiếp', description: 'Hỏi ai, quy tắc nào, hỏi mấy lần, quy về đâu.', body: 'Hỏi rồi quy ra điểm. Hỏi nữa, quy nữa.' }),
    doc({ id: 'hoi-quy', title: 'Kẻ một đường thẳng qua đám điểm', description: 'Bài toán hồi quy đầu tiên.', body: 'Hồi quy tuyến tính.' }),
    doc({ id: 'cross', title: 'Cross-attention: hỏi sang câu khác', tags: ['attention'], headings: ['Attention giữa hai câu'] }),
    doc({ id: 'self', title: 'Attention tính bằng tay', tags: ['attention'] }),
  ];
  const engine = createSearchEngine(docs);

  it('có dấu thì đúng dấu mới được lên trước', () => {
    expect(searchDocs(engine, 'hồi quy')[0]?.doc.id).toBe('hoi-quy');
    expect(searchDocs(engine, 'hoi quy').map((hit) => hit.doc.id)).toContain('hoi-quy');
  });

  it('“hóa” và “hoá” là một', () => {
    expect(foldTone('Chuẩn hóa, chuẩn hoá, thủy, thuỷ, hoàn toàn')).toBe('chuẩn hoá, chuẩn hoá, thuỷ, thuỷ, hoàn toàn');
    const near = doc({ id: 'xa', title: 'Hoa chuẩn bị nở', description: 'Chuẩn bị rồi hoá ra lại chuẩn.' }), right = doc({ id: 'dung', title: 'Chỉnh tiếng cho vừa', description: 'Phép chuẩn hoá trong mạng.' });
    expect(searchDocs(createSearchEngine([near, right]), 'chuẩn hóa')[0]?.doc.id).toBe('dung');
  });

  it('tựa đề mở đầu bằng đúng từ ấy thì đứng đầu', () => {
    expect(searchDocs(engine, 'attention')[0]?.doc.id).toBe('self');
  });
});

describe('tên gọi chuẩn trong bài', () => {
  const body = `<Vocab words={[\n  ['Sao chép khi ghi', 'Dùng chung tới khi có người muốn sửa.'],\n]} />\n\n<Terms items={[\n  ['copy-on-write', 'Chỉ sao ra khi sắp ghi.'],\n  ['latent d<sub>c</sub>', 'Số chiều, xem <em>rank</em>.'],\n]} />`;

  it('lấy cột đầu của <Terms> và <Vocab>, bỏ thẻ', () => {
    expect(glossaryNames(body)).toEqual(['Sao chép khi ghi', 'copy-on-write', 'latent dc']);
    expect(glossaryNames('Bài chưa có danh sách nào.')).toEqual([]);
  });

  it('gõ tên tiếng Anh là ra bài, kèm lý do', () => {
    const paged = doc({ id: 'paged-attention', title: 'Cắt trí nhớ thành trang', glossary: glossaryNames(body) });
    const [hit] = searchDocs(createSearchEngine([...FIXTURE, paged]), 'copy on write');
    expect(hit?.doc.id).toBe('paged-attention');
    expect(matchedNames(paged, 'Copy on write')).toEqual(['copy-on-write']);
    expect(matchedNames(paged, 'sao chep')).toEqual(['Sao chép khi ghi']);
    expect(matchedNames(paged, 'transformer')).toEqual([]);
  });
});

describe('stripMdx', () => {
  it('removes frontmatter, imports, JSX, math and markdown syntax', () => {
    const source = `---\ntitle: x\n---\nimport A from './a';\n\n<VizEmbed viz="x" />\n\n## Tiêu đề\n\nCông thức $x^2$ và\n\n$$\n\\sum_i x_i\n$$\n\n<Callout type="try">\nNhấp **vào** [đây](https://a.b).\n</Callout>\n\n- mục một\n`;
    expect(stripMdx(source)).toBe('Tiêu đề Công thức và Nhấp vào đây. mục một');
  });

  it('keeps sentences inside component props and nothing else of the tag', () => {
    const source = `<StoryHook level="Cơ bản" question="Làm sao dạy <strong>một mạng</strong> tự vẽ?" takeaways={['Học phân phối, không chép ảnh', 'b']} />\n\nVì $a \\lt b$ nên 2 < 3.`;
    expect(stripMdx(source)).toBe('Làm sao dạy một mạng tự vẽ? Học phân phối, không chép ảnh Vì nên 2 < 3.');
  });
});

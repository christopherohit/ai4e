import { explorer, h, num, s, vn, type Cell, type CustomBlock } from '../../_shared/o-ly/kit';
import { bars } from '../../_shared/o-ly/parts';

const BASE = [0.42, -0.31, 0.08, 0.55, -0.12, 0.27, -0.48, 0.19], ODD = 5, LOUD = 2.8;
/** Một thước đối xứng: số lớn nhất rơi đúng vào nấc cuối. */
export const ruler = (values: number[], bits: number) => Math.max(...values.map(Math.abs)) / (2 ** (bits - 1) - 1);

explorer('quantization-steps', (ex) => {
  let bits = 4, loud = false, split = false;
  const w = () => BASE.map((x, i) => (loud && i === ODD ? LOUD : x));
  const groupOf = (i: number) => (split ? Math.floor(i / 4) : 0), groups = () => (split ? 2 : 1);
  const scale = (g: number) => ruler(w().filter((_, i) => groupOf(i) === g), bits);
  const q = (i: number) => Math.round(w()[i] / scale(groupOf(i))), back = (i: number) => q(i) * scale(groupOf(i)), miss = (i: number) => back(i) - w()[i];
  const rmse = () => Math.sqrt(BASE.reduce((sum, _, i) => sum + miss(i) ** 2, 0) / BASE.length);
  const names = BASE.map((_, i) => String(i + 1)), row = (id: string, i: number): [string, Cell[]] => [id, [[i, 0]]];

  const H = 372, svg = s('svg', { class: 'ex-plot', viewBox: `0 0 250 ${H}` });
  const ladder: CustomBlock = {
    id: 'ladder', el: svg as unknown as HTMLElement, title: { beginner: 'Cái thang', engineer: 'Lưới các mức' }, from: ['w'],
    note: { beginner: 'mỗi số phải đứng lên một nấc', engineer: 'chấm: số gốc. Vạch: mức biểu diễn được' },
    render: () => {
      const top = Math.max(...w().map(Math.abs)) * 1.06, y = (v: number) => H / 2 - (v / top) * (H / 2 - 12), out: SVGElement[] = [];
      for (let g = 0; g < groups(); g++) {
        const wide = groups() === 2 ? 112 : 230, x0 = 10 + g * 128, step = scale(g), most = 2 ** (bits - 1) - 1, near = Math.abs(y(step) - y(0));
        if (near < 2.4) out.push(s('rect', { class: 'qz-dense', x: x0, y: y(most * step), width: wide, height: y(-most * step) - y(most * step) }));
        else for (let k = -most; k <= most; k++) out.push(s('line', { class: k ? 'qz-rung' : 'qz-rung zero', x1: x0, x2: x0 + wide, y1: y(k * step), y2: y(k * step) }));
        out.push(s('path', { class: 'axis', d: `M${x0} 6V${H - 6}M${x0 + wide} 6V${H - 6}` }));
        const mine = names.map((_, i) => i).filter((i) => groupOf(i) === g);
        mine.forEach((i, n) => { const x = x0 + ((n + 0.5) / mine.length) * wide; out.push(s('line', { class: 'qz-move', x1: x, x2: x, y1: y(w()[i]), y2: y(back(i)) }), s('circle', { class: `qz-dot${loud && i === ODD ? ' is-loud' : ''}`, cx: x, cy: y(w()[i]), r: 7 }), s('rect', { class: 'qz-land', x: x - 9, y: y(back(i)) - 3, width: 18, height: 6 })); });
      }
      svg.replaceChildren(...out);
    },
  };
  ex.graph([
    { id: 'w', tone: 'q', title: { beginner: 'Tám số trong máy', engineer: 'w: trọng số gốc' }, note: { beginner: 'viết đầy đủ, rất dài', engineer: '16 bit mỗi số' }, rows: () => names, cols: () => 1, value: (i) => w()[i], edit: (i, _, v) => { if (i === ODD && loud) return; BASE[i] = Math.max(-0.99, Math.min(0.99, v)); }, where: (i) => `số thứ ${i + 1}`,
      trace: (i) => ({ calc: { beginner: loud && i === ODD ? `Số này to bất thường: <mark>${vn(w()[i])}</mark>. Cả nhóm phải theo cái thước của nó.` : `Số gốc là <mark>${vn(w()[i])}</mark>. Bấm hai lần để thử số khác.`, engineer: loud && i === ODD ? `Ngoại lai w = <mark>${vn(w()[i])}</mark> quyết định thang đo của cả nhóm.` : `w = <mark>${vn(w()[i])}</mark>` } }) },
    ladder,
    { id: 's', tone: 'k', title: { beginner: 'Khoảng cách một nấc', engineer: 's: thang đo' }, note: { beginner: 'số to nhất chia cho số nấc', engineer: 'max|w| / (2^(b−1) − 1)' }, from: ['w'], rows: () => (split ? ['1–4', '5–8'] : ['cả 8']), cols: () => 1, digits: 3, value: (g) => scale(g), shade: () => 0.4, where: () => '',
      trace: (g) => { const mine = w().filter((_, i) => groupOf(i) === g), big = Math.max(...mine.map(Math.abs)), most = 2 ** (bits - 1) - 1; return { uses: [['w', names.map((_, i) => [i, 0] as const).filter(([i]) => groupOf(i) === g && Math.abs(w()[i]) === big)]], calc: { beginner: `Số to nhất là ${num('q', big)}. Với ${bits} bit có ${most} nấc về mỗi phía, nên mỗi nấc cách nhau <span class="eq">${vn(big)} : ${most} = <mark>${vn(scale(g), 3)}</mark></span>.`, engineer: `s = max|w| / ${most} = <mark>${vn(scale(g), 4)}</mark>` } }; } },
    { id: 'q', tone: 'w', title: { beginner: 'Chỉ ghi số nấc', engineer: 'q: số nguyên' }, note: { beginner: 'ngắn hơn nhiều', engineer: 'b bit mỗi số' }, rows: () => names, cols: () => 1, digits: 0, value: (i) => q(i), where: (i) => `số thứ ${i + 1}`,
      trace: (i) => ({ uses: [row('w', i), row('s', groupOf(i))], calc: { beginner: `<span class="eq">${num('q', w()[i])} : ${num('k', scale(groupOf(i)), 3)} = ${vn(w()[i] / scale(groupOf(i)))}</span>, làm tròn thành nấc <mark>${vn(q(i))}</mark>. Chỉ cần cất con số này, tốn ${bits} bit.`, engineer: `q = round(w/s) = round(${vn(w()[i] / scale(groupOf(i)))}) = <mark>${vn(q(i))}</mark>` } }) },
    { id: 'b', tone: 'out', title: { beginner: 'Lúc dùng, nhân trở lại', engineer: 'ŵ = q·s' }, note: { beginner: 'gần giống số cũ' }, rows: () => names, cols: () => 1, value: (i) => back(i), where: (i) => `số thứ ${i + 1}`,
      trace: (i) => ({ uses: [row('q', i), row('s', groupOf(i))], calc: { beginner: `Nấc ${num('w', q(i))} × ${num('k', scale(groupOf(i)), 3)} = <mark>${vn(back(i))}</mark>. Số gốc là ${num('q', w()[i])}.`, engineer: `ŵ = ${num('w', q(i))} × ${num('k', scale(groupOf(i)), 3)} = <mark>${vn(back(i), 3)}</mark>` } }) },
    { id: 'e', tone: 'div', title: { beginner: 'Lệch bao nhiêu', engineer: 'ŵ − w' }, rows: () => names, cols: () => 1, value: (i) => miss(i), shade: (v) => Math.min(1, Math.abs(v) / 0.25), where: (i) => `số thứ ${i + 1}`,
      trace: (i) => ({ uses: [row('w', i), row('b', i)], calc: { beginner: `Lệch <mark>${vn(miss(i))}</mark>. Lệch nhiều nhất là nửa nấc, tức ${vn(scale(groupOf(i)) / 2, 3)}.`, engineer: `Sai số ≤ s/2 = ${vn(scale(groupOf(i)) / 2, 3)}. RMSE cả hàng: <mark>${vn(rmse(), 3)}</mark>.` } }) },
    { ...bars('size', { beginner: 'Mô hình 7 tỷ số nặng bao nhiêu?', engineer: 'Trọng số của mô hình 7 tỷ tham số' }, () => [{ label: '16 bit', p: 1, text: '14 GB', tone: 'q' }, { label: `${bits} bit`, p: bits / 16, text: `${vn(bits * 7 / 8, 1)} GB`, tone: 'w', hit: true }]), from: [] },
  ], [['w'], ['ladder'], ['s'], ['q'], ['b'], ['e'], ['size']]);
  const bit = ex.slider({ beginner: 'Mỗi số được viết bằng', engineer: 'Số bit' }, { min: 2, max: 8, step: 1, value: 4, format: (v) => `${v} bit` }, (v) => { bits = v; });
  const odd = ex.toggle({ beginner: 'Có một số to bất thường', engineer: 'Thêm ngoại lai' }, false, (on) => { loud = on; });
  const two = ex.toggle({ beginner: 'Mỗi bốn số một thước', engineer: 'Thang đo theo nhóm 4' }, false, (on) => { split = on; });
  const use = (b: number, l: boolean, g: boolean) => { bits = b; loud = l; split = g; bit.set(b); odd.set(l); two.set(g); ex.refresh(); };
  ex.setSteps([
    { title: { beginner: 'Chọn khoảng cách giữa các nấc', engineer: 'Tính thang đo', expert: 'Thang đo là nơi mất mát bắt đầu' }, text: { beginner: 'Thay vì cất cả con số dài, ta dựng một cái thang. Nấc cao nhất vừa bằng số to nhất.', engineer: 'Lượng tử hoá đối xứng: s = max|w| / (2^(b−1) − 1), số 0 được giữ chính xác.', expert: 'Lấy max làm thang nghĩa là một giá trị quyết định độ mịn cho tất cả. Chọn s theo sai số bình phương nhỏ nhất thường tốt hơn.' }, focus: ['w', 'ladder', 's'], enter: () => use(4, false, false), select: ['s', 0, 0] },
    { title: { beginner: 'Bước lên nấc gần nhất', engineer: 'Làm tròn', expert: 'Làm tròn gần nhất không tối ưu cho đầu ra' }, text: { beginner: 'Mỗi số bước lên nấc gần nó nhất, rồi ta chỉ ghi lại “nấc thứ mấy”.', engineer: 'q = round(w / s), cất q bằng b bit. Lúc dùng: ŵ = q·s.', expert: 'Sai số từng trọng số nhỏ nhất chưa chắc sai số của W·x nhỏ nhất. GPTQ chỉnh các trọng số chưa làm tròn để bù phần đã mất.' }, focus: ['ladder', 's', 'q', 'b', 'e'], enter: () => use(4, false, false), select: ['q', 0, 0], sweep: 'q' },
    { title: { beginner: 'Ít bit thì thang thưa', engineer: 'Giảm số bit', expert: 'Dưới 4 bit, mọi thứ đổi khác' }, text: { beginner: 'Với 2 bit chỉ còn ba nấc: −1, 0 và 1. Phần lớn các số bị dồn về 0. Kéo số bit lên xuống để thấy.', engineer: 'Bớt một bit thì khoảng cách nấc tăng khoảng gấp đôi, và sai số cũng vậy.', expert: 'Với 2 bit, làm tròn sau huấn luyện gần như phá hỏng mô hình. Muốn dùng phải huấn luyện với lưới ấy ngay từ đầu, như BitNet.' }, enter: () => use(2, false, false), select: ['b', 1, 0] },
    { title: { beginner: 'Một số to làm hỏng cả nhóm', engineer: 'Ngoại lai', expert: 'Ngoại lai là vấn đề trung tâm' }, text: { beginner: 'Số thứ sáu bỗng to gấp năm lần số khác. Thang phải kéo dài tới đó, nên các nấc thưa ra. Bảy số còn lại gần như mất hết.', engineer: 'Một ngoại lai kéo s lên 5 lần. Phần lớn trọng số rơi vào −1, 0, 1.', expert: 'Trong Qwen2.5-0.5B, ma trận tệ nhất có số lớn nhất gấp 66 lần độ lệch chuẩn. Một thang đo cho cả ma trận ở 4 bit làm mô hình hỏng hẳn.' }, enter: () => use(4, true, false), select: ['b', 0, 0] },
    { title: { beginner: 'Mỗi nhóm một cái thang', engineer: 'Thang đo theo nhóm', expert: 'Tốn thêm chút bộ nhớ, cứu được độ chính xác' }, text: { beginner: 'Cứ bốn số thì có một cái thang riêng. Nhóm đầu lại chính xác như cũ. Chỉ nhóm có số to là còn khổ.', engineer: 'Nhóm 32 tới 128 trọng số một thang là mặc định của GPTQ, AWQ và GGUF.', expert: 'Thang 16 bit cho nhóm 32 tốn thêm 0,5 bit mỗi trọng số. Hãy luôn báo cáo số bit thật, tính cả thang đo.' }, enter: () => use(4, true, true), select: ['b', 0, 0] },
  ]);
});

// Attention một head, tính thật trên câu ngắn. Dùng chung cho các bài về Q/K/V, mặt nạ nhân quả và cross-attention.
import { dot, matmul, num, pct, softmax, vn, word, type Explorer, type Block, type Column, type CustomBlock, type MatrixBlock, type Step, type Text } from './kit';

export interface AttentionSetup {
  /** Các chữ đi hỏi (mỗi chữ một hàng) và các chữ được hỏi (mỗi chữ một cột). */
  asking: string[];
  answering: string[];
  q: number[][];
  k: number[][];
  v: number[][];
  /** Tên hai chiều của Q/K và của V, chỉ để dễ theo dõi. */
  match: [string, string];
  carry: [string, string];
  causal?: boolean;
  causalToggle?: boolean;
  names?: { q?: Text; k?: Text; v?: Text };
  steps: Step[] | ((control: { causal(on: boolean): void }) => Step[]);
  /** Một khối thêm ở cuối hình, được đọc trọng số hiện tại. */
  tail?: (weight: (i: number, j: number) => number) => CustomBlock;
  /** Bỏ phần nhân với V khi bài chỉ nói về bảng trọng số. */
  weightsOnly?: boolean;
}

export function attention(ex: Explorer, setup: AttentionSetup) {
  const { asking, answering } = setup;
  const q = setup.q.map((row) => [...row]), k = setup.k.map((row) => [...row]), v = setup.v.map((row) => [...row]);
  const state = { scale: true, causal: setup.causal ?? false };
  let score: number[][], weight: number[][], out: number[][];
  const root2 = Math.SQRT2;
  const compute = () => {
    score = q.map((row, i) => k.map((key, j) => (state.causal && j > i ? -Infinity : dot(row, key))));
    weight = score.map((row) => softmax(row, state.scale ? root2 : 1));
    out = matmul(weight, v);
  };
  compute();
  /** Thẻ hỏi, thẻ đáp, thẻ ý: số cho sẵn, chỉ cần nói nó nghĩa là gì. */
  const card = (letter: 'Q' | 'K' | 'V', tone: 'q' | 'k' | 'v', name: string, heads: [string, string], meaning: string) => (who: string, dim: number, value: number) => ({
    calc: {
      beginner: `Thẻ ${name} của chữ ${word(tone, who)}, mục “${heads[dim].replace('<br>', ' ')}”, ghi số ${num(tone, value)}. ${meaning}`,
      engineer: `Một phần tử của ${letter}. Trong mô hình thật ${letter} = X·W<sub>${letter}</sub> với W được học; ở đây số cho sẵn. Bấm hai lần vào ô để sửa rồi xem cả hình đổi theo.`,
      expert: `${letter} là phép chiếu tuyến tính, nên head chỉ thấy điều gì đọc ra được một cách tuyến tính từ trạng thái ẩn. Bấm hai lần để sửa số và thử làm phân phối gãy.`,
    },
  });
  const Q = card('Q', 'q', 'hỏi', setup.match, 'Số càng lớn, chữ này càng muốn tìm điều đó.');
  const K = card('K', 'k', 'đáp', setup.match, 'Số càng lớn, chữ này càng có điều đó.');
  const V = card('V', 'v', 'ý', setup.carry, 'Đây là phần nội dung sẽ đưa cho chữ khác.');

  const blocks: MatrixBlock[] = [
    {
      id: 'q', tone: 'q', title: setup.names?.q ?? { beginner: 'Thẻ hỏi', engineer: 'Query', expert: 'Query' }, note: { beginner: 'mình muốn tìm gì?', engineer: `Q: ${asking.length} × 2`, expert: `Q: ${asking.length} × 2` },
      rows: () => asking, cols: () => setup.match, value: (i, j) => q[i][j], edit: (i, j, x) => { q[i][j] = x; compute(); }, trace: (i, j) => Q(asking[i], j, q[i][j]),
    },
    {
      id: 'k', tone: 'k', title: setup.names?.k ?? { beginner: 'Thẻ đáp', engineer: 'Keyᵀ', expert: 'Keyᵀ' }, note: { beginner: 'mình là gì?', engineer: `Kᵀ: 2 × ${answering.length}`, expert: `Kᵀ: 2 × ${answering.length}` },
      rows: () => setup.match.map((name) => name.replace('<br>', ' ')), cols: () => answering, value: (d, j) => k[j][d], edit: (d, j, x) => { k[j][d] = x; compute(); }, trace: (d, j) => K(answering[j], d, k[j][d]),
    },
    {
      id: 's', tone: 'plain', title: { beginner: 'Bảng điểm hợp nhau', engineer: 'Điểm S = Q·Kᵀ', expert: 'S = Q·Kᵀ' }, note: { beginner: 'hàng hỏi, cột đáp', engineer: `${asking.length} × ${answering.length}`, expert: `O(T²) ô` },
      rows: () => asking.length, cols: () => answering.length, where: (i, j) => `${asking[i]} → ${answering[j]}`, value: (i, j) => score[i][j], text: (_, __, x) => (Number.isFinite(x) ? vn(x) : '−∞'), shade: (x) => (Number.isFinite(x) ? 0.3 * Math.max(0, x) / 4 : 0),
      trace: (i, j) => {
        const blocked = state.causal && j > i;
        const sum = `<span class="eq">${q[i].map((x, d) => `${num('q', x)} × ${num('k', k[j][d])}`).join(' + ')} = <mark>${vn(dot(q[i], k[j]))}</mark></span>`;
        return {
          uses: blocked ? [] : [['q', [[i, 0], [i, 1]]], ['k', [[0, j], [1, j]]]],
          calc: blocked
            ? { beginner: `Chữ ${word('k', answering[j])} đứng sau chữ ${word('q', asking[i])}. Lúc viết tới “${asking[i]}” thì chữ kia chưa có, nên ô này bị che.`, engineer: `j > i nên cộng mặt nạ −∞ trước softmax. e<sup>−∞</sup> = 0, trọng số đúng bằng 0 chứ không chỉ gần 0.`, expert: `Che trước softmax để phần còn lại tự chuẩn hoá về 1. Che sau softmax thì tổng hàng nhỏ hơn 1 và gradient vẫn rò từ tương lai qua mẫu số.` }
            : { beginner: `Chữ ${word('q', asking[i])} hỏi, chữ ${word('k', answering[j])} đáp. Nhân từng dòng của hai thẻ rồi cộng lại: ${sum} điểm.`, engineer: `q<sub>${asking[i]}</sub> · k<sub>${answering[j]}</sub> = ${sum}`, expert: `${sum}. Tích vô hướng thưởng cả độ dài lẫn hướng: nhân đôi k là nhân đôi điểm, dù nghĩa không đổi.` },
        };
      },
    },
    {
      id: 'w', tone: 'w', title: { beginner: 'Phần trăm chú ý', engineer: 'Trọng số W', expert: 'Trọng số W' }, note: { beginner: 'mỗi hàng cộng lại đủ 100%', engineer: 'softmax theo hàng, tổng = 1', expert: 'luôn dương, luôn tổng 1' },
      rows: () => asking.length, cols: () => answering.length, where: (i, j) => `${asking[i]} → ${answering[j]}`, value: (i, j) => weight[i][j], text: (_, __, x) => pct(x), shade: (x) => x,
      trace: (i, j) => {
        const s = score[i], t = state.scale ? root2 : 1, e = s.map((x) => (Number.isFinite(x) ? Math.exp(x / t) : 0)), sum = e.reduce((a, b) => a + b, 0);
        const scaled = state.scale ? `${vn(s[j])} ÷ √2 = ${vn(s[j] / t)}` : `${vn(s[j])} (không chia √2)`;
        return {
          uses: [['s', s.flatMap((x, c) => (Number.isFinite(x) ? [[i, c] as const] : []))]],
          calc: Number.isFinite(s[j])
            ? { beginner: `<p>Đổi điểm thành số luôn dương: điểm ${vn(s[j])} biến thành <b>${vn(e[j], 1)}</b>. Cả hàng cộng lại được ${vn(sum, 1)}.</p><p class="eq">${vn(e[j], 1)} ÷ ${vn(sum, 1)} = <mark>${pct(weight[i][j])}</mark></p>`, engineer: `<p>${scaled}, rồi e<sup>${vn(s[j] / t)}</sup> = ${vn(e[j])}</p><p class="eq">${vn(e[j])} ÷ (${e.map((x) => vn(x)).join(' + ')}) = <mark>${vn(weight[i][j], 3)}</mark></p>`, expert: `<p class="eq">exp(${vn(s[j] / t)}) ÷ ${vn(sum)} = <mark>${vn(weight[i][j], 3)}</mark></p><p>Không ô nào về đúng 0: hàng này buộc phải chia hết 100%, kể cả khi mọi điểm đều thấp.</p>` }
            : { beginner: 'Ô bị che nên được 0%. Phần trăm của nó chia lại cho các ô còn thấy được.', engineer: 'e<sup>−∞</sup> = 0 nên trọng số bằng 0.', expert: 'Khối lượng xác suất dồn hết cho phần quá khứ. Hàng đầu tiên chỉ còn một ô nên luôn là 100%.' },
        };
      },
    },
    {
      id: 'v', tone: 'v', title: setup.names?.v ?? { beginner: 'Thẻ ý', engineer: 'Value', expert: 'Value' }, note: { beginner: 'mình mang theo gì?', engineer: `V: ${answering.length} × 2`, expert: `V: ${answering.length} × 2` },
      rows: () => (asking === answering ? answering.length : answering), cols: () => setup.carry, where: (i, d) => `${answering[i]}, ${setup.carry[d]}`, value: (i, j) => v[i][j], edit: (i, j, x) => { v[i][j] = x; compute(); }, trace: (i, j) => V(answering[i], j, v[i][j]),
    },
    {
      id: 'o', tone: 'out', title: { beginner: 'Thẻ mới', engineer: 'Đầu ra W·V', expert: 'Đầu ra W·V' }, note: { beginner: 'sau khi đã nghe các chữ khác', engineer: `${asking.length} × 2`, expert: 'trung bình có trọng số' },
      rows: () => (asking === answering ? asking.length : asking), cols: () => setup.carry, where: (i, d) => `${asking[i]}, ${setup.carry[d]}`, value: (i, j) => out[i][j],
      trace: (i, c) => ({
        uses: [['w', answering.map((_, j) => [i, j] as const)], ['v', answering.map((_, j) => [j, c] as const)]],
        calc: {
          beginner: `<p>Chữ ${word('out', asking[i])} lấy ý của từng chữ theo phần trăm:</p><p class="eq">${answering.flatMap((name, j) => (weight[i][j] >= 0.005 ? [`${num('w', weight[i][j] * 100, 0)}% của ${num('v', v[j][c])} <small>(${name})</small>`] : [])).join(' + ')} = <mark>${vn(out[i][c])}</mark></p>`,
          engineer: `<p class="eq">${answering.map((_, j) => `${num('w', weight[i][j])} × ${num('v', v[j][c])}`).join(' + ')} = <mark>${vn(out[i][c], 3)}</mark></p>`,
          expert: `<p class="eq">Σ<sub>j</sub> w<sub>ij</sub>·v<sub>j</sub> = <mark>${vn(out[i][c], 3)}</mark></p><p>Tổ hợp lồi: kết quả không bao giờ vượt ra ngoài khoảng [${vn(Math.min(...v.map((r) => r[c])))}; ${vn(Math.max(...v.map((r) => r[c])))}] của các value. Attention chỉ trộn, không tạo giá trị mới.</p>`,
        },
      }),
    },
  ];
  const tail = setup.tail?.((i, j) => weight[i][j]);
  const columns: Column[] = [['q'], ['k', 's'], [{ op: 'softmax' }], ['w']];
  if (!setup.weightsOnly) columns.push([{ op: '×' }], ['v'], [{ op: '=' }], ['o']);
  if (tail) columns.push([tail.id]);
  const all: Block[] = setup.weightsOnly ? blocks.filter((block) => block.id !== 'v' && block.id !== 'o') : [...blocks];
  ex.graph(tail ? [...all, tail] : all, columns, 'end');
  let mask: { set(on: boolean): void } | undefined;
  if (setup.causalToggle) mask = ex.toggle({ beginner: 'Che các chữ phía sau', engineer: 'Mặt nạ nhân quả', expert: 'Mặt nạ nhân quả' }, state.causal, (on) => { state.causal = on; compute(); });
  ex.toggle({ beginner: 'Bớt gắt bằng cách chia điểm cho √2', engineer: 'Chia cho √d (d = 2)', expert: 'Chia cho √d (d = 2)' }, state.scale, (on) => { state.scale = on; compute(); });
  ex.setSteps(typeof setup.steps === 'function' ? setup.steps({ causal: (on) => { state.causal = on; mask?.set(on); compute(); ex.refresh(); } }) : setup.steps);
}

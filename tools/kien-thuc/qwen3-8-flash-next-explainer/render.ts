import { explorer, h, num, pct, say, vn, type Block, type Cell, type MatrixBlock, type Text } from '../../_shared/o-ly/kit';
import { bars, type Bar } from '../../_shared/o-ly/parts';
import { CONFIG, DIALS, KEYS, LANES, POUR, SAMPLE_TOKENS, address, coreReads, expertParams, lanes, lens, memory, mixerOf, route } from './model';

type View = 'nha' | 'dai' | 'kinh' | 'doi' | 'lan' | 'so' | 'phu';
const CONTEXTS = [8192, 32768, 131072, 262144, 1048576], GB = (bytes: number) => bytes / 2 ** 30;
const size = (v: number) => (v < 1 ? `${vn(v * 1024, 0)} MB` : `${vn(v, 1)} GB`);
const tint = (tone: string, text: string) => `<i class="t-${tone} qw-chu">${text}</i>`;
const DRAFT = { said: ['má', 'tôi', 'đi', 'chợ'], next: ['mua', 'rau', 'về', 'nhà'], truth: ['mua', 'rau', 'về', 'nấu'] };

explorer('qwen3-8-flash-next-explainer', (ex) => {
  let view: View = 'nha', floor = 4, long = 3, token: string = 'chợ', at = 6, query = [1, -2];
  const R = LANES.map((r) => [...r]), G = DIALS.map((r) => [...r]);
  const on = (...v: View[]) => () => !v.includes(view), floorAt = (r: number, c: number) => c * 4 + r + 1;
  const table = (id: string, tone: MatrixBlock['tone'], v: View, title: Text, note: Text, rows: () => string[] | number, cols: () => string[] | number, value: MatrixBlock['value'], extra: Partial<MatrixBlock> = {}): MatrixBlock => ({ id, tone, title, note, rows, cols, value, hidden: on(v), from: [], ...extra });
  const chart = (id: string, v: View, title: Text, note: Text, items: () => Bar[], wide = false): Block => ({ ...bars(id, title, items, note), hidden: on(v), from: [], wide });

  // ---------- Bên trong một tầng ----------
  const inside = h('ol', { class: 'qw-tang ex-plug' });
  const drawInside = () => {
    const lens4 = mixerOf(floor) === 'QSA', part = (tone: string, name: Text, what: Text) => h('li', { class: `tone-${tone}` }, h('b', { html: say(name) }), h('span', { html: say(what) }));
    inside.replaceChildren(
      ...(floor === 2 ? [part('out', { beginner: 'tra cụm chữ', engineer: 'N-gram, 51 tỉ tham số' }, { beginner: 'chỉ tầng 2 mới có', engineer: 'cộng vào luồng dư ở tầng 2' })] : []),
      part('w', { beginner: 'đọc từ bốn làn', engineer: 'GR Read' }, { beginner: 'gộp thành một mâm', engineer: '4 × 2.560 thành 2.560' }),
      lens4 ? part('k', { beginner: 'kính lúp', engineer: 'QSA' }, { beginner: 'lật lại đúng 2.048 chữ cần xem', engineer: 'chọn 512 nhóm 4 token' }) : part('q', { beginner: 'sổ tay', engineer: 'GDN' }, { beginner: 'ghi tóm tắt vào cuốn sổ 1,5 MB', engineer: 'trạng thái cố định 1,5 MB' }),
      part('w', { beginner: 'ghi lại bốn làn', engineer: 'GR Write' }, { beginner: 'mỗi làn một liều', engineer: 'một hệ số cho mỗi nhánh' }),
      part('v', { beginner: '11 chuyên gia', engineer: 'MoE' }, { beginner: 'chọn 10 trong 512, cộng 1 người luôn trực', engineer: '10 trên 512, cộng 1 dùng chung; cũng đọc và ghi qua bốn nhánh' }));
  };
  const picked = () => route(token, at), chosen = () => new Map(picked().map((e) => [e.expert, e.weight]));
  const glass = () => lens(KEYS, query), flow = () => lanes(R, G, POUR), words = (n: number) => Array.from({ length: n }, (_, i) => String(i + 1));

  // ---------- Cụm chữ và viết nháp ----------
  const aside = h('div', { class: 'qw-phu ex-plug' });
  const drawAside = () => {
    const two = DRAFT.said.slice(-2), three = DRAFT.said.slice(-3), ok = DRAFT.next.findIndex((w, i) => w !== DRAFT.truth[i]);
    aside.replaceChildren(
      h('p', {}, h('b', {}, say({ beginner: 'Đã nói', engineer: 'Đã sinh' })), ...DRAFT.said.map((w) => h('span', {}, w))),
      ...[two, three].map((group) => h('p', {}, h('b', {}, group.length === 2 ? 'Cụm hai chữ' : 'Cụm ba chữ'), h('span', { class: 'tone-out' }, group.join(' ')), h('i', {}, 'tra ở hàng'), h('span', { class: 'tone-out' }, vn(address(group), 0)), h('i', {}, say({ beginner: 'trong bảng 20 triệu hàng', engineer: 'bảng 20 triệu hàng, nằm ở bộ nhớ máy chủ' })))),
      h('p', {}, h('b', {}, say({ beginner: 'Viết nháp trước', engineer: 'MTP đề xuất' })), ...DRAFT.next.map((w, i) => h('span', { class: i < ok ? 'tone-v' : 'tone-k bad' }, w)), h('i', {}, say({ beginner: `đúng ${ok} chữ, gạch từ chữ sai`, engineer: `chấp nhận ${ok}, bỏ từ chỗ sai` }))),
      h('p', {}, h('b', {}, say({ beginner: 'Viết ra thật', engineer: 'Mô hình chính' })), ...DRAFT.truth.slice(0, ok + 1).map((w) => h('span', { class: 'tone-v' }, w)), h('i', {}, say({ beginner: `một lượt được ${ok + 1} chữ`, engineer: `một lượt kiểm tra ra ${ok + 1} token` }))));
  };

  ex.graph([
    table('toa', 'q', 'nha', { beginner: 'Toà nhà 48 tầng', engineer: '48 lớp, 12 nhóm' }, { beginner: `${tint('q', 'xanh là sổ tay')}, ${tint('k', 'đỏ cam là kính lúp')}; bấm một tầng`, engineer: `${tint('q', 'GDN')} và ${tint('k', 'QSA')}, tỉ lệ 3 : 1` }, () => 4, () => 12, (r, c) => floorAt(r, c), { text: (_, __, v) => String(v), toneOf: (r) => (r === 3 ? 'k' : 'q'), shade: () => 0.75, where: (r, c) => `tầng ${floorAt(r, c)}`,
      trace: (r, c) => { const n = floorAt(r, c), qsa = mixerOf(n) === 'QSA'; if (floor !== n) { floor = n; drawInside(); } return { calc: { beginner: `Tầng <mark>${n}</mark> dùng <b>${qsa ? 'kính lúp' : 'sổ tay'}</b>, rồi gọi 11 chuyên gia.${n === 2 ? ' Riêng tầng này còn tra thêm bảng cụm chữ.' : ''}`, engineer: `Lớp ${n}: ${qsa ? 'QSA, vì chia hết cho 4' : 'GDN'}, rồi MoE.${n === 2 ? ' Bảng n-gram được cộng vào ở đây.' : ''}` } }; } }),
    { id: 'tang', el: inside, hidden: on('nha'), from: [], get title(): Text { return `Bên trong tầng ${floor}`; }, note: { beginner: 'chữ đi từ trên xuống', engineer: 'thứ tự xử lý' }, render: drawInside },
    chart('nho', 'dai', { beginner: 'Phải nhớ bao nhiêu?', engineer: 'Bộ nhớ cho một chuỗi' }, { beginner: 'cho một cuộc trò chuyện', engineer: 'KV cache của QSA và trạng thái GDN, bf16' }, () => { const m = memory(CONTEXTS[long]); return [{ label: say({ beginner: '48 tầng kính lúp', engineer: '48 lớp attention' }), p: GB(m.allAttention) / 96, text: size(GB(m.allAttention)), tone: 'k' }, { label: say({ beginner: '36 sổ tay, 12 kính lúp', engineer: '36 GDN, 12 QSA' }), p: GB(m.hybrid) / 96, text: size(GB(m.hybrid)), tone: 'v', hit: true }]; }, true),
    chart('doc', 'dai', { beginner: 'Mỗi chữ mới phải nhìn lại mấy chữ?', engineer: 'Số token mỗi truy vấn đọc' }, { beginner: 'ở một tầng kính lúp', engineer: 'attention đầy đủ so với QSA' }, () => [{ label: say({ beginner: 'nhìn lại hết', engineer: 'đầy đủ' }), p: CONTEXTS[long] / CONTEXTS[4], text: vn(CONTEXTS[long], 0), tone: 'k' }, { label: say({ beginner: 'chỉ chỗ cần', engineer: 'QSA' }), p: coreReads(CONTEXTS[long]) / CONTEXTS[4], text: vn(coreReads(CONTEXTS[long]), 0), tone: 'v', hit: true }], true),
    table('khoa', 'q', 'kinh', { beginner: 'Nhãn của 10 chữ', engineer: 'Khoá của bộ chỉ mục' }, { beginner: 'mỗi nhãn hai số; bấm hai lần để sửa', engineer: 'bấm hai lần để sửa' }, () => words(10), () => 2, (r, c) => KEYS[r][c], { small: true, edit: (r, c, v) => { KEYS[r][c] = v; } }),
    table('nhom', 'w', 'kinh', { beginner: 'Gom bốn chữ một', engineer: 'Khoá của nhóm' }, { beginner: 'lấy trung bình', engineer: 'trung bình 4 token' }, () => ['chữ 1–4', 'chữ 5–8'], () => 2, (r, c) => glass().blocks[r][c], { from: ['khoa'], trace: (r, c) => ({ uses: [['khoa', [0, 1, 2, 3].map((k) => [r * 4 + k, c] as const)]], calc: `<span class="eq">(${[0, 1, 2, 3].map((k) => num('q', KEYS[r * 4 + k][c])).join(' + ')}) ÷ 4 = <mark>${vn(glass().blocks[r][c])}</mark></span>` }) }),
    table('hoi', 'k', 'kinh', { beginner: 'Câu hỏi', engineer: 'Truy vấn' }, { beginner: 'của chữ mới nhất', engineer: 'của token cuối' }, () => [''], () => 2, (_, c) => query[c], { edit: (_, c, v) => { query[c] = v; } }),
    table('cham', 'out', 'kinh', { beginner: 'Điểm từng nhóm', engineer: 'Điểm sau ReLU' }, { beginner: 'dưới 0 thì tính là 0', engineer: 'q·k, bỏ phần âm' }, () => ['chữ 1–4', 'chữ 5–8'], () => 1, (r) => glass().scores[r], { from: ['nhom', 'hoi'], trace: (r) => { const k = glass().blocks[r], raw = k[0] * query[0] + k[1] * query[1]; return { uses: [['nhom', [[r, 0], [r, 1]]], ['hoi', [[0, 0], [0, 1]]]], calc: `<span class="eq">${num('w', k[0])} × ${num('k', query[0])} + ${num('w', k[1])} × ${query[1] < 0 ? `(${num('k', query[1])})` : num('k', query[1])} = ${vn(raw)}</span>${raw < 0 ? ', âm nên tính là <mark>0</mark>' : `, điểm <mark>${vn(raw)}</mark>`}.` }; } }),
    table('mo', 'v', 'kinh', { beginner: 'Mở ra xem kỹ', engineer: 'Token được đọc' }, { beginner: 'nhóm cao điểm, và hai chữ cuối', engineer: 'nhóm được chọn và phần đuôi' }, () => words(10), () => 1, (r) => +glass().kept[r], { small: true, from: ['cham'], text: (_, __, v) => (v ? 'xem' : 'bỏ'), shade: (v) => v * 0.8, trace: (r) => ({ calc: { beginner: r > 7 ? 'Chữ này chưa đủ bốn chữ để thành một nhóm, nên luôn được giữ.' : glass().kept[r] ? 'Nhóm này thắng, nên cả bốn chữ được mở ra.' : 'Nhóm này thua, nên lần này không xem tới. Chữ vẫn nằm trong bộ nhớ, câu hỏi khác có thể mở.' } }) }),
    table('doi', 'v', 'doi', { beginner: '512 chuyên gia', engineer: '512 expert' }, { beginner: 'ô đậm là người được gọi', engineer: 'ô đậm: mười điểm cao nhất' }, () => 16, () => 32, (r, c) => chosen().get(r * 32 + c) ?? 0.02, { pixel: true, text: () => '', shade: (v) => (v > 0.02 ? 1 : 0.07), where: (r, c) => `chuyên gia số ${r * 32 + c + 1}`, trace: (r, c) => { const w = chosen().get(r * 32 + c); return { calc: { beginner: w ? `Chuyên gia số ${r * 32 + c + 1} được gọi, góp <mark>${pct(w)}</mark> ý kiến.` : 'Người này đang ngủ. Không tốn phép tính nào.' } }; } }),
    chart('gop', 'doi', { beginner: 'Mười người được gọi góp bao nhiêu?', engineer: 'Trọng số sau softmax' }, { beginner: 'người thứ 11 luôn trực, cộng thêm vào', engineer: 'expert dùng chung cộng riêng' }, () => picked().map((e) => ({ label: `số ${e.expert + 1}`, p: e.weight / 0.35, text: pct(e.weight), tone: 'v' as const }))),
    table('lan', 'w', 'lan', { beginner: 'Bốn làn', engineer: 'Bốn nhánh R' }, { beginner: 'mỗi làn hai số; bấm hai lần để sửa', engineer: 'đã chuẩn hoá' }, () => ['làn 1', 'làn 2', 'làn 3', 'làn 4'], () => 2, (r, c) => R[r][c], { edit: (r, c, v) => { R[r][c] = v; } }),
    table('num', 'k', 'lan', { beginner: 'Núm vặn khi đọc', engineer: 'Cổng đọc G' }, { beginner: '0 là tắt, 1 là lấy hết', engineer: 'từng phần tử, trong (0; 1)' }, () => ['làn 1', 'làn 2', 'làn 3', 'làn 4'], () => 2, (r, c) => G[r][c], { edit: (r, c, v) => { G[r][c] = Math.min(1, Math.max(0, v)); }, shade: (v) => v }),
    table('mam', 'out', 'lan', { beginner: 'Một mâm', engineer: 'x' }, { beginner: 'trung bình bốn làn', engineer: '¼ Σ G ⊙ R' }, () => [''], () => 2, (_, c) => flow().x[c], { from: ['lan', 'num'], trace: (_, c) => ({ uses: [['lan', R.map((__, i) => [i, c] as const)], ['num', G.map((__, i) => [i, c] as const)]], calc: `<span class="eq">(${R.map((r, i) => `${num('w', r[c])} × ${num('k', G[i][c])}`).join(' + ')}) ÷ 4 = <mark>${vn(flow().x[c])}</mark></span>` }) }),
    table('xuong', 'plain', 'lan', { beginner: 'Xưởng làm xong', engineer: 'y = F(x)' }, { beginner: 'xưởng ở đây chỉ đổi chỗ hai số', engineer: 'F ở đây là hoán vị' }, () => [''], () => 2, (_, c) => flow().y[c], { from: ['mam'] }),
    table('moi', 'w', 'lan', { beginner: 'Bốn làn mới', engineer: 'R + s·y' }, { beginner: `liều ghi: ${POUR.map((s) => vn(s)).join('; ')}`, engineer: `s = ${POUR.map((s) => vn(s)).join('; ')}` }, () => ['làn 1', 'làn 2', 'làn 3', 'làn 4'], () => 2, (r, c) => flow().next[r][c], { from: ['xuong'], trace: (r, c) => ({ uses: [['lan', [[r, c]]], ['xuong', [[0, c]]]] as [string, Cell[]][], calc: `<span class="eq">${num('w', R[r][c])} + ${vn(POUR[r])} × ${vn(flow().y[c])} = <mark>${vn(flow().next[r][c])}</mark></span>` }) }),
    chart('luu', 'so', { beginner: 'Cất trong kho, và lấy ra dùng (tỉ con số)', engineer: 'Tham số phải lưu và tham số mỗi token dùng (tỉ)' }, { beginner: 'cùng một cây thước cho cả hai', engineer: 'cùng thang đo; tổng lưu khoảng 180, tổng dùng khoảng 6' }, () => {
      const r = 48 * 512 * expertParams / 1e9, a = 48 * 11 * expertParams / 1e9, row = (label: Text, v: number, tone: Bar['tone'], hit = false): Bar => ({ label: say(label), p: v / 125, text: vn(v, 1), tone, hit });
      return [row({ beginner: 'kho: chuyên gia', engineer: 'lưu: expert' }, r, 'v'), row({ beginner: 'kho: bảng cụm chữ', engineer: 'lưu: n-gram' }, 51, 'out'), row({ beginner: 'kho: phần còn lại của toà nhà', engineer: 'lưu: phần còn lại của 125 tỉ' }, 125 - r, 'q'), row({ beginner: 'kho: người viết nháp', engineer: 'lưu: MTP' }, 4, 'w'), row({ beginner: 'mỗi chữ dùng: 11 chuyên gia mỗi tầng', engineer: 'dùng: 11 expert mỗi lớp' }, a, 'v', true), row({ beginner: 'mỗi chữ dùng: sổ tay, kính lúp, phần khác', engineer: 'dùng: GDN, QSA, phần khác' }, 6 - a, 'q', true)];
    }, true),
    { id: 'phu', el: aside, wide: true, hidden: on('phu'), title: { beginner: 'Tra cụm chữ, và viết nháp trước', engineer: 'N-gram và MTP' }, note: { beginner: 'câu ví dụ', engineer: 'địa chỉ băm bằng FNV-1a trong trình duyệt' }, render: drawAside },
  ], [['nho', 'doc', 'luu', 'phu'], ['toa', 'khoa', 'doi', 'lan'], ['nhom', 'hoi', 'num'], ['cham', 'mam', 'xuong'], ['tang', 'mo', 'gop', 'moi']]);

  const far = ex.slider({ beginner: 'Cuộc trò chuyện dài', engineer: 'Độ dài ngữ cảnh' }, { min: 0, max: 4, step: 1, value: long, format: (v) => `${vn(CONTEXTS[v], 0)} chữ` }, (v) => { long = v; });
  const who = ex.choice<string>({ beginner: 'Chữ đang đọc', engineer: 'Token' }, SAMPLE_TOKENS.map((t) => [t, t] as [string, string]), token, (v) => { token = v; ex.clear(); });
  const lift = ex.slider({ beginner: 'Ở tầng', engineer: 'Lớp' }, { min: 1, max: 48, step: 1, value: at, format: (v) => String(v) }, (v) => { at = v; ex.clear(); });
  const tools = [...ex.controls.children] as HTMLElement[], shown: Partial<Record<View, number[]>> = { dai: [0], doi: [1, 2] };
  ex.onRefresh(() => {
    tools.forEach((el, i) => { el.hidden = !(shown[view] ?? []).includes(i); });
    const m = memory(CONTEXTS[long]);
    const says: Record<View, Text> = {
      nha: 'Bấm vào một tầng.',
      dai: { beginner: `Cuốn sổ tay không bao giờ dày thêm. Chỉ 12 tầng kính lúp phải giữ lại từng chữ, nên tốn <mark>${size(GB(m.hybrid))}</mark> thay vì ${size(GB(m.allAttention))}.`, engineer: `QSA: 2 KB mỗi token mỗi lớp. GDN: 48 × 128 × 128 × 2 byte = 1,5 MB mỗi lớp. Tổng <mark>${size(GB(m.hybrid))}</mark>, bằng ${pct(m.hybrid / m.allAttention)} so với 48 lớp attention.` },
      kinh: { beginner: `Thay vì xem cả 10 chữ, chỉ xem <mark>${glass().kept.filter(Boolean).length}</mark> chữ. Với một triệu chữ, vẫn chỉ xem khoảng 2.048.`, engineer: `Đọc ${glass().kept.filter(Boolean).length}/10. Ngân sách thật: 512 nhóm × 4 = 2.048 token, cộng tối đa 3 token đuôi.` },
      doi: { beginner: 'Đổi chữ khác, hoặc lên tầng khác, thì đội được gọi cũng khác. Ở đây điểm chia việc là số giả, để thấy cách chọn.', engineer: 'Điểm định tuyến có hạt giống cố định, không phải của mô hình thật.' },
      lan: { beginner: 'Làn 1 được ghi đậm nhất nên đổi nhiều nhất. Làn 4 gần như giữ nguyên điều cũ.', engineer: 'Đọc: cổng theo từng phần tử. Ghi: một hệ số cho cả nhánh.' },
      so: { beginner: 'Kho chứa 180 tỉ con số, mà mỗi chữ chỉ dùng chừng <mark>6 tỉ</mark>. Vẫn phải có chỗ chứa đủ cả kho: khoảng 360 GB.', engineer: `Một expert: 3 × 2.560 × 640 = ${vn(expertParams / 1e6)} triệu. Lưu cả 180 tỉ ở 2 byte là khoảng <mark>360 GB</mark>.` },
      phu: { beginner: 'Bảng cụm chữ to lắm, nhưng biết trước phải tra hàng nào, nên để ngoài sảnh cũng kịp.', engineer: 'Địa chỉ chỉ phụ thuộc mã token, nên nạp trước được trong lúc lớp 1 đang chạy.' },
    };
    ex.idle(says[view]);
  });
  const show = (next: View) => () => { view = next; long = 3; token = 'chợ'; at = 6; query = [1, -2]; far.set(long); who.set(token); lift.set(at); ex.clear(); ex.refresh(); };
  ex.setSteps([
    { title: { beginner: 'Toà nhà 48 tầng', engineer: 'Lịch 48 lớp', expert: 'Lịch 48 lớp' }, enter: show('nha'), select: ['toa', 3, 0],
      text: { beginner: 'Mỗi chữ đi qua 48 tầng. Cứ ba tầng sổ tay lại tới một tầng kính lúp. Bấm vào tầng 1, 2, 4 để so.', engineer: 'Lớp nào cũng gồm một khối trộn vị trí (GDN hoặc QSA) rồi một khối MoE, đều đọc và ghi qua bốn nhánh dư.', expert: 'Hai kiểu nhớ bù nhau: một kiểu nén lại và quên, một kiểu giữ nguyên và chọn đọc.' } },
    { title: { beginner: 'Đọc một triệu chữ mà không tràn bộ nhớ', engineer: 'Bộ nhớ và phép đọc theo độ dài', expert: 'Bộ nhớ vẫn tuyến tính, chỉ nhỏ đi bốn lần' }, enter: show('dai'),
      text: { beginner: 'Kéo cho cuộc trò chuyện dài ra. Sổ tay thì cỡ nào vẫn cỡ ấy. Kính lúp thì phải giữ mọi chữ, để lỡ cần thì lật lại.', engineer: 'QSA giảm phép tính chứ không giảm KV cache. Phần giảm bộ nhớ tới từ 36 lớp GDN.', expert: 'Đây chưa phải bộ nhớ hằng số. Ở một triệu token, 12 lớp QSA vẫn cần khoảng 24 GB cho một người dùng.' } },
    { title: { beginner: 'Kính lúp soi chỗ nào?', engineer: 'QSA: chọn nhóm rồi mới đọc', expert: 'Hai tầng chọn lọc' }, enter: show('kinh'), select: ['cham', 0, 0],
      text: { beginner: 'Đọc lướt trước: gom bốn chữ thành một nhóm, chấm điểm từng nhóm. Rồi chỉ mở nhóm cao điểm ra xem kỹ. Bấm từng ô để xem phép tính.', engineer: 'Bộ chỉ mục 4 đầu truy vấn, 1 đầu khoá chung, 128 chiều. Phần đọc kỹ có 24 đầu truy vấn, 2 đầu KV, 256 chiều.', expert: 'Bộ chỉ mục vẫn quét mọi nhóm, nên pha đọc đề vẫn là bậc hai, chỉ với hằng số nhỏ hơn nhiều.' } },
    { title: { beginner: 'Gọi đúng 11 chuyên gia', engineer: 'MoE: 10 trên 512, cộng 1 dùng chung', expert: 'Thưa ở phép tính, không thưa ở bộ nhớ' }, enter: show('doi'),
      text: { beginner: 'Tầng nào cũng có 512 chuyên gia. Mỗi chữ chỉ gọi 10 người hợp nhất, cộng 1 người luôn trực. Đổi chữ khác xem ai được gọi.', engineer: 'Mỗi expert là mạng 2.560 → 640 → 2.560 có cổng SiLU.', expert: 'Nút thắt khi phục vụ là đọc trọng số và chuyển dữ liệu giữa các GPU, không phải số phép nhân.' } },
    { title: { beginner: 'Bốn làn băng chuyền', engineer: 'Gated Residual', expert: 'Luồng dư rộng gấp bốn' }, enter: show('lan'), select: ['mam', 0, 0],
      text: { beginner: 'Giữa các tầng có bốn làn băng chuyền. Vào xưởng thì lấy mỗi làn một ít. Ra khỏi xưởng thì đổ vào mỗi làn một liều khác nhau.', engineer: 'Cổng đọc tính từ chính dữ liệu, qua một nút hẹp hạng 320.', expert: 'Mạng thường nhồi mọi thứ vào một luồng 2.560 chiều. Bốn nhánh cho phép giữ điều cũ mà vẫn ghi điều mới.' } },
    { title: { beginner: 'Kho 180 tỉ, mỗi chữ dùng 6 tỉ', engineer: 'Tham số lưu và tham số kích hoạt', expert: '“6B kích hoạt” dễ gây hiểu lầm' }, enter: show('so'),
      text: { beginner: 'Hai dòng vàng là phần mỗi chữ dùng tới. Kho thì đầy ắp, mà mỗi chữ chỉ lấy ra một nhúm.', engineer: '512 × 48 expert chiếm 120,8 trên 125 tỉ của phần chính.', expert: 'Con số 6 tỉ nói về phép tính. Bộ nhớ, băng thông và độ trễ lại đi theo con số 180 tỉ.' } },
    { title: { beginner: 'Tủ tra ngoài sảnh và người viết nháp', engineer: 'Bảng n-gram 51 tỉ và MTP', expert: 'Đổi bộ nhớ rẻ lấy phép tính' }, enter: show('phu'),
      text: { beginner: 'Cụm chữ hay gặp thì tra sẵn trong tủ. Còn người viết nháp thì đoán trước vài chữ, cả toà nhà chỉ việc soát lại một lượt.', engineer: 'Bigram và trigram được băm thành địa chỉ, cộng vào lớp 2. MTP là một lớp, khoảng 4 tỉ tham số.', expert: 'Bảng n-gram là một kiểu nhớ thuộc lòng rẻ tiền, để phần còn lại khỏi phải nhớ hộ.' } },
  ]);
});

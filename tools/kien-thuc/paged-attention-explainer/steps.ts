import { explorer, h, pct, vn, type CustomBlock } from '../../_shared/o-ly/kit';
import { bars } from '../../_shared/o-ly/parts';

export const CELLS = 48, SIZE = 4, MOST = 12;
/** Sáu khách: số chữ trong câu hỏi, số chữ của câu trả lời. */
export const GUESTS = [['A', 10, 10], ['B', 4, 28], ['C', 12, 4], ['D', 6, 18], ['E', 8, 8], ['F', 14, 22]] as const;
export type Policy = 'reserve' | 'paged';
interface Slot { who: number; page: number; used: number }

/** Chạy từng nhịp: mỗi khách đang ngồi viết thêm một chữ. Giữ trước: mỗi khách chiếm 12 ô liền nhau. Chia trang: cần ô nào lấy ô ấy. */
export function closet(policy: Policy, until: number) {
  const cells: (Slot | null)[] = Array(CELLS).fill(null), done = GUESTS.map(() => 0), state = GUESTS.map(() => 'wait' as 'wait' | 'run' | 'left'), table: number[][] = GUESTS.map(() => []);
  const words = (g: number) => GUESTS[g][1] + done[g];
  const take = (g: number, need: number) => {
    if (policy === 'reserve') {
      if (table[g].length) return true;
      for (let at = 0; at + MOST <= CELLS; at++) if (cells.slice(at, at + MOST).every((c) => !c)) { table[g] = Array.from({ length: MOST }, (_, i) => at + i); table[g].forEach((c, page) => { cells[c] = { who: g, page, used: 0 }; }); return true; }
      return false;
    }
    while (table[g].length < need) { const spot = cells.indexOf(null); if (spot < 0) return false; cells[spot] = { who: g, page: table[g].length, used: 0 }; table[g].push(spot); }
    return true;
  };
  for (let t = 0; t <= until; t++) {
    if (t) GUESTS.forEach(([, , answer], g) => { if (state[g] === 'run' && done[g] < answer) done[g]++; });
    GUESTS.forEach(([, , answer], g) => { if (state[g] === 'run' && done[g] >= answer) { state[g] = 'left'; table[g].forEach((c) => { cells[c] = null; }); table[g] = []; } });
    GUESTS.forEach((_, g) => { if (state[g] === 'wait' && take(g, Math.ceil(words(g) / SIZE))) state[g] = 'run'; });
    GUESTS.forEach((_, g) => { if (state[g] === 'run') { take(g, Math.ceil(words(g) / SIZE)); table[g].forEach((c, page) => { cells[c]!.used = Math.max(0, Math.min(SIZE, words(g) - page * SIZE)); }); } });
  }
  return { cells, state, table, words: GUESTS.map((_, g) => (state[g] === 'run' ? words(g) : 0)) };
}
/** Nhịp mà khách cuối cùng về. */
export const lastStep = (policy: Policy) => { let t = 0; while (closet(policy, t).state.some((x) => x !== 'left')) t++; return t; };

/** Bốn câu trả lời cho cùng một câu hỏi 10 chữ, mỗi câu viết thêm 8 chữ. Trang đầy của câu hỏi dùng chung được. */
export const samples = (share: boolean) => { let next = 0; const common = [next++, next++]; return Array.from({ length: 4 }, (_, s) => Array.from({ length: 5 }, (_, page) => (page < 2 ? (share ? common[page] : s === 0 ? common[page] : next++) : next++))); };

explorer('paged-steps', (ex) => {
  let policy: Policy = 'reserve', t = 0, look = 0, view: 'closet' | 'share' = 'closet', share = false;
  const now = () => closet(policy, t);
  const tone = ['q', 'k', 'v', 'w', 'out', 'ink'];
  const grid = h('div', { class: 'ex-plug pg-closet' });
  const closetBlock: CustomBlock = {
    id: 'closet', el: grid, hidden: () => view !== 'closet', title: { beginner: 'Tủ trí nhớ, 48 ô', engineer: 'Bộ nhớ cho KV cache' }, note: { beginner: 'mỗi ô chứa 4 chữ. Ô sọc: giữ chỗ mà bỏ trống', engineer: 'mỗi khối 4 token. Sọc: đã cấp phát, chưa dùng' },
    render: () => { const { cells } = now(); grid.replaceChildren(...cells.map((c, i) => h('button', { type: 'button', class: c ? `pg-${tone[c.who]}${c.who === look ? ' is-look' : ''}` : 'free', style: c ? `--u:${c.used / SIZE}` : '', 'aria-label': c ? `Ô ${i}, khách ${GUESTS[c.who][0]}, trang ${c.page}, ${c.used} chữ` : `Ô ${i}, trống`, onclick: () => { if (c) { look = c.who; ex.refresh(); } } }, h('i', {}, String(i)), c ? h('b', {}, GUESTS[c.who][0]) : null))); },
  };
  const door = h('div', { class: 'ex-plug pg-door' });
  const doorBlock: CustomBlock = {
    id: 'door', el: door, hidden: () => view !== 'closet', from: [], title: { beginner: 'Sáu khách', engineer: 'Sáu yêu cầu' }, note: { beginner: 'bấm để xem ô của ai' },
    render: () => { const { state, words } = now(); door.replaceChildren(...GUESTS.map(([name, ask, answer], g) => h('button', { type: 'button', class: `pg-${tone[g]} ${state[g]}${g === look ? ' is-look' : ''}`, onclick: () => { look = g; ex.refresh(); } }, h('b', {}, name), h('span', {}, state[g] === 'wait' ? 'đứng chờ' : state[g] === 'left' ? 'đã về' : `${words[g]} trên ${ask + answer} chữ`)))); },
  };
  const own = () => now().table[look];
  ex.graph([
    doorBlock, closetBlock,
    { id: 'map', tone: 'w', small: true, hidden: () => view !== 'closet', title: { beginner: 'Sổ tra', engineer: 'Bảng khối' }, note: { beginner: 'trang nào ở ô nào', engineer: 'khối logic, khối vật lý' }, rows: () => (own().length ? own().map((_, page) => `trang ${page + 1}`) : ['']), cols: () => 1, digits: 0, value: (i) => own()[i] ?? NaN, shade: () => 0.3, where: (i) => `khách ${GUESTS[look][0]}, trang ${i + 1}`,
      trace: (i) => { const spot = own()[i], used = spot === undefined ? 0 : now().cells[spot]!.used; return { calc: spot === undefined ? 'Khách này không giữ ô nào.' : { beginner: `Trang ${i + 1} của khách ${GUESTS[look][0]} cất ở ô <mark>${spot}</mark>, đang có ${used} chữ.${policy === 'paged' ? ' Các ô không cần nằm cạnh nhau, vì đã có sổ.' : used ? '' : ' Ô này đang giữ chỗ mà bỏ trống.'}`, engineer: `Khối logic ${i} → khối vật lý <mark>${spot}</mark>, ${used}/${SIZE} token.` } }; } },
    { ...bars('use', { beginner: 'Tủ được dùng thế nào?', engineer: 'Mức sử dụng' }, () => { const { cells, state, words } = now(), held = cells.filter(Boolean).length, real = words.reduce((a, b) => a + b, 0) / SIZE; return [{ label: 'đang phục vụ', p: state.filter((x) => x === 'run').length / 6, text: `${state.filter((x) => x === 'run').length} khách`, tone: 'v' as const }, { label: 'ô đã giữ', p: held / CELLS, text: `${held}`, tone: 'plain' as const }, { label: 'có chữ thật', p: real / CELLS, text: held ? pct(real / held) : '0%', tone: 'q' as const, hit: true }]; }, { beginner: 'dòng vàng: phần có chữ trong các ô đã giữ', engineer: 'dòng vàng: token thật trên bộ nhớ đã cấp phát' }), hidden: () => view !== 'closet' },
    { id: 'copies', tone: 'q', hidden: () => view !== 'share', title: { beginner: 'Bốn câu trả lời, cùng một câu hỏi', engineer: 'Bốn mẫu song song, chung tiền tố' }, note: { beginner: 'số trong ô là ô tủ cất trang ấy', engineer: 'khối vật lý của từng khối logic' }, rows: () => ['câu 1', 'câu 2', 'câu 3', 'câu 4'], cols: () => Array.from({ length: 5 }, (_, i) => `trang<br>${i + 1}`), digits: 0, value: (i, j) => samples(share)[i][j], shade: (v) => (share && v < 2 ? 0.75 : 0.18), toneOf: (_, j) => (share && j < 2 ? 'v' : 'q'), where: (i, j) => `câu ${i + 1}, trang ${j + 1}`,
      trace: (i, j) => ({ calc: j < 2 ? (share ? { beginner: `Trang này chỉ có chữ của câu hỏi, giống nhau ở cả bốn câu. Cả bốn cuốn sổ cùng chỉ vào ô <mark>${samples(true)[i][j]}</mark>.`, engineer: `Khối đầy, chỉ đọc: số tham chiếu = <mark>4</mark>.` } : { beginner: `Trang này giống hệt ở cả bốn câu, vậy mà được chép làm <mark>bốn bản</mark>.`, engineer: 'Tiền tố giống nhau bị nhân bản.' }) : j === 2 ? { beginner: `Trang này có hai chữ cuối của câu hỏi, rồi tới chữ đầu của câu trả lời. Vừa định viết thêm là phải <mark>chép ra bản riêng</mark>.`, engineer: `Khối chưa đầy: ghi vào khối có số tham chiếu > 1 thì sao chép trước (<mark>copy-on-write</mark>).` } : { beginner: `Từ đây mỗi câu viết một kiểu, nên <mark>mỗi câu một ô</mark> riêng.`, engineer: 'Khối riêng của từng mẫu.' } }) },
    { ...bars('saved', { beginner: 'Tốn bao nhiêu ô?', engineer: 'Số khối vật lý' }, () => [{ label: 'chép riêng', p: 1, text: '20', tone: 'k', hit: !share }, { label: 'dùng chung', p: 14 / 20, text: '14', tone: 'v', hit: share }]), hidden: () => view !== 'share' },
  ], [['door'], ['closet'], ['map'], ['use'], ['copies'], ['saved']]);
  const how = ex.choice<Policy>({ beginner: 'Cách giữ chỗ', engineer: 'Cấp phát' }, [['reserve', 'giữ trước 12 ô liền nhau'], ['paged', 'cần trang nào lấy trang ấy']], 'reserve', (v) => { policy = v; });
  const time = ex.slider({ beginner: 'Nhịp', engineer: 'Bước decode' }, { min: 0, max: 40, step: 1, value: 0, format: (v) => String(v) }, (v) => { t = v; });
  const common = ex.toggle({ beginner: 'Dùng chung trang giống nhau', engineer: 'Chia sẻ tiền tố' }, false, (on) => { share = on; });
  const tools = [...ex.controls.children] as HTMLElement[];
  const use = (p: Policy, at: number, who: number) => () => { view = 'closet'; policy = p; t = at; look = who; how.set(p); time.set(at); tools.forEach((el, i) => { el.hidden = i === 2; }); ex.refresh(); };
  const line = () => { const { cells, state, words } = now(), held = cells.filter(Boolean).length, real = words.reduce((a, b) => a + b, 0) / SIZE, wait = state.filter((x) => x === 'wait').length; return view === 'share' ? { beginner: share ? 'Bốn câu dùng chung hai trang của câu hỏi, chỉ tốn <mark>14</mark> ô.' : 'Bốn câu chép riêng mọi trang, tốn <mark>20</mark> ô.' } : { beginner: `Đang giữ ${held} ô, ${real < held * 0.7 ? 'chỉ ' : ''}<mark>${pct(real / Math.max(1, held))}</mark> chỗ ấy có chữ thật.${wait ? ` Còn ${wait} khách <b>đứng chờ ngoài cửa</b>.` : ''}`, engineer: `${held}/48 khối đã cấp, dùng thật <mark>${pct(real / Math.max(1, held))}</mark>${wait ? `, ${wait} yêu cầu xếp hàng` : ''}. Tới nhịp ${vn(t)}.` }; };
  ex.onRefresh(() => ex.idle(line()));
  ex.setSteps([
    { title: { beginner: 'Mỗi khách cần chỗ cất ghi chép', engineer: 'KV cache lớn dần', expert: 'Bộ nhớ quyết định số người phục vụ' }, text: { beginner: 'Trò chuyện với ai, máy phải giữ ghi chép về từng chữ của người ấy. Viết càng dài thì ghi chép càng nhiều. Kéo thanh nhịp để thấy các ô đầy dần.', engineer: 'Mỗi token thêm một hàng K và V ở mọi lớp. Không biết trước câu trả lời dài bao nhiêu.', expert: 'Trên máy chủ, thứ hết trước không phải là phép tính mà là chỗ chứa KV. Số yêu cầu chạy cùng lúc bằng bộ nhớ còn lại chia cho độ dài.' }, focus: ['door', 'closet'], enter: use('paged', 6, 0) },
    { title: { beginner: 'Cách cũ: giữ hẳn 12 ô cho chắc', engineer: 'Cấp phát liền mạch theo độ dài tối đa', expert: 'Đặt chỗ theo trường hợp xấu nhất' }, text: { beginner: 'Không biết khách nói dài bao nhiêu nên cứ giữ sẵn 12 ô liền nhau. Tủ 48 ô chỉ đủ cho bốn người. Hai người phải chờ, dù phần lớn tủ đang trống.', engineer: 'Mỗi yêu cầu giữ một vùng liền mạch bằng độ dài lớn nhất. Phần chưa dùng không ai khác dùng được.', expert: 'Bài vLLM đo các hệ thống lúc ấy: chỉ khoảng 20% tới 38% bộ nhớ KV chứa token thật.' }, enter: use('reserve', 3, 0) },
    { title: { beginner: 'Cắt thành trang, cần tới đâu lấy tới đó', engineer: 'PagedAttention', expert: 'Ý tưởng bộ nhớ ảo của hệ điều hành' }, text: { beginner: 'Viết hết một trang mới lấy trang tiếp. Các trang nằm đâu cũng được, miễn là ghi vào sổ. Cả sáu khách đều có chỗ.', engineer: 'KV chia thành khối cố định. Bảng khối nối vị trí logic với khối vật lý, kernel attention đọc theo bảng.', expert: 'Lãng phí chỉ còn ở khối cuối của mỗi chuỗi. Đổi lại, kernel attention phải viết lại để đọc bộ nhớ rời rạc.' }, enter: use('paged', 3, 1), select: ['map', 0, 0] },
    { title: { beginner: 'Khách về, ô trống dùng lại ngay', engineer: 'Trả khối về kho', expert: 'Khi kho cạn thì phải đuổi ai đó' }, text: { beginner: 'Khách C và E đã về. Ô của họ nằm rải rác, nhưng ai cần cũng lấy được ngay. Xem sổ của khách B: các trang nằm mỗi nơi một ô.', engineer: 'Không còn phân mảnh ngoài: khối nào trống cũng dùng được cho bất kỳ yêu cầu nào.', expert: 'Vì không giữ chỗ trước, có lúc mọi người cùng lớn lên và hết khối. Khi đó phải ngừng một yêu cầu: tính lại từ đầu, hoặc chuyển KV sang RAM.' }, enter: use('paged', 17, 1), select: ['map', 5, 0] },
    { title: { beginner: 'Trang giống nhau thì dùng chung', engineer: 'Chia sẻ tiền tố, sao chép khi ghi', expert: 'Tiền tố chung là món lợi lớn nhất' }, text: { beginner: 'Hỏi một câu mà muốn bốn cách trả lời. Trang của câu hỏi giống hệt nhau, cất một bản là đủ. Ai muốn viết thêm vào trang chung thì chép ra bản riêng.', engineer: 'Khối có số tham chiếu. Khối đầy của tiền tố chỉ đọc nên dùng chung; khối đang ghi thì sao chép trước khi sửa.', expert: 'Trong ứng dụng thật, đoạn chỉ dẫn hệ thống lặp lại ở mọi yêu cầu. Cache theo tiền tố bỏ được cả prefill lẫn bộ nhớ cho phần ấy.' }, enter: () => { view = 'share'; share = true; common.set(true); tools.forEach((el, i) => { el.hidden = i !== 2; }); ex.refresh(); }, select: ['copies', 0, 0] },
  ]);
});

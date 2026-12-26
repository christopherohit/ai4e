import { explorer, h, num, pct, vn, type CustomBlock } from '../../_shared/o-ly/kit';
import { bars } from '../../_shared/o-ly/parts';
import bench from './data/inference.json';

const ASK = ['Thủ', 'đô', 'Việt', 'Nam', 'là'], ANSWER = ['Hà', 'Nội', '.', '(hết)'];
const PEOPLE = [['A', 2], ['B', 6], ['C', 3], ['D', 4], ['E', 2], ['F', 3]] as const, SEATS = 3;

/** Xếp khách vào ghế. Chờ cả nhóm: nhóm sau chỉ vào khi người lâu nhất đã xong. Lấp ghế ngay: ghế trống là có người mới. */
export function seating(fill: boolean) {
  const free = Array(SEATS).fill(0) as number[], out: { who: string; seat: number; start: number; length: number }[] = [];
  let door = 0;
  PEOPLE.forEach(([who, length], i) => {
    if (!fill && i % SEATS === 0) door = Math.max(...free);
    const seat = fill ? free.indexOf(Math.min(...free)) : i % SEATS, start = fill ? free[seat] : door;
    out.push({ who, seat, start, length }); free[seat] = start + length;
  });
  const total = Math.max(...free), used = PEOPLE.reduce((sum, [, length]) => sum + length, 0);
  return { plan: out, total, idle: total * SEATS - used };
}

explorer('inference-steps', (ex) => {
  type View = 'pass' | 'batch' | 'seat';
  let view: View = 'pass', cache = true, people = 1, fill = false;
  const only = (name: View) => () => view !== name;
  const words = [...ASK, ...ANSWER.slice(0, 3)], passes = ANSWER.length;
  /** Ở lượt j, chữ i: 0 chưa có, 1 phải tính, 2 đọc lại từ ngăn nhớ. */
  const state = (i: number, j: number) => { const born = Math.max(0, i - ASK.length + 1); return j < born ? 0 : j === born || !cache ? 1 : 2; };
  const work = (j: number) => words.filter((_, i) => state(i, j) === 1).length;

  const step = (n: number) => bench.batch.reduce((best, x) => (Math.abs(Math.log2(x.batch) - Math.log2(n)) < Math.abs(Math.log2(best.batch) - Math.log2(n)) ? x : best));
  const hall = h('div', { class: 'ex-plug ie-hall' });
  const kitchen: CustomBlock = {
    id: 'hall', el: hall, hidden: only('batch'), title: { beginner: 'Một chuyến bê sách', engineer: 'Một bước decode' }, note: { beginner: 'mỗi ô là một khách, ô tô màu là đang được phục vụ', engineer: 'trọng số đọc một lần, dùng cho cả batch' },
    render: () => hall.replaceChildren(h('div', { class: 'ie-book' }, h('b', {}, '988 MB'), h('span', { html: 'cả quyển sách, đọc một lần' })), h('div', { class: 'ie-seats' }, ...Array.from({ length: 64 }, (_, i) => h('i', { class: i < people ? 'on' : '' })))),
  };
  const seatEl = h('div', { class: 'ex-plug ie-plan' });
  const plan: CustomBlock = {
    id: 'plan', el: seatEl, hidden: only('seat'), title: { beginner: 'Ba ghế, sáu khách', engineer: 'Batch 3 chỗ, 6 yêu cầu' }, note: { beginner: 'mỗi ô là một chữ được viết ra', engineer: 'mỗi ô là một bước decode' },
    render: () => {
      const { plan: list, total: end } = seating(fill), last = seating(false).total;
      seatEl.style.setProperty('--n', String(last));
      seatEl.replaceChildren(...Array.from({ length: SEATS }, (_, seat) => h('div', { class: 'ie-row' }, h('b', {}, `Ghế ${seat + 1}`), ...Array.from({ length: last }, (_, t) => {
        const who = list.find((x) => x.seat === seat && t >= x.start && t < x.start + x.length);
        return h('span', { class: who ? `ie-${who.who}` : t < end ? 'idle' : 'done' }, who ? who.who : '');
      }))));
    },
  };

  ex.graph([
    { id: 'pass', tone: 'q', hidden: only('pass'), title: { beginner: 'Mỗi cột là một lượt chạy', engineer: 'Token nào được tính ở lượt nào' }, note: { beginner: 'xanh dương: phải tính. Xanh lá: lấy từ ngăn nhớ', engineer: 'xanh dương: tính. Xanh lá: đọc K, V từ cache' },
      rows: () => words.map((word, i) => (i < ASK.length ? word : `<i>${word}</i>`)), cols: () => Array.from({ length: passes }, (_, j) => `lượt<br>${j + 1}`),
      value: (i, j) => (state(i, j) === 0 ? NaN : state(i, j) === 1 ? 1 : 0.4), text: (i, j) => ['', 'tính', 'nhớ'][state(i, j)], toneOf: (i, j) => (state(i, j) === 2 ? 'v' : cache || j === Math.max(0, i - ASK.length + 1) ? 'q' : 'k'), shade: (v) => v * 0.8,
      where: (i, j) => `lượt ${j + 1}, chữ “${words[i]}”`,
      trace: (i, j) => {
        const s = state(i, j), again = !cache && j > Math.max(0, i - ASK.length + 1), sum = `Cả lượt này phải tính <mark>${work(j)}</mark> chữ, rồi viết ra “${ANSWER[j]}”.`;
        return { calc: s === 0 ? { beginner: 'Ở lượt này, chữ ấy chưa được viết ra.' } : s === 2 ? { beginner: `Chữ “${words[i]}” đã đọc rồi. Máy lấy lại ghi chép trong ngăn nhớ, không phải đọc lại. ${sum}`, engineer: `K, V của “${words[i]}” đã nằm trong cache. ${sum}` }
          : again ? { beginner: `Không có ngăn nhớ nên máy phải đọc lại chữ “${words[i]}”, dù đã đọc ở lượt trước. ${sum}`, engineer: `Không cache: tính lại K, V của “${words[i]}”. ${sum}` }
            : { beginner: j === 0 ? `Cả đề bài đã có sẵn, nên máy đọc năm chữ <b>cùng một lúc</b>. ${sum}` : `Chữ “${words[i]}” vừa được viết ra ở lượt trước. Giờ mới đọc nó được. ${sum}`, engineer: j === 0 ? `Prefill: 5 token đi qua mô hình song song. ${sum}` : `Decode: đúng một token mới. ${sum}` } };
      } },
    { id: 'out', tone: 'out', hidden: only('pass'), from: ['pass'], title: { beginner: 'Chữ viết ra', engineer: 'Token sinh ra' }, rows: () => Array.from({ length: passes }, (_, j) => `lượt ${j + 1}`), cols: () => 1, value: () => 1, shade: () => 0.25, text: (i) => ANSWER[i], where: (i) => `lượt ${i + 1}`,
      trace: (i) => ({ calc: { beginner: i ? `Lượt ${i + 1} chỉ viết thêm được đúng một chữ: <mark>${ANSWER[i]}</mark>.` : `Đọc xong cả đề, máy viết được chữ đầu tiên: <mark>${ANSWER[0]}</mark>. Người chờ thấy có chữ hiện ra từ lúc này.`, engineer: i ? `Mỗi token sau tốn một lượt. Đo thật: <mark>27,8 ms</mark> mỗi lượt.` : 'Thời gian tới token đầu tiên (TTFT). Đo thật với đề 128 token: <mark>29 ms</mark>.' } }) },
    { ...bars('sum', { beginner: 'Phải tính bao nhiêu chữ?', engineer: 'Số token phải tính' }, () => [{ label: 'có ngăn nhớ', p: 8 / 26, text: '8', tone: 'v', hit: cache }, { label: 'không có', p: 1, text: '26', tone: 'k', hit: !cache }], { beginner: 'cho cả câu trả lời bốn chữ', engineer: '5 token đề, 4 token trả lời' }), hidden: only('pass'), from: [] },
    kitchen,
    { ...bars('time', { beginner: 'Mỗi lượt mất bao lâu?', engineer: 'Thời gian mỗi bước, đo trên NVIDIA L4' }, () => [1, 8, 64].map((n) => ({ label: `${n} khách`, p: step(n).stepSeconds / 0.03, text: `${vn(step(n).stepSeconds * 1000, 1)} ms`, tone: 'k', hit: step(people).batch === n })), { beginner: 'thêm 63 người mà gần như không chậm đi', engineer: 'Qwen2.5-0.5B, bfloat16, ngữ cảnh 256 token' }), hidden: only('batch') },
    { ...bars('speed', { beginner: 'Cả quán viết được mấy chữ mỗi giây?', engineer: 'Thông lượng, token mỗi giây' }, () => [1, 8, 64].map((n) => ({ label: `${n} khách`, p: step(n).tokensPerSecond / 2217, text: vn(step(n).tokensPerSecond, 0), tone: 'v', hit: step(people).batch === n }))), hidden: only('batch') },
    plan,
    { ...bars('wait', { beginner: 'So hai cách xếp ghế', engineer: 'So hai cách lập lịch' }, () => { const a = seating(false), b = seating(true); return [{ label: 'chờ cả nhóm', p: 1, text: `${a.total} nhịp`, tone: 'k', hit: !fill }, { label: 'lấp ghế ngay', p: b.total / a.total, text: `${b.total} nhịp`, tone: 'v', hit: fill }]; }), hidden: only('seat') },
  ], [['pass'], ['out', 'sum'], ['hall'], ['time', 'speed'], ['plan'], ['wait']]);

  const memo = ex.toggle({ beginner: 'Có ngăn nhớ', engineer: 'KV cache' }, true, (on) => { cache = on; });
  const crowd = ex.slider({ beginner: 'Số khách cùng lúc', engineer: 'Batch' }, { min: 0, max: 6, step: 1, value: 0, format: (v) => String(2 ** v) }, (v) => { people = 2 ** v; });
  const policy = ex.choice<'0' | '1'>({ beginner: 'Ghế trống thì', engineer: 'Lập lịch' }, [['0', 'chờ cả nhóm xong'], ['1', 'mời người mới vào ngay']], '0', (v) => { fill = v === '1'; });
  const place = [...ex.controls.children] as HTMLElement[];
  const show = (name: View, enter?: () => void) => () => {
    view = name; enter?.();
    place.forEach((el, i) => { el.hidden = (['pass', 'batch', 'seat'] as View[])[i] !== name; });
    memo.set(cache); crowd.set(Math.log2(people)); policy.set(fill ? '1' : '0'); ex.refresh();
  };
  const idle = () => { const r = step(people), a = seating(fill); return view === 'batch' ? { beginner: `${people === 1 ? 'Bê cả quyển sách ra chỉ để viết một chữ cho một người.' : `Vẫn một chuyến bê sách, mà <b>${people}</b> khách đều được thêm một chữ.`} Cả quán viết <mark>${vn(r.tokensPerSecond, 0)}</mark> chữ mỗi giây.`, engineer: `Batch ${people}: ${vn(r.stepSeconds * 1000, 1)} ms mỗi bước, <mark>${vn(r.tokensPerSecond, 0)}</mark> token/giây. Cường độ số học khoảng ${people} FLOP/byte.` } : { beginner: `Xong hết sau <mark>${a.total}</mark> nhịp, ghế bỏ trống ${a.idle} nhịp.`, engineer: `${a.total} bước, ${a.idle} lượt chỗ bỏ trống (${pct(a.idle / (a.total * SEATS))}).` }; };
  ex.onRefresh(() => { if (view !== 'pass') ex.idle(idle()); });
  ex.setSteps([
    { title: { beginner: 'Đọc đề: một lượt là xong', engineer: 'Prefill', expert: 'Prefill: bị giới hạn bởi sức tính' }, text: { beginner: 'Câu hỏi có năm chữ, đã nằm sẵn đó. Máy đọc cả năm chữ trong cùng một lượt.', engineer: 'Mọi token của đề đi qua mô hình song song. Lượt này cho token đầu tiên và làm đầy KV cache.', expert: 'Một lần đọc trọng số phục vụ mọi token của đề, nên lõi tính toán được dùng hết. Đề dài thì chính prefill chặn đường các yêu cầu khác.' }, enter: show('pass', () => { cache = true; }), select: ['pass', 0, 0], focus: ['pass', 'out'] },
    { title: { beginner: 'Trả lời: mỗi lượt một chữ', engineer: 'Decode', expert: 'Decode: bị giới hạn bởi băng thông bộ nhớ' }, text: { beginner: 'Chữ sau phải chờ chữ trước, nên không viết cùng lúc được. Bốn chữ là bốn lượt.', engineer: 'Mỗi token sinh ra cần một lượt chạy riêng qua toàn bộ mô hình.', expert: 'Mỗi lượt đọc lại toàn bộ trọng số chỉ để nhân với một vector: khoảng 1 FLOP cho mỗi byte.' }, enter: show('pass', () => { cache = true; }), select: ['out', 1, 0], sweep: 'out' },
    { title: { beginner: 'Nếu không có ngăn nhớ', engineer: 'Không có KV cache', expert: 'Cache đổi phép tính lấy bộ nhớ' }, text: { beginner: 'Tắt ngăn nhớ đi thì lượt nào máy cũng phải đọc lại từ đầu. Các ô cam là việc làm lại vô ích.', engineer: 'Tổng việc tăng theo bình phương độ dài: 26 lượt token thay vì 8.', expert: 'Cache làm phép tính tuyến tính theo độ dài, và biến dung lượng bộ nhớ thành thứ giới hạn số người phục vụ cùng lúc.' }, enter: show('pass', () => { cache = false; }), select: ['pass', 0, 3] },
    { title: { beginner: 'Một chuyến bê sách, phục vụ nhiều người', engineer: 'Gom batch', expert: 'Batch là đòn bẩy rẻ nhất' }, text: { beginner: 'Mỗi lượt, máy phải bê cả “quyển sách” trọng số ra. Bê cho một người hay cho 64 người thì vẫn là một chuyến. Kéo số khách lên thử.', engineer: 'Trọng số đọc một lần, dùng cho cả batch. Từ 1 lên 64 yêu cầu, mỗi bước chậm đi 5%, thông lượng gấp 61 lần.', expert: 'Batch dịch điểm làm việc về phía trần tính toán của roofline. Giới hạn thật là bộ nhớ cho KV cache và cam kết độ trễ.' }, enter: show('batch', () => { people = 1; }) },
    { title: { beginner: 'Đừng để ghế trống', engineer: 'Continuous batching', expert: 'Lập lịch theo từng bước' }, text: { beginner: 'Khách hỏi câu ngắn xong sớm. Nếu bắt họ ngồi chờ cả nhóm thì phí ghế. Mời ngay người tiếp theo vào thì xong nhanh hơn.', engineer: 'Batch tĩnh chờ yêu cầu dài nhất. Lập lịch theo từng bước nhường chỗ ngay khi một chuỗi kết thúc.', expert: 'Ghế trống được lấp, nhưng prefill của người mới chen vào làm người cũ khựng lại. Vì thế có chunked prefill và tách riêng prefill với decode.' }, enter: show('seat', () => { fill = false; }) },
  ]);
});

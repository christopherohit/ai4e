import { explorer, h, num, pct, s, say, vn, type Block, type MatrixBlock, type Text } from '../../_shared/o-ly/kit';
import { Plane, bars, type Bar } from '../../_shared/o-ly/parts';
import { BINS, HOURS, LEDGER, LEVELS, MFU, N, RATE, REAL, TOY, glances, loud, pitch, render as sound, saved, work } from './model';

type View = 'bep' | 'luot' | 'gio' | 'so' | 'tranh' | 'nhac';
const css = (name: string) => `var(--${name})`;
explorer('moe-tpu-multimodal-explainer', (ex) => {
  let view: View = 'bep', real = false, long = 10, wide = 60, smoke = 3, bowl = 'q';
  const toy = TOY.map((k) => ({ ...k })) as [(typeof TOY)[0], (typeof TOY)[1]], levels = [3, 0, 4, 2, 3, 0, 1, 0];
  const on = (...v: View[]) => () => !v.includes(view), pair = () => (real ? REAL : toy);
  const chart = (id: string, v: View, title: Text, note: Text, items: () => Bar[], big = true): Block => ({ ...bars(id, title, items, note), hidden: on(v), from: [], wide: big });
  const keys = ['all', 'called', 'bowls'] as const;

  // ---------- Sổ nguyên liệu: có gì và còn thiếu gì ----------
  const ledger = h('div', { class: 'mt-so ex-plug' }), entry = (ok: boolean, name: Text, more: Text) => h('li', { class: ok ? 'co' : 'thieu' }, h('b', { html: say(name) }), h('span', { html: say(more) }));
  const drawLedger = () => ledger.replaceChildren(
    h('ul', {}, h('h4', {}, say({ beginner: 'Đã ghi trong sổ', engineer: 'Đã công khai' })), entry(true, { beginner: '72 bao nguyên liệu', engineer: '72 bộ dữ liệu' }, { beginner: 'ai cũng mở ra xem được', engineer: 'trên Hugging Face, kèm giấy phép từng bộ' }), entry(true, { beginner: 'nấu món nào dùng bao nào', engineer: 'bộ nào huấn luyện mô hình nào' }, { beginner: 'ghi trên nhãn từng bao', engineer: 'ghi trong thẻ dữ liệu' }), entry(true, { beginner: '338 nghìn câu đố để luyện', engineer: 'khoảng 338 nghìn đề cho học tăng cường' }, { beginner: 'cùng cách chấm điểm', engineer: 'đề và môi trường chấm' })),
    h('ul', {}, h('h4', {}, say({ beginner: 'Còn để trống', engineer: 'Chưa công khai' })), entry(false, { beginner: 'các bao còn lại', engineer: 'phần dữ liệu còn lại' }, { beginner: '72 bao chỉ là một phần của cả kho', engineer: '72 bộ là tập con của dữ liệu đã dùng' }), entry(false, { beginner: 'chính các tấm ảnh', engineer: 'ảnh gốc' }, { beginner: 'chỉ cho địa chỉ để tự tìm', engineer: 'chỉ có nhãn và đường dẫn' }), entry(false, { beginner: 'mỗi loại bao nặng bao nhiêu', engineer: 'số token theo từng loại' }, { beginner: 'mới ghi rõ phần chữ lấy từ web', engineer: 'chỉ nêu Nemotron-CC: 9,1 nghìn tỉ' })));

  // ---------- Bức tranh viết bằng mã ----------
  const picture = h('div', { class: 'mt-tranh ex-plug' }), code = h('pre', { class: 'mt-ma ex-plug' });
  const n = (value: string | number, tone = 'k') => `<mark class="t-${tone}">${value}</mark>`;
  const drawPicture = () => {
    const tone = css(bowl), steam = [-24, 0, 24].map((dx, i) => { const p = s('path', { class: 'mt-khoi', d: `M${150 + dx} 88q-10 -14 0 -28t0 -28`, style: `animation-duration:${vn(6 / smoke, 1).replace(',', '.')}s;animation-delay:${-i * 0.7}s` }); return p; });
    picture.replaceChildren(s('svg', { viewBox: '0 0 300 220', role: 'img', 'aria-label': 'Bát phở bốc khói' }, ...steam, s('ellipse', { cx: 150, cy: 116, rx: wide + 34, ry: 20, fill: tone }), s('ellipse', { cx: 150, cy: 114, rx: wide + 24, ry: 14, fill: 'color-mix(in srgb, var(--out) 45%, var(--color-surface))' }), s('path', { d: `M${150 - wide - 34} 118C${150 - wide - 20} 200 ${150 + wide + 20} 200 ${150 + wide + 34} 118Z`, fill: tone })));
    code.innerHTML = [`&lt;svg viewBox="0 0 300 220"&gt;`, `  &lt;path class="khoi" d="…"`, `    dur="${n(`${vn(6 / smoke, 1).replace(',', '.')}s`, 'w')}" /&gt;`, `  &lt;ellipse cx="150" cy="116"`, `    rx="${n(wide + 34)}" ry="20"`, `    fill="${n(({ q: 'xanh', k: 'đỏ cam', v: 'lục' } as Record<string, string>)[bowl], 'out')}" /&gt;`, `  &lt;path d="M${n(150 - wide - 34)} 118C… Z" /&gt;`, `&lt;/svg&gt;`].join('\n');
  };

  // ---------- Tám nốt nhạc ----------
  const plane = new Plane(470, 230, [0, 24], [-1.05, 1.05], { l: 12, r: 12, t: 12, b: 36 }, 'Làn sóng do tám nốt cộng lại');
  const wave = (ms: number) => { const top = levels.reduce((a, v) => a + loud(LEVELS[v]), 0) || 1; return levels.reduce((a, v, i) => a + loud(LEVELS[v]) * Math.cos(2 * Math.PI * pitch(BINS[i]) * ms / 1000), 0) / top; };
  const drawWave = () => { plane.clear().axes([0, 6, 12, 18, 24], [], say({ beginner: 'phần nghìn giây', engineer: 'ms' })); plane.line([[0, 0], [24, 0]], css('color-border-strong'), 1.5); if (levels.some(Boolean)) plane.curve(wave, css('w'), 3, 480); };
  const score = h('pre', { class: 'mt-ma ex-plug' });
  const drawScore = () => { score.innerHTML = [`&lt;audio rate="16000" n="512"&gt;`, ...BINS.flatMap((k, i) => (levels[i] ? [`  &lt;cosine k="${k}" q="${n(LEVELS[levels[i]])}" /&gt;`] : [])), `&lt;/audio&gt;`].join('\n'); };
  let playing: AudioContext | null = null;
  const play = () => {
    const samples = sound(levels); playing?.close(); playing = new AudioContext();
    const buffer = playing.createBuffer(1, samples.length, RATE); buffer.copyToChannel(samples as Float32Array<ArrayBuffer>, 0);
    const source = playing.createBufferSource(), gain = playing.createGain(), end = playing.currentTime + samples.length / RATE;
    source.buffer = buffer; gain.gain.setValueAtTime(0, playing.currentTime); gain.gain.linearRampToValueAtTime(0.7, playing.currentTime + 0.03); gain.gain.setValueAtTime(0.7, end - 0.25); gain.gain.linearRampToValueAtTime(0, end);
    source.connect(gain).connect(playing.destination); source.start();
  };

  ex.graph([
    { id: 'bep', tone: 'q', hidden: on('bep'), title: { beginner: 'Hai gian bếp', engineer: 'Dày đặc và nhiều chuyên gia' }, get note(): Text { return real ? { beginner: 'tỉ, tỉ, và nghìn tỉ', engineer: 'tỉ tham số, tỉ tham số, nghìn tỉ token' } : { beginner: 'bấm hai lần để đổi số', engineer: 'bấm hai lần để sửa' }; }, rows: () => (real ? ['Olmo 3 32B', 'mô hình mới'] : [say({ beginner: 'bếp cũ', engineer: 'dày đặc' }), say({ beginner: 'bếp mới', engineer: 'nhiều chuyên gia' })]), cols: () => (say({ beginner: 'thợ trong<br>bếp|thợ nấu<br>mỗi bát|số<br>bát', engineer: 'tham số<br>lưu|tham số<br>gọi|số<br>token' })).split('|'), value: (r, c) => pair()[r][keys[c]], shade: () => 0.3,
      edit: (r, c, v) => { if (!real) toy[r][keys[c]] = Math.max(1, v); }, trace: (r, c) => ({ calc: { beginner: [`Bếp này có <mark>${vn(pair()[r].all)}</mark>${real ? ' tỉ' : ''} thợ.`, `Mỗi bát chỉ gọi <mark>${vn(pair()[r].called)}</mark>${real ? ' tỉ' : ''} thợ.`, `Cả thảy phải nấu <mark>${vn(pair()[r].bowls)}</mark>${real ? ' nghìn tỉ' : ''} bát.`][c] } }) },
    { id: 'cong', tone: 'out', hidden: on('bep'), from: ['bep'], title: { beginner: 'Tổng công', engineer: 'Công huấn luyện' }, get note(): Text { return real ? { beginner: 'nghìn tỉ tỉ phép tính', engineer: '× 10²¹ phép tính' } : { beginner: '6 × thợ nấu × số bát', engineer: '6 × tham số gọi × token' }; }, rows: () => 2, cols: () => 1, value: (r) => work(pair()[r]), text: (_, __, v) => vn(v, 0), shade: (v) => v / Math.max(...pair().map(work)),
      trace: (r) => { const k = pair()[r]; return { uses: [['bep', [[r, 1], [r, 2]]]], calc: `<span class="eq">6 × ${num('q', k.called)} × ${num('q', k.bowls)} = <mark>${vn(work(k), 0)}</mark></span>` }; } } as MatrixBlock,
    chart('luot', 'luot', { beginner: 'Tám tầng phải nhìn bao nhiêu lần?', engineer: 'Chi phí chú ý của tám tầng' }, { beginner: 'câu dài bao nhiêu thì bấy nhiêu', engineer: 'đầy đủ: 8L²; lai: 7 × 2L + L²' }, () => { const g = glances(long); return [{ label: say({ beginner: 'tầng nào cũng nhìn kỹ', engineer: '8 tầng đầy đủ' }), p: 1, text: vn(g.full, 0), tone: 'k' }, { label: say({ beginner: '7 tầng lướt, 1 tầng kỹ', engineer: '7 tuyến tính, 1 đầy đủ' }), p: g.hybrid / g.full, text: vn(g.hybrid, 0), tone: 'v', hit: true }]; }),
    chart('gio', 'gio', { beginner: '422 giờ, tính ra gần 18 ngày', engineer: '422 giờ trên 3.072 TPU v4' }, { beginner: '3.072 con chip chạy cùng lúc', engineer: 'phân chia thời gian thực' }, () => ([[{ beginner: 'nấu thật', engineer: 'bước huấn luyện' }, HOURS.train, 'v'], [{ beginner: 'nếm thử, cất mẻ', engineer: 'lưu trạng thái, đánh giá' }, HOURS.check, 'q'], [{ beginner: 'bếp hỏng, nhóm lại', engineer: 'khởi động lại sau sự cố' }, HOURS.restart, 'k']] as const).map(([label, v, tone]) => ({ label: say(label), p: v / 422, text: `${vn(v, 1)} giờ, ${pct(v / 422, 1)}`, tone }))),
    chart('suc', 'gio', { beginner: 'Mỗi con chip dùng được mấy phần sức?', engineer: 'Tỉ lệ phép tính so với đỉnh (MFU)' }, { beginner: 'lúc nấu thật thì cũng không hết sức', engineer: 'đầu tháng 10 và lúc chạy chính' }, () => [{ label: say({ beginner: 'lúc mới dọn sang', engineer: 'đầu tháng 10' }), p: MFU.before, text: pct(MFU.before), tone: 'k' }, { label: say({ beginner: 'sau khi chỉnh bếp', engineer: 'lần chạy chính' }), p: MFU.after, text: `khoảng ${pct(MFU.after)}`, tone: 'v', hit: true }]),
    { id: 'so', el: ledger, wide: true, hidden: on('so'), from: [], title: { beginner: 'Cuốn sổ nguyên liệu', engineer: 'Dữ liệu sau Nemotron 3 và 3.5' }, note: { beginner: 'mở nhiều, chưa mở hết', engineer: 'được 83/100 ở chỉ số cởi mở của Artificial Analysis' }, render: drawLedger },
    chart('bao', 'so', { beginner: 'Riêng món lớn nhất đã dùng', engineer: 'Tiền huấn luyện của Nemotron 3 Ultra' }, { beginner: 'nghìn tỉ chữ', engineer: 'nghìn tỉ token' }, () => [{ label: say({ beginner: 'chữ lọc từ web', engineer: 'Nemotron-CC' }), p: LEDGER.web / LEDGER.total, text: vn(LEDGER.web, 1), tone: 'q', hit: true }, { label: say({ beginner: 'mã, toán, khoa học, luật…', engineer: 'mã, toán, khoa học, luật' }), p: 1 - LEDGER.web / LEDGER.total, text: `khoảng ${vn(LEDGER.total - LEDGER.web, 0)}`, tone: 'w' }]),
    { id: 'ma', el: code, hidden: on('tranh'), from: [], title: { beginner: 'Công thức', engineer: 'Mã SVG' }, note: { beginner: 'chữ và số, đọc được', engineer: 'văn bản, sửa được' } },
    { id: 'tranh', el: picture, hidden: on('tranh'), from: ['ma'], title: { beginner: 'Bức tranh', engineer: 'Kết quả dựng' }, note: { beginner: 'đổi số là đổi tranh', engineer: 'trình duyệt dựng trực tiếp' }, render: drawPicture },
    { id: 'not', tone: 'w', hidden: on('nhac'), from: [], title: { beginner: 'Tám nốt, to hay nhỏ', engineer: 'Tám hệ số cosine' }, note: { beginner: 'bấm vào ô để vặn nốt ấy', engineer: 'cột: chỉ số k; hàng: mức |q|' }, rows: () => ['9', '7', '5', '3'], cols: () => ['đô', 'sol', 'đô', 'mi', 'sol', 'đô', 'mi', 'sol'], value: (r, c) => +(levels[c] >= 4 - r), text: () => '', shade: (v) => v * 0.85, where: (r, c) => `nốt ${c + 1}, mức ${[9, 7, 5, 3][r]}`, trace: (r, c) => ({ calc: { beginner: `Nốt này rung <mark>${vn(pitch(BINS[c]), 0)}</mark> lần mỗi giây. Đang vặn ở mức ${LEVELS[levels[c]]} trên 9.`, engineer: `k = ${BINS[c]}: (k + ½) × 16.000 ÷ 1.024 = <mark>${vn(pitch(BINS[c]), 1)} Hz</mark>. q = ${LEVELS[levels[c]]}, biên độ (q ÷ 9)² = ${vn(loud(LEVELS[levels[c]]))}.` } }) },
    { id: 'khuong', el: score, hidden: on('nhac'), from: ['not'], title: { beginner: 'Công thức', engineer: 'Mã âm thanh' }, note: { beginner: 'mỗi dòng một nốt', engineer: 'q là số nguyên từ −9 tới 9' }, render: drawScore },
    { id: 'song', el: plane.el as unknown as HTMLElement, hidden: on('nhac'), from: ['khuong'], title: { beginner: 'Tiếng loa phát ra', engineer: 'Dạng sóng' }, note: { beginner: 'tám nốt cộng lại', engineer: `khung ${2 * N} mẫu, bước ${N} mẫu` }, render: drawWave },
  ], [['luot', 'gio', 'suc', 'so', 'bao'], ['bep', 'ma', 'not'], ['cong', 'tranh', 'khuong'], ['song']]);
  ex.stage.querySelector('[data-block="not"]')!.addEventListener('click', (event) => { const cell = (event.target as HTMLElement).closest<HTMLElement>('.ex-cell'); if (!cell) return; const c = Number(cell.dataset.c), level = 4 - Number(cell.dataset.r); levels[c] = levels[c] === level ? level - 1 : level; ex.refresh(); });

  const which = ex.choice<'nho' | 'that'>({ beginner: 'Số', engineer: 'Số' }, [['nho', 'ví dụ nhỏ'], ['that', 'số thật']], 'nho', (v) => { real = v === 'that'; ex.clear(); });
  const span = ex.slider({ beginner: 'Câu dài', engineer: 'Độ dài L' }, { min: 2, max: 100, step: 1, value: long, format: (v) => `${v} chữ` }, (v) => { long = v; });
  const big = ex.slider({ beginner: 'Bát to', engineer: 'rx' }, { min: 20, max: 100, step: 5, value: wide, format: (v) => vn(v, 0) }, (v) => { wide = v; });
  const fast = ex.slider({ beginner: 'Khói bay nhanh', engineer: 'Tốc độ khói' }, { min: 1, max: 6, step: 1, value: smoke, format: (v) => String(v) }, (v) => { smoke = v; });
  const paint = ex.choice<string>({ beginner: 'Màu bát', engineer: 'fill' }, [['q', 'xanh'], ['k', 'đỏ cam'], ['v', 'lục']], bowl, (v) => { bowl = v; });
  ex.button('Nghe thử', play);
  ex.button('Tắt hết nốt', () => { levels.fill(0); });
  const tools = [...ex.controls.children] as HTMLElement[], shown: Partial<Record<View, number[]>> = { bep: [0], luot: [1], tranh: [2, 3, 4], nhac: [5, 6] };
  ex.onRefresh(() => {
    tools.forEach((el, i) => { el.hidden = !(shown[view] ?? []).includes(i); });
    const g = glances(long), less = saved(pair() as typeof TOY);
    const says: Record<View, Text> = {
      bep: { beginner: `Bếp mới đông thợ hơn mà ${less >= 0 ? `đỡ được <mark>${pct(less)}</mark> công` : `tốn thêm <mark>${pct(-less)}</mark> công`}, vì mỗi bát chỉ gọi vài người.`, engineer: real ? `Ước lượng thô: giảm <mark>${pct(less)}</mark>. Ai2 nói “khoảng 70%” và chưa công bố cách tính.` : `Giảm <mark>${pct(less)}</mark>. Số tham số lưu không vào công thức.` },
      luot: { beginner: `Câu ${long} chữ: nhìn kỹ cả tám tầng thì ${vn(g.full, 0)} lần, cách mới chỉ ${vn(g.hybrid, 0)} lần. Đỡ <mark>${pct(1 - g.hybrid / g.full)}</mark>.`, engineer: `Giảm <mark>${pct(1 - g.hybrid / g.full, 1)}</mark>; khi L rất lớn thì tiến tới 87,5%, vì vẫn còn một tầng bậc hai.` },
      gio: { beginner: 'Hỏng hóc chỉ mất 8 giờ trong 422 giờ. Với hơn ba nghìn con chip thì thế là khéo lắm.', engineer: '96,3% là phần <i>thời gian</i> dành cho bước huấn luyện, không phải 96,3% sức của chip.' },
      so: { beginner: 'Mở sổ thì người khác mới soi được có gì ôi thiu không. Sổ này còn thiếu trang.', engineer: 'Theo báo cáo của Mozilla tháng 9/2026, trong 16 dòng mô hình được soát, chỉ Nemotron có công khai dữ liệu huấn luyện, và là một phần.' },
      tranh: { beginner: 'Ảnh chụp thì muốn đổi màu bát phải vẽ lại. Công thức thì chỉ cần sửa <mark>một chữ</mark>.', engineer: 'Cùng một biểu diễn cho mô hình sinh ra, cho người sửa, và cho trình duyệt dựng.' },
      nhac: { beginner: 'Bấm “Nghe thử”. Rồi tắt một nốt trầm, nghe lại xem khác gì.', engineer: 'Mỗi khung biến đổi cosine ngược, nhân cửa sổ hình sin, cộng gối đầu với khung bên cạnh.' },
    };
    ex.idle(says[view]);
  });
  const show = (next: View) => () => { view = next; real = false; long = 10; which.set('nho'); span.set(long); big.set(wide); fast.set(smoke); paint.set(bowl); ex.clear(); ex.refresh(); };
  ex.setSteps([
    { title: { beginner: 'Bếp đông thợ, mỗi bát gọi vài người', engineer: 'Công huấn luyện của mô hình nhiều chuyên gia', expert: 'Tham số lưu và tham số gọi' }, enter: show('bep'), select: ['cong', 1, 0],
      text: { beginner: 'Bếp cũ 40 thợ, bát nào cả 40 người cũng xúm vào. Bếp mới 100 thợ, mỗi bát chỉ gọi 6 người đúng việc. Đổi sang “số thật” để xem mô hình thật.', engineer: 'Quy tắc thô: 2 phép tính lúc đi xuôi và 4 lúc đi ngược cho mỗi tham số được gọi.', expert: 'Kho kiến thức lớn gấp đôi mà công ít đi, nhưng mỗi tham số cũng được học ít lần hơn.' } },
    { title: { beginner: 'Bảy tầng đọc lướt, một tầng nhìn kỹ', engineer: 'Chú ý lai 7 trên 1', expert: 'Còn một tầng bậc hai' }, enter: show('luot'),
      text: { beginner: 'Nhìn kỹ là mỗi chữ so với mọi chữ khác. Đọc lướt là chỉ ghi vào sổ tay. Kéo cho câu dài ra xem.', engineer: 'Cứ tám lớp thì một lớp chú ý đầy đủ, bảy lớp kia là chú ý tuyến tính.', expert: 'Hằng số giảm tám lần, bậc thì không đổi.' } },
    { title: { beginner: '422 giờ đi đâu?', engineer: 'Phân chia 422 giờ', expert: '96,3% của cái gì?' }, enter: show('gio'),
      text: { beginner: 'Dọn sang bếp mới, thổi lửa liền gần 18 ngày. Phần lớn thời gian là nấu thật.', engineer: 'Trước khi mở cả cụm, nhóm nghiên cứu chạy song song hai bộ mã trên cùng dữ liệu, tới khi đường loss trùng nhau.', expert: 'Hai con số hay bị lẫn: thời gian hữu ích 96,3%, và sức tính hữu ích khoảng 30%.' } },
    { title: { beginner: 'Mở cuốn sổ nguyên liệu', engineer: '72 bộ dữ liệu sau Nemotron', expert: 'Cởi mở một phần' }, enter: show('so'),
      text: { beginner: 'Ăn thì phải biết bên trong có gì. NVIDIA mở 72 bao nguyên liệu đã dùng để dạy bảy mô hình. Nhiều, nhưng chưa phải tất cả.', engineer: 'Gồm dữ liệu tiền huấn luyện, tinh chỉnh và học tăng cường.', expert: 'Danh sách đủ để soi thiên lệch của phần đã mở, chưa đủ để dựng lại mô hình.' } },
    { title: { beginner: 'Bức tranh viết bằng chữ', engineer: 'Ảnh là mã', expert: 'Biểu diễn kiểm tra được' }, enter: show('tranh'),
      text: { beginner: 'Thay vì gửi một tấm ảnh, hãy gửi công thức vẽ nó. Đổi con số xem bát phở đổi theo.', engineer: 'Qwen-SVG sinh chữ, hình, hoạt hình và âm thanh dưới dạng mã chạy được.', expert: 'Mã thì sửa được, so sánh được, kiểm tra được. Đổi lại nó khó tả những thứ lộn xộn như tóc hay lá cây.' } },
    { title: { beginner: 'Nốt nhạc cũng viết bằng chữ', engineer: 'Âm thanh là hệ số cosine', expert: 'Mã hoá thời kỳ MP3, viết bằng văn bản' }, enter: show('nhac'),
      text: { beginner: 'Âm thanh nào cũng là nhiều sợi dây rung cộng lại. Dây nào rung mạnh thì ghi số to. Bấm vào các ô để tự viết một hợp âm.', engineer: 'Biến đổi cosine rời rạc cải biên: khung 1.024 mẫu, bước 512 mẫu, 16 kHz.', expert: 'Số nguyên từ −9 tới 9 rất hợp với mô hình ngôn ngữ, và cũng là giới hạn độ trung thực.' } },
  ]);
});

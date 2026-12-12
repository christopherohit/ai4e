import { glassLab, type Scene } from '../../_shared/glass-lab/engine';
import { C, alpha, seg, split, vn } from '../../_shared/glass-lab/gfx';
import { barChart } from '../../_shared/glass-lab/views';
import { ASR_STAGES, GGUF_PROFILES, TRANSCRIBEPSY2_GAINS, transcribeSeconds } from './model';

export const explainerKind = 'analytical-simulation';

const state = { quantIdx: 3, audioHours: 10 };
const qNow = () => GGUF_PROFILES[state.quantIdx]!;

const chapter1: Scene = {
  title: 'Kiến trúc Speech-to-LLM: Ghép "tai" Acoustic Encoder với "não" LLM',
  duration: 10,
  beats: () => [
    { at: 0, text: 'Sóng âm 16 kHz được cắt thành chuỗi Mel-spectrogram (100 khung/giây). Đưa thẳng vào LLM sẽ quá dài và LLM không hiểu vật lý âm học.' },
    { at: 3.5, text: 'Acoustic Encoder (được pretrain bằng CTC) nén tín hiệu âm học thành đặc trưng sạch; Adapter giảm nhịp khung xuống 4–8× rồi chiếu vào không gian embedding của LLM.' },
    { at: 7, text: 'LLM Decoder nhận chuỗi audio embedding như một "prompt đặc biệt", dùng vốn hiểu biết ngôn ngữ và ngữ cảnh để sinh văn bản chuẩn dấu câu và thuật ngữ chuyên ngành.' },
  ],
  formula: 'Audio (16 kHz) → Mel (100 Hz) → CTC Encoder → Downsample Adapter (12–25 Hz) → Pretrained LLM Decoder',
  render(f) {
    const { g, t, narrow } = f;
    g.panel(f.safe.x, f.safe.y, f.safe.w, f.safe.h, 'Luồng dữ liệu Speech-to-LLM (Frontier LLM-based ASR, ~1B tham số)', C.cyan);
    const stages = [
      { title: '1. Sóng âm & Mel', sub: '16 kHz · 100 frame/s', col: C.violet },
      { title: '2. Acoustic Encoder', sub: 'Pretrain bằng CTC', col: C.cyan },
      { title: '3. Audio Adapter', sub: 'Downsample + Linear', col: C.amber },
      { title: '4. LLM Decoder', sub: 'SFT → GRPO (WER)', col: C.lime },
    ];
    const pad = 16;
    const cols = narrow ? 2 : 4;
    const bw = (f.safe.w - pad * (cols + 1)) / cols;
    const bh = narrow ? 78 : 112;
    stages.forEach((st, i) => {
      const col = i % cols, row = Math.floor(i / cols);
      const x = f.safe.x + pad + col * (bw + pad);
      const y = f.safe.y + (narrow ? 56 : f.safe.h * 0.34) + row * (bh + 24);
      const on = seg(t, i * 1.6, i * 1.6 + 1.5);
      g.ctx.fillStyle = alpha(st.col, 0.14 * on);
      g.ctx.fillRect(x, y, bw, bh);
      g.ctx.strokeStyle = alpha(st.col, 0.85 * on);
      g.ctx.strokeRect(x, y, bw, bh);
      g.text(st.title, x + bw / 2, y + bh * 0.4, { size: 12.5, color: C.ink, align: 'center', weight: 700, alpha: on });
      g.text(st.sub, x + bw / 2, y + bh * 0.68, { size: 11, color: st.col, align: 'center', alpha: on });
      if (!narrow && i < 3) {
        g.arrow(x + bw + 2, y + bh / 2, x + bw + pad - 2, y + bh / 2, alpha(C.muted, on), { width: 1.8 });
      }
    });
    if (t > 6) {
      g.text('Tỉ lệ nén khung (stride 4–8×) quyết định trực tiếp TTFT & độ chính xác khi ghép với LLM!', f.safe.x + f.safe.w / 2, f.safe.y + f.safe.h - 24, { size: 11.5, color: C.amber, align: 'center' });
    }
  },
  metrics: () => [
    { label: 'Lớp kích thước', value: '~1B tham số', tone: 'cyan' },
    { label: '3 giai đoạn', value: 'CTC → SFT → GRPO', tone: 'lime' },
  ],
};

const chapter2: Scene = {
  title: 'Tại sao SFT thuần là chưa đủ? Sức mạnh của công thức 3 giai đoạn',
  duration: 10,
  beats: () => [
    { at: 0, text: 'Stage 1 (CTC Pretraining): dạy Acoustic Encoder nghe rõ từng âm vị, chống sụp đổ căn chỉnh thời gian trước khi chạm vào LLM.' },
    { at: 3.5, text: 'Stage 2 (Adapter + LM SFT): huấn luyện có giám sát bằng cross-entropy từng token — nhưng cross-entropy phạt mọi lỗi token như nhau, không khớp hoàn toàn với Word Error Rate (WER).' },
    { at: 7, text: 'Stage 3 (GRPO RL Post-training): lấy nhiều bản phiên âm ứng viên từ cùng 1 đoạn âm thanh, chấm trực tiếp điểm thưởng theo WER (verifiable reward!) để đẩy model đạt SoTA nhóm ~1B.' },
  ],
  formula: 'Stage 1: L_CTC (Encoder)  →  Stage 2: L_SFT (Adapter + LM)  →  Stage 3: GRPO(reward = −WER)',
  render(f) {
    const { g, t, narrow } = f;
    const [left, right] = split(f.safe, narrow ? [1, 1] : [1.1, 1], narrow);
    g.panel(left.x, left.y, left.w, left.h, 'Ma trận đóng băng & mở khóa trọng số qua 3 stage', C.violet);
    const cols = ['Encoder', 'Adapter', 'LLM Decoder'];
    const rows = [
      { name: '1. CTC Pretrain', states: ['TRAIN', '—', 'Đóng băng'] },
      { name: '2. SFT Alignment', states: ['Tinh chỉnh nhẹ', 'TRAIN', 'TRAIN'] },
      { name: '3. GRPO RL', states: ['Đóng băng', 'Đóng băng', 'RL (WER)'] },
    ];
    const cw = (left.w - 130) / 3, rh = (left.h - 86) / 3;
    cols.forEach((c, j) => g.text(c, left.x + 122 + j * cw + cw / 2, left.y + 52, { size: 11, color: C.muted, align: 'center', weight: 650 }));
    rows.forEach((r, i) => {
      const y = left.y + 68 + i * rh;
      const a = seg(t, i * 2.2, i * 2.2 + 1.5);
      g.text(r.name, left.x + 12, y + rh / 2, { size: 11.5, color: C.ink, weight: 650, alpha: a });
      r.states.forEach((s, j) => {
        const x = left.x + 122 + j * cw + 4;
        const col = s.includes('RL') ? C.lime : s.includes('TRAIN') ? C.amber : s.includes('nhẹ') ? C.cyan : C.muted;
        g.ctx.fillStyle = alpha(col, (s === 'Đóng băng' || s === '—' ? 0.08 : 0.22) * a);
        g.ctx.fillRect(x, y + 6, cw - 8, rh - 12);
        g.ctx.strokeStyle = alpha(col, 0.7 * a);
        g.ctx.strokeRect(x, y + 6, cw - 8, rh - 12);
        g.text(s, x + (cw - 8) / 2, y + rh / 2, { size: 11, color: col, align: 'center', weight: 650, alpha: a });
      });
    });
    barChart(
      f,
      right,
      'Mức giảm lỗi tương đối theo từng stage (minh họa xu hướng ablation)',
      ASR_STAGES.map(s => s.id.toUpperCase()),
      ASR_STAGES.map(s => s.relativeWerDropPct),
      { max: 40, reveal: seg(t, 2, 7.5), format: v => `−${vn(v, 0)}%`, colors: [C.cyan, C.amber, C.lime], highlight: 2 },
    );
  },
  metrics: () => [
    { label: 'Hàm thưởng RL', value: 'GRPO (−WER)', tone: 'lime' },
    { label: 'Kết quả EN ASR', value: 'SoTA lớp ~1B', tone: 'amber' },
  ],
};

const chapter3: Scene = {
  title: 'TranscribePsy2: Giảm 17–27% lỗi & Tốc độ 17.000× Real-Time trên 1 H100',
  duration: 10,
  beats: () => [
    { at: 0, text: 'TranscribePsy2-0.6B (627M, 25 ngôn ngữ châu Âu) thắng Parakeet-TDT-0.6B-v3 trên toàn bộ 25 tập test của Open ASR Leaderboard: ít hơn 19% lỗi EN, 17% đa ngôn ngữ và 20% trên Common Voice.' },
    { at: 3.5, text: 'Bản gọn TranscribePsy2-250M (254M, 8 ngôn ngữ) giảm 27% lỗi tiếng Anh và 25% lỗi đa ngôn ngữ so với thế hệ trước.' },
    { at: 7, text: `Kết hợp fast-gpu-asr: bản 0.6B nhanh hơn NVIDIA NeMo 2,5–3,3×; bản 250M đạt >17.000× real-time trên 1 GPU H100 — phiên âm ${state.audioHours} giờ âm thanh chỉ trong ${vn(transcribeSeconds(state.audioHours * 60, 17000), 2)} giây!` },
  ],
  formula: () => `${state.audioHours} giờ audio (${vn(state.audioHours * 3600, 0)} s) ÷ 17 000× RTF = ${vn(transcribeSeconds(state.audioHours * 60, 17000), 2)} giây trên 1 GPU H100`,
  render(f) {
    const { g, t, narrow } = f;
    const [left, right] = split(f.safe, narrow ? [1, 1] : [1.25, 1], narrow);
    barChart(
      f,
      left,
      'Mức giảm lỗi WER của TranscribePsy2 so với baseline (%)',
      TRANSCRIBEPSY2_GAINS.map(x => x.label),
      TRANSCRIBEPSY2_GAINS.map(x => x.reductionPct),
      { max: 32, reveal: seg(t, 0.3, 4), format: v => `−${vn(v, 0)}%`, colors: [C.cyan, C.cyan, C.violet, C.lime, C.lime], highlight: 3 },
    );
    g.panel(right.x, right.y, right.w, right.h, `Phiên âm ${state.audioHours} giờ audio mất bao lâu?`, C.amber);
    const sRealtime = state.audioHours * 3600;
    const s250m = transcribeSeconds(state.audioHours * 60, 17000);
    const s06b = transcribeSeconds(state.audioHours * 60, 6000);
    const items = [
      { name: 'Nghe thời gian thực (1×)', val: `${state.audioHours} giờ`, col: C.muted },
      { name: 'TranscribePsy2-0.6B (~6.000× est.)', val: `${vn(s06b, 2)} giây`, col: C.cyan },
      { name: 'TranscribePsy2-250M (17.000× H100)', val: `${vn(s250m, 2)} giây`, col: C.lime },
    ];
    items.forEach((it, i) => {
      const y = right.y + 58 + i * 64;
      const a = seg(t, 2.5 + i * 1.4, 4 + i * 1.4);
      g.ctx.fillStyle = alpha(it.col, 0.12 * a);
      g.ctx.fillRect(right.x + 14, y, right.w - 28, 48);
      g.ctx.strokeStyle = alpha(it.col, 0.65 * a);
      g.ctx.strokeRect(right.x + 14, y, right.w - 28, 48);
      g.text(it.name, right.x + 24, y + 18, { size: 11.5, color: C.ink, alpha: a });
      g.text(it.val, right.x + 24, y + 36, { size: 13.5, color: it.col, weight: 700, mono: true, alpha: a });
    });
    g.text(`(${vn(sRealtime, 0)} giây audio gốc)`, right.x + right.w - 18, right.y + right.h - 18, { size: 10.5, color: C.muted, align: 'right' });
  },
  metrics: () => [
    { label: '0.6B EN gain', value: '−19% lỗi', tone: 'cyan' },
    { label: '250M H100', value: '>17.000× RT', tone: 'lime' },
    { label: `${state.audioHours}h audio`, value: `${vn(transcribeSeconds(state.audioHours * 60, 17000), 2)} s`, tone: 'amber' },
  ],
};

const chapter4: Scene = {
  title: 'GGUF 16-bit → 4-bit: Đưa ASR chất lượng cao xuống máy cá nhân & Edge',
  duration: 10,
  idle: false,
  beats: () => {
    const q = qNow();
    return [
      { at: 0, text: 'TranscribePsy2 phát hành đủ checkpoint PyTorch (NeMo), mẫu TensorRT và GGUF từ 16-bit tới 4-bit dưới Apache 2.0 (nghiên cứu & giáo dục).' },
      { at: 3.5, text: `Ở định dạng ${q.name}: bản 0.6B nặng chỉ ~${vn(q.sizeMb06B, 0)} MB và bản 250M chỉ ~${vn(q.sizeMb250M, 0)} MB — chạy thẳng trên laptop, điện thoại hoặc edge box không cần GPU lớn.` },
      { at: 7, text: 'Kinh nghiệm Senior: dùng Q8_0 nếu cần giữ nguyên sát độ chính xác F16 (~100,3% WER tương đối) với 1/2 dung lượng; xuống Q4_K_M khi bị giới hạn chặt RAM/edge (<400 MB).' },
    ];
  },
  formula: () => `${qNow().name}: 0.6B ≈ ${qNow().sizeMb06B} MB  |  250M ≈ ${qNow().sizeMb250M} MB`,
  render(f) {
    const { t, narrow } = f;
    const [left, right] = split(f.safe, narrow ? [1, 1] : [1, 1], narrow);
    barChart(
      f,
      left,
      'Dung lượng ước tính TranscribePsy2-0.6B (MB)',
      GGUF_PROFILES.map(p => p.name.split(' ')[0]!),
      GGUF_PROFILES.map(p => p.sizeMb06B),
      { max: 1400, highlight: state.quantIdx, reveal: seg(t, 0.3, 4), format: v => `${vn(v, 0)}M`, colors: GGUF_PROFILES.map((_, i) => (i === state.quantIdx ? C.amber : C.cyan)) },
    );
    barChart(
      f,
      right,
      'Dung lượng ước tính TranscribePsy2-250M (MB)',
      GGUF_PROFILES.map(p => p.name.split(' ')[0]!),
      GGUF_PROFILES.map(p => p.sizeMb250M),
      { max: 600, highlight: state.quantIdx, reveal: seg(t, 2, 5.5), format: v => `${vn(v, 0)}M`, colors: GGUF_PROFILES.map((_, i) => (i === state.quantIdx ? C.amber : C.lime)) },
    );
  },
  metrics: () => {
    const q = qNow();
    return [
      { label: 'Định dạng', value: q.name.split(' ')[0]!, tone: 'amber' },
      { label: '0.6B RAM', value: `~${q.sizeMb06B} MB`, tone: 'cyan' },
      { label: '250M RAM', value: `~${q.sizeMb250M} MB`, tone: 'lime' },
    ];
  },
};

export const initSpeechAsrLab = () => glassLab('speech-asr', [chapter1, chapter2, chapter3, chapter4], lab => {
  lab.range('hours', v => `${v} giờ`, v => { state.audioHours = v; });
  lab.on('[data-quant]', 'click', el => {
    state.quantIdx = Number(el.dataset.quant);
    document.querySelectorAll<HTMLElement>('[data-quant]').forEach(b => b.setAttribute('aria-pressed', String(b === el)));
    lab.invalidate();
  });
});

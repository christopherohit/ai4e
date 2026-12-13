import { glassLab, type Scene } from '../../_shared/glass-lab/engine';
import { C, alpha, seg, split, vn } from '../../_shared/glass-lab/gfx';
import { barChart } from '../../_shared/glass-lab/views';
import { GGUF_PROFILES, TRANSCRIBEPSY2_GAINS, transcribeSeconds } from './model';

export const explainerKind = 'analytical-simulation';
const vis = (t: number, a: number, b: number) => 0.62 + 0.38 * seg(t, a, b);
const fast = (t: number, d = 0.8) => 0.84 + 0.16 * seg(t, 0, d);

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
    g.panel(f.safe.x, f.safe.y, f.safe.w, f.safe.h, 'Luồng Speech-to-LLM: Sóng âm → Mel-Spectrogram 100 Hz → Nén 4–8× → LLM', C.cyan);
    const pad = 16;
    const topY = f.safe.y + 42;
    const specH = Math.max(58, f.safe.h * 0.3);

    // Top animated strip: Waveform -> Mel-Spectrogram Heatmap -> Downsampled Audio Tokens
    const stripW = f.safe.w - pad * 2;
    const w1 = stripW * 0.28, w2 = stripW * 0.38, w3 = stripW * 0.28;
    const x1 = f.safe.x + pad, x2 = x1 + w1 + stripW * 0.03, x3 = x2 + w2 + stripW * 0.03;

    // 1) Raw 16 kHz waveform
    const wavePts = Array.from({ length: 48 }, (_, i) => {
      const px = x1 + (i / 47) * w1;
      const env = Math.sin((i / 47) * Math.PI);
      const val = Math.sin(i * 0.65 + t * 3.2) * 0.55 + Math.cos(i * 1.45 - t * 2) * 0.35;
      return [px, topY + specH * 0.5 + val * env * (specH * 0.38)] as const;
    });
    g.ctx.fillStyle = alpha(C.violet, 0.08);
    g.ctx.strokeStyle = alpha(C.violet, 0.45);
    g.ctx.beginPath(); g.ctx.roundRect(x1, topY, w1, specH, 8); g.ctx.fill(); g.ctx.stroke();
    g.line(wavePts, C.violet, { width: 1.8, glow: 6 });
    g.text('Audio 16 kHz', x1 + w1 / 2, topY + specH - 9, { size: 9.5, color: C.violet, align: 'center', mono: true });

    // 2) Mel-Spectrogram 100 Hz heatmap cells
    g.ctx.strokeStyle = alpha(C.cyan, 0.45);
    g.ctx.beginPath(); g.ctx.roundRect(x2, topY, w2, specH, 8); g.ctx.stroke();
    const mCols = 24, mRows = 6;
    const mcW = (w2 - 8) / mCols, mcH = (specH - 18) / mRows;
    for (let r = 0; r < mRows; r++) {
      for (let c = 0; c < mCols; c++) {
        const energy = 0.2 + 0.8 * Math.max(0, Math.sin(c * 0.45 + r * 0.9 - t * 1.6) * Math.cos(r * 0.55 - 0.4));
        const col = energy > 0.72 ? C.amber : energy > 0.45 ? C.cyan : C.violet;
        g.ctx.fillStyle = alpha(col, 0.2 + energy * 0.65);
        g.ctx.fillRect(x2 + 4 + c * mcW, topY + 4 + r * mcH, Math.max(1.5, mcW - 1), Math.max(2, mcH - 1));
      }
    }
    g.text('Mel 100 frame/s', x2 + w2 / 2, topY + specH - 9, { size: 9.5, color: C.cyan, align: 'center', mono: true });

    // 3) Downsampled Audio Tokens (stride 4-8x -> 12.5-25 Hz)
    g.ctx.fillStyle = alpha(C.lime, 0.08);
    g.ctx.strokeStyle = alpha(C.lime, 0.45);
    g.ctx.beginPath(); g.ctx.roundRect(x3, topY, w3, specH, 8); g.ctx.fill(); g.ctx.stroke();
    const nTok = 6;
    const tw = (w3 - 18 - (nTok - 1) * 4) / nTok;
    for (let i = 0; i < nTok; i++) {
      const a = vis(t, 2 + i * 0.45, 3.2 + i * 0.45);
      const tx = x3 + 9 + i * (tw + 4);
      g.ctx.fillStyle = alpha(C.lime, 0.22 + 0.38 * a);
      g.ctx.strokeStyle = alpha(C.lime, 0.85 * a);
      g.ctx.fillRect(tx, topY + 12, tw, specH - 32);
      g.ctx.strokeRect(tx, topY + 12, tw, specH - 32);
      g.text(`a${i + 1}`, tx + tw / 2, topY + 12 + (specH - 32) / 2, { size: 9.5, color: C.ink, align: 'center', mono: true, alpha: a });
    }
    g.text('Audio Tokens (12–25 Hz)', x3 + w3 / 2, topY + specH - 9, { size: 9.5, color: C.lime, align: 'center', mono: true });

    // Bottom 4-stage architecture cards
    const stages = [
      { title: '1. Sóng âm & Mel', sub: '16 kHz · 100 frame/s', col: C.violet },
      { title: '2. Acoustic Encoder', sub: 'Pretrain bằng CTC', col: C.cyan },
      { title: '3. Audio Adapter', sub: 'Downsample 4–8×', col: C.amber },
      { title: '4. LLM Decoder', sub: 'SFT → GRPO (WER)', col: C.lime },
    ];
    const cols = narrow ? 2 : 4;
    const bw = (f.safe.w - pad * (cols + 1)) / cols;
    const bh = narrow ? 62 : Math.min(82, f.safe.h - specH - 98);
    const stageTop = topY + specH + 18;
    stages.forEach((st, i) => {
      const col = i % cols, row = Math.floor(i / cols);
      const x = f.safe.x + pad + col * (bw + pad);
      const y = stageTop + row * (bh + 12);
      const on = vis(t, i * 1.4, i * 1.4 + 1.4);
      g.ctx.fillStyle = alpha(st.col, 0.14 * on);
      g.ctx.strokeStyle = alpha(st.col, 0.85 * on);
      g.ctx.beginPath(); g.ctx.roundRect(x, y, bw, bh, 8); g.ctx.fill(); g.ctx.stroke();
      g.text(st.title, x + bw / 2, y + bh * 0.36, { size: 12, color: C.ink, align: 'center', weight: 700, alpha: on });
      g.text(st.sub, x + bw / 2, y + bh * 0.68, { size: 10.5, color: st.col, align: 'center', alpha: on });
      if (!narrow && i < 3) {
        g.arrow(x + bw + 2, y + bh / 2, x + bw + pad - 2, y + bh / 2, alpha(C.muted, on), { width: 1.8 });
      }
    });
    g.text('Adapter nén 100 Hz → 12–25 Hz giúp cắt 4–8× chuỗi audio token vào LLM mà vẫn giữ âm vị!', f.safe.x + f.safe.w / 2, f.safe.y + f.safe.h - 16, { size: 11, color: C.amber, align: 'center', alpha: vis(t, 2.5, 5.5) });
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
      const a = vis(t, i * 2.2, i * 2.2 + 1.5);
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
    // Right: GRPO Group Rollout (G=4 candidates scored by −WER, no separate critic!)
    g.panel(right.x, right.y, right.w, right.h, 'Stage 3 · GRPO Group Rollout (G=4, thưởng = −WER)', C.lime);
    const rollouts = [
      { txt: 'y₁: "patient needs 50 mg dose"', wer: 0.0, adv: '+1,28', col: C.lime },
      { txt: 'y₂: "patient need 50 mg dose"', wer: 0.16, adv: '+0,12', col: C.cyan },
      { txt: 'y₃: "patience needs 15 mg dose"', wer: 0.33, adv: '−0,48', col: C.amber },
      { txt: 'y₄: "patient needs fifty..." (ảo giác)', wer: 0.50, adv: '−0,92', col: C.red },
    ];
    const rPad = 14, rH = (right.h - 84) / rollouts.length;
    rollouts.forEach((ro, i) => {
      const y = right.y + 44 + i * rH;
      const a = vis(t, 2.4 + i * 1.1, 3.8 + i * 1.1);
      g.ctx.fillStyle = alpha(ro.col, (i === 0 ? 0.2 : 0.1) * a);
      g.ctx.strokeStyle = alpha(ro.col, 0.72 * a);
      g.ctx.beginPath(); g.ctx.roundRect(right.x + rPad, y + 3, right.w - rPad * 2, rH - 8, 8); g.ctx.fill(); g.ctx.stroke();
      g.text(ro.txt, right.x + rPad + 10, y + rH * 0.36, { size: 10.8, color: C.ink, alpha: a });
      g.text(`WER ${vn(ro.wer * 100, 0)}%  ·  Aᵢ = ${ro.adv}`, right.x + rPad + 10, y + rH * 0.72, { size: 10.5, color: ro.col, weight: 700, mono: true, alpha: a });
    });
    g.text('Chuẩn hóa lợi thế theo nhóm → không cần Value Critic, đẩy thẳng bản chuẩn WER!', right.x + right.w / 2, right.y + right.h - 14, { size: 10, color: C.lime, align: 'center' });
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
      { max: 32, reveal: fast(t, 0.9), format: v => `−${vn(v, 0)}%`, colors: [C.cyan, C.cyan, C.violet, C.lime, C.lime], highlight: 3 },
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
      const a = vis(t, 2.5 + i * 1.4, 4 + i * 1.4);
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
      { max: 1400, highlight: state.quantIdx, reveal: fast(t, 0.9), format: v => `${vn(v, 0)}M`, colors: GGUF_PROFILES.map((_, i) => (i === state.quantIdx ? C.amber : C.cyan)) },
    );
    barChart(
      f,
      right,
      'Dung lượng ước tính TranscribePsy2-250M (MB)',
      GGUF_PROFILES.map(p => p.name.split(' ')[0]!),
      GGUF_PROFILES.map(p => p.sizeMb250M),
      { max: 600, highlight: state.quantIdx, reveal: fast(t, 1.0), format: v => `${vn(v, 0)}M`, colors: GGUF_PROFILES.map((_, i) => (i === state.quantIdx ? C.amber : C.lime)) },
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
